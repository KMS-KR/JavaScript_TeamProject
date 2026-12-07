// 홈 화면 TOP 10 (서버 쪽)
//
// 브라우저가 부르는 주소: GET /api/top10
//
// 순위 출처
//   - 넷플릭스 한국 / 글로벌 : 넷플릭스 Tudum 이 공개하는 주간 순위 파일(TSV)
//   - 티빙                    : 티빙 첫 화면의 '오늘의 티빙 TOP 20'
//   받아온 순위는 .cache/top10.json 에 저장하고, 24시간 안에는 다시 요청하지 않습니다.
//   티빙은 해외 서버(배포 환경)에는 순위를 보여주지 않아서, 못 받으면 server/tving-backup.json 의
//   예비 순위를 대신 씁니다. 예비 순위는 한국에 있는 PC 에서 npm run tving:backup 으로 갱신합니다.
//
// 썸네일·작품정보는 TMDB → 위키백과 → (둘 다 없으면) 제목만 있는 기본 카드 순서로 채웁니다.

const fs = require('fs/promises');
const path = require('path');

const NETFLIX_KR_URL = 'https://www.netflix.com/tudum/top10/data/all-weeks-countries.tsv';
const NETFLIX_GLOBAL_URL = 'https://www.netflix.com/tudum/top10/data/all-weeks-global.tsv';
const TVING_URL = 'https://www.tving.com/';
const TVING_BACKUP = path.join(__dirname, 'tving-backup.json');

const USER_AGENT = 'ott-class-project/1.0';
const DAY = 24 * 60 * 60 * 1000;
const RETRY_AFTER_FAIL = 60 * 60 * 1000;      // 받기에 실패하면 1시간 뒤에 다시 시도
const INFO_CACHE = 6 * 60 * 60 * 1000;        // 작품정보까지 채운 결과를 기억하는 시간
const INFO_CACHE_ON_ERROR = 5 * 60 * 1000;    // 작품정보 요청이 실패했으면 짧게만 기억
const TOP = 10;                               // 넷플릭스는 영화·시리즈 각각 10개
const TVING_TOP = 20;
const AT_ONCE = 4;                            // 작품정보를 동시에 몇 개씩 찾을지
const WIKI_GAP = 1000;                        // 위키백과는 몰아서 요청하면 거절(429)해서 1초 간격으로 보냄

// 위키백과 요청 도우미: gap 간격으로 하나씩 보내고, 거절(429)되면 안내받은 시간 동안 보내지 않음
// 접속자 정보는 .env 의 WIKIMEDIA_USER_AGENT 가 있으면 그것을 사용 (위키백과는 연락처가 있는 값을 권장)
function createWikiClient(fetchImpl, env, gap, now) {
    let last = Promise.resolve();
    let blockedUntil = 0;
    const answers = new Map();        // 주소 → { time, data }
    const userAgent = (env.WIKIMEDIA_USER_AGENT || '').trim() || USER_AGENT;
    return async url => {
        const known = answers.get(url.href);
        if (known && now() - known.time < DAY) return known.data;

        const turn = last;
        last = turn.then(() => new Promise(resolve => setTimeout(resolve, now() < blockedUntil ? 0 : gap)));
        await turn;
        if (now() < blockedUntil) throw new Error('위키백과 요청 대기 중');

        const data = await getJson(async (address, options) => {
            const res = await fetchImpl(address, options);
            if (res.status === 429) blockedUntil = now() + (Number(res.headers.get('retry-after')) || 60) * 1000;
            return res;
        }, url, { 'user-agent': userAgent });
        answers.set(url.href, { time: now(), data });
        return data;
    };
}

// ───────── 순위 파일 읽기 ─────────

function parseTsv(text, keep = () => true) {
    const lines = text.split(/\r?\n/);
    const columns = lines[0].split('\t');
    const rows = [];
    for (let i = 1; i < lines.length; i++) {
        if (!lines[i] || !keep(lines[i])) continue;
        const values = lines[i].split('\t');
        rows.push(Object.fromEntries(columns.map((name, n) => [name, values[n]])));
    }
    return rows;
}

function latestWeek(rows) {
    const week = rows.reduce((max, row) => (row.week > max ? row.week : max), '');
    return { week, rows: rows.filter(row => row.week === week) };
}

function netflixEntry(row, kind) {
    const season = row.season_title && row.season_title !== 'N/A' ? row.season_title : '';
    return { title: row.show_title, season: season === row.show_title ? '' : season, kind };
}

function ranked(entries, count = TOP) {
    return entries.slice(0, count).map((entry, i) => ({ ...entry, rank: i + 1 }));
}

// 한국: 영화(Films) / TV 각각의 순위가 그대로 있음
function parseNetflixKorea(text) {
    const { week, rows } = latestWeek(parseTsv(text, line => line.includes('\tKR\t')).filter(r => r.country_iso2 === 'KR'));
    const pick = (category, kind) => ranked(rows
        .filter(r => r.category === category)
        .sort((a, b) => a.weekly_rank - b.weekly_rank)
        .map(r => netflixEntry(r, kind)));
    const result = { week, movie: pick('Films', 'movie'), tv: pick('TV', 'tv') };
    if (!result.movie.length && !result.tv.length) throw new Error('넷플릭스 한국 순위를 찾지 못했어요.');
    return result;
}

// 글로벌: 영어 / 비영어로 나뉘어 있어서 합친 뒤 조회수(weekly_views) 순으로 다시 순위를 매김
function parseNetflixGlobal(text) {
    const { week, rows } = latestWeek(parseTsv(text));
    const pick = (prefix, kind) => ranked(rows
        .filter(r => r.category.startsWith(prefix))
        .sort((a, b) => Number(b.weekly_views || 0) - Number(a.weekly_views || 0))
        .map(r => netflixEntry(r, kind)));
    const result = { week, movie: pick('Films', 'movie'), tv: pick('TV', 'tv') };
    if (!result.movie.length && !result.tv.length) throw new Error('넷플릭스 글로벌 순위를 찾지 못했어요.');
    return result;
}

// 티빙 첫 화면 HTML 안의 데이터(__NEXT_DATA__)에서 '오늘의 티빙 TOP 20' 목록 찾기
// 영화와 시리즈를 나누지 않고 티빙이 보여주는 순서 그대로 20개를 가져옴
// 작품 코드가 M 으로 시작하면 영화, P 로 시작하면 시리즈 (작품정보를 찾을 때 사용)
function parseTving(html) {
    const match = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
    if (!match) throw new Error('티빙 화면에서 데이터를 찾지 못했어요.');

    const findBand = node => {
        if (!node || typeof node !== 'object') return null;
        if (node.bandType === 'VOD_BASIC_RANKING' && /TOP\s*20/i.test(node.bandName || '')) return node;
        for (const child of Object.values(node)) {
            const found = findBand(child);
            if (found) return found;
        }
        return null;
    };
    const band = findBand(JSON.parse(match[1]));
    if (!band || !Array.isArray(band.items)) throw new Error("'오늘의 티빙 TOP 20' 목록을 찾지 못했어요.");

    const entries = band.items
        .filter(item => item && item.title && /^[MP]/.test(item.code || ''))
        .map(item => ({
            title: item.title,
            season: '',
            kind: item.code.startsWith('M') ? 'movie' : 'tv',
            image: /^https:\/\/image\.tving\.com\//.test(item.imageUrl || '') ? item.imageUrl : '',
        }));
    if (!entries.length) throw new Error('티빙 TOP 20 목록이 비어 있어요.');
    return { items: ranked(entries, TVING_TOP) };
}

// ───────── 작품정보 찾기 ─────────

// 비교할 때는 띄어쓰기·기호·대소문자 차이를 무시
function normalize(value) {
    return String(value || '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
}

// 제목 뒤나 앞에 붙는 부가 문구. 원래 제목으로 못 찾으면 하나씩 떼고 다시 검색
const EXTRA_WORDS = [
    /\s*시즌\s*\d+$/,                  // 보검매직컬 시즌2
    /(?<=[가-힣])\s*\d{1,2}$/,         // 신인감독 김연경2
    /\s*since\s*\d{4}$/i,              // 냉장고를 부탁해 since 2014
    /\s*New Chapter$/i,                // 블랙클로버 New Chapter
    /^Dr\.\s*Seuss['’]s?\s+/i,         // Dr. Seuss' The Grinch
];

// 검색어 후보: 원래 제목('(자막)', '(더빙)'은 제외) → 부가 문구를 뗀 제목
function titleVariants(title) {
    const variants = [title.replace(/\((자막|더빙)\)/g, '').trim()];
    for (const extra of EXTRA_WORDS) {
        variants.push(variants.at(-1).replace(extra, '').trim());
    }
    return [...new Set(variants.filter(Boolean))];
}

// 제목이 정확히 같은 작품만 고름. 같은 제목이 여러 개면 최근 작품 → 인기 순
function pickTmdbMatch(results, title, kind, year = new Date().getFullYear()) {
    const wanted = normalize(title);
    const names = r => (kind === 'movie' ? [r.title, r.original_title] : [r.name, r.original_name]);
    const dateOf = r => (kind === 'movie' ? r.release_date : r.first_air_date) || '';
    const recent = r => (Number(dateOf(r).slice(0, 4)) >= year - 2 ? 1 : 0);
    return (results || [])
        .filter(r => !r.adult && names(r).some(name => normalize(name) === wanted))
        .sort((a, b) => recent(b) - recent(a) || (b.popularity || 0) - (a.popularity || 0))[0] || null;
}

async function getJson(fetchImpl, url, headers = {}) {
    const res = await fetchImpl(url, {
        headers: { 'user-agent': USER_AGENT, accept: 'application/json', ...headers },
        signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
}

async function findOnTmdb(fetchImpl, env, entry, language) {
    const token = (env.TMDB_READ_ACCESS_TOKEN || '').trim();
    const key = (env.TMDB_API_KEY || '').trim();
    if (!token && !key) return null;

    const call = (endpoint, params) => {
        const url = new URL(`https://api.themoviedb.org/3${endpoint}`);
        Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
        if (!token) url.searchParams.set('api_key', key);
        return getJson(fetchImpl, url, token ? { authorization: `Bearer ${token}` } : {});
    };

    for (const query of titleVariants(entry.title)) {
        const found = await call(`/search/${entry.kind}`, { query, language, include_adult: 'false' });
        const match = pickTmdbMatch(found.results, query, entry.kind);
        if (!match) continue;

        // 화면에는 한국어 제목과 줄거리를 보여줌
        const detail = language === 'ko-KR' ? match : await call(`/${entry.kind}/${match.id}`, { language: 'ko-KR' });
        return {
            source: 'tmdb',
            displayTitle: detail.title || detail.name || entry.title,
            year: (detail.release_date || detail.first_air_date || '').slice(0, 4),
            overview: detail.overview || match.overview || '',
            poster: detail.poster_path ? `https://image.tmdb.org/t/p/w342${detail.poster_path}` : '',
            href: `/community.html?${entry.kind}=${match.id}`,
        };
    }
    return null;
}

const MEDIA_WORDS = {
    movie: /영화|\bfilm\b|\bmovie\b/i,
    tv: /드라마|시리즈|예능|프로그램|애니메이션|방송|\bseries\b|television|\bshow\b|\banime\b/i,
};

async function findOnWikipedia(wiki, entry) {
    // 제목 후보를 차례로 모두 검색
    for (const query of titleVariants(entry.title)) {
        const found = await searchWikipedia(wiki, entry, query);
        if (found) return found;
    }
    return null;
}

async function searchWikipedia(wiki, entry, query) {
    // 한글 제목은 한국어 위키백과, 그 밖에는 한국어 → 영어 위키백과 순서
    const languages = /[가-힣]/.test(entry.title) ? ['ko'] : ['ko', 'en'];

    for (const lang of languages) {
        const url = new URL(`https://${lang}.wikipedia.org/w/api.php`);
        Object.entries({
            action: 'query', format: 'json', formatversion: '2',
            generator: 'search', gsrsearch: query, gsrlimit: '5',
            prop: 'extracts|pageimages|description', exintro: '1', explaintext: '1', exlimit: '5',
            piprop: 'thumbnail', pithumbsize: '500', pilicense: 'any',
        }).forEach(([k, v]) => url.searchParams.set(k, v));

        const data = await wiki(url);
        // 문서 제목(괄호 설명 제외)이 같고, 영화·드라마 문서인 것만 인정 (엉뚱한 문서 방지)
        const page = (data.query?.pages || [])
            .sort((a, b) => a.index - b.index)
            .find(p => normalize(p.title.replace(/\s*\([^)]*\)$/, '')) === normalize(query)
                && MEDIA_WORDS[entry.kind].test(`${p.title} ${p.description || ''} ${(p.extract || '').slice(0, 200)}`));
        if (!page) continue;

        return {
            source: 'wikipedia',
            displayTitle: page.title,
            year: '',
            overview: page.extract || '',
            poster: page.thumbnail?.source || '',
            href: `https://${lang}.wikipedia.org/?curid=${page.pageid}`,
        };
    }
    return null;
}

// 작품 하나의 카드 정보 만들기. 어디서도 못 찾으면 제목만 있는 기본 카드
async function describe(fetchImpl, env, entry, language, wiki) {
    let failed = false;
    const attempt = async find => {
        try { return await find(); } catch (e) { failed = true; return null; }
    };
    const tmdb = await attempt(() => findOnTmdb(fetchImpl, env, entry, language));
    // TMDB에 작품은 있어도 포스터나 줄거리가 비어 있으면 위키백과로 보충
    const page = !tmdb || !tmdb.overview || (!tmdb.poster && !entry.image)
        ? await attempt(() => findOnWikipedia(wiki, entry))
        : null;
    const base = tmdb || page;
    const poster = tmdb?.poster || entry.image || page?.poster || '';

    return {
        failed,
        item: {
            rank: entry.rank,
            title: base?.displayTitle || entry.title,
            season: entry.season,
            year: base?.year || '',
            overview: tmdb?.overview || page?.overview || '',
            poster,
            fallbackPoster: [entry.image, page?.poster].find(url => url && url !== poster) || '',
            href: base?.href || '',
            source: base?.source || 'basic',
            fromWikipedia: Boolean(page && (!tmdb || !tmdb.overview || poster === page.poster)),
        },
    };
}

async function mapLimit(list, limit, fn) {
    const out = new Array(list.length);
    let next = 0;
    await Promise.all(Array.from({ length: Math.min(limit, list.length) }, async () => {
        while (next < list.length) {
            const i = next++;
            out[i] = await fn(list[i]);
        }
    }));
    return out;
}

// ───────── 순위 받아오기 + 저장 ─────────

const SOURCES = [
    { id: 'netflix-kr',     name: '넷플릭스 한국',   url: NETFLIX_KR_URL,     parse: parseNetflixKorea,  language: 'en-US', lists: ['movie', 'tv'] },
    { id: 'netflix-global', name: '넷플릭스 글로벌', url: NETFLIX_GLOBAL_URL, parse: parseNetflixGlobal, language: 'en-US', lists: ['movie', 'tv'] },
    { id: 'tving',          name: '티빙',            url: TVING_URL,          parse: parseTving,         language: 'ko-KR', lists: ['items'] },
];

function createTop10Service({ fetchImpl = fetch, env = process.env, cacheFile = path.join(__dirname, '..', '.cache', 'top10.json'), backupFile = TVING_BACKUP, now = Date.now, wikiGap = WIKI_GAP } = {}) {
    const wiki = createWikiClient(fetchImpl, env, wikiGap, now);
    let store = null;                 // 파일에 저장하는 순위 원본
    let writing = Promise.resolve();
    const info = new Map();           // id → { fetchedAt, expires, row }
    const pending = new Map();

    async function load() {
        if (!store) {
            const saved = cacheFile ? await fs.readFile(cacheFile, 'utf8').then(JSON.parse).catch(() => ({})) : {};
            store = store || saved;
        }
        return store;
    }
    function save() {
        if (!cacheFile) return writing;
        writing = writing.then(async () => {
            await fs.mkdir(path.dirname(cacheFile), { recursive: true });
            await fs.writeFile(cacheFile, JSON.stringify(store));
        }).catch(e => console.error('[TOP 10] 저장 실패:', e.message));
        return writing;
    }

    // 티빙 예비 순위. 파일이 없거나 깨졌으면 빈 값
    async function backup(source) {
        if (source.id !== 'tving' || !backupFile) return {};
        try {
            const { fetchedAt, items } = JSON.parse(await fs.readFile(backupFile, 'utf8'));
            return Array.isArray(items) && items.length ? { data: { items }, fetchedAt: Date.parse(fetchedAt) } : {};
        } catch (e) {
            return {};
        }
    }

    async function ranking(source) {
        let saved = (await load())[source.id] || {};
        // 예전 형식으로 저장된 순위는 버리고 새로 받음
        if (saved.data && !source.lists.every(key => Array.isArray(saved.data[key]))) saved = {};
        const fresh = saved.data && now() - saved.fetchedAt < DAY;
        const justFailed = saved.failedAt && now() - saved.failedAt < RETRY_AFTER_FAIL;
        if (fresh || justFailed) return saved;

        try {
            const res = await fetchImpl(source.url, { headers: { 'user-agent': USER_AGENT }, signal: AbortSignal.timeout(60000) });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            store[source.id] = { data: source.parse(await res.text()), fetchedAt: now() };
        } catch (e) {
            console.error(`[TOP 10] ${source.name} 순위를 못 받았어요:`, e.message);
            // 예전에 받은 게 있으면 그대로 쓰고, 없으면 예비 순위 사용
            store[source.id] = { ...(saved.data ? saved : await backup(source)), failedAt: now() };
        }
        await save();
        return store[source.id];
    }

    async function buildRow(source) {
        const saved = await ranking(source);
        const row = { id: source.id, name: source.name };
        if (!saved.data) return { ...row, error: '순위를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.' };

        const hit = info.get(source.id);
        if (hit && hit.fetchedAt === saved.fetchedAt && now() < hit.expires) return hit.row;

        let failed = false;
        const fill = list => mapLimit(list, AT_ONCE, async entry => {
            const result = await describe(fetchImpl, env, entry, source.language, wiki);
            failed = failed || result.failed;
            return result.item;
        });
        const built = {
            ...row,
            week: saved.data.week || '',
            fetchedAt: new Date(saved.fetchedAt).toISOString(),
        };
        for (const key of source.lists) built[key] = await fill(saved.data[key]);
        info.set(source.id, { fetchedAt: saved.fetchedAt, expires: now() + (failed ? INFO_CACHE_ON_ERROR : INFO_CACHE), row: built });
        return built;
    }

    // 같은 순위를 동시에 여러 번 받지 않도록 진행 중인 작업은 함께 기다림
    function row(source) {
        if (!pending.has(source.id)) {
            pending.set(source.id, buildRow(source).finally(() => pending.delete(source.id)));
        }
        return pending.get(source.id);
    }

    return { getAll: () => Promise.all(SOURCES.map(row)) };
}

function registerTop10Api(app, { service = createTop10Service() } = {}) {
    app.get('/api/top10', async (req, res) => {
        try {
            res.json({ rows: await service.getAll() });
        } catch (e) {
            console.error('[TOP 10]', e.message);
            res.status(502).json({ error: 'top10_failed', message: 'TOP 10을 불러오지 못했어요.' });
        }
    });
    return service;
}

module.exports = { registerTop10Api, createTop10Service, parseNetflixKorea, parseNetflixGlobal, parseTving, pickTmdbMatch, titleVariants, TVING_URL, TVING_BACKUP, USER_AGENT };
