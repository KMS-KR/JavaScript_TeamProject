'use strict';
// Express 외 추가 패키지 없이 동작하는, 읽기 전용 TMDB 프록시입니다.
const fs = require('fs');
const https = require('https');

class ApiError extends Error {
  constructor(status, code, message) { super(message); this.status = status; this.code = code; }
}

// 이 프로젝트에서 사용하는 단순 KEY=value .env 형식만 읽습니다.
// 이미 배포 환경에 설정된 환경변수는 덮어쓰지 않습니다. 실행 위치와 무관합니다.
function loadLocalEnv(filename) {
  let content;
  try { content = fs.readFileSync(filename, 'utf8').replace(/^\uFEFF/, ''); }
  catch (err) { if (err.code === 'ENOENT') return; throw err; }
  for (const line of content.split(/\r?\n/)) {
    const match = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!match || Object.prototype.hasOwnProperty.call(process.env, match[1])) continue;
    let value = match[2];
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
    else value = value.replace(/\s+#.*$/, '').trim();
    process.env[match[1]] = value;
  }
}

function positiveInteger(value, name, max = 2147483647) {
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(Number(value)) || Number(value) > max) {
    throw new ApiError(400, 'INVALID_INPUT', `${name} 값이 올바르지 않습니다.`);
  }
  return Number(value);
}
function pageNumber(value) { return value === undefined ? 1 : positiveInteger(value, '페이지', 500); }
function reviewLanguage(value) {
  const language = value === undefined ? 'ko-KR' : value;
  if (!['ko-KR', 'en-US'].includes(language)) throw new ApiError(400, 'INVALID_LANGUAGE', '지원 언어는 ko-KR, en-US입니다.');
  return language;
}
// ── 인물 이름 표기 후보: "멧 데이먼" → "맷 데이먼", "키아누리브스" → "키아누 리브스"
const HANGUL_START = 0xac00;
const HANGUL_END = 0xd7a3;
const VOWEL_SWAP = { 1: 5, 5: 1, 3: 7, 7: 3 };   // 중성 ㅐ↔ㅔ, ㅒ↔ㅖ
function isHangul(ch) { const c = ch.charCodeAt(0); return c >= HANGUL_START && c <= HANGUL_END; }
function swapVowel(ch) {
  const code = ch.charCodeAt(0) - HANGUL_START;
  const jung = Math.floor((code % 588) / 28);
  if (!(jung in VOWEL_SWAP)) return null;
  return String.fromCharCode(HANGUL_START + code + (VOWEL_SWAP[jung] - jung) * 28);
}
function nameVariants(query, max = 12) {
  const base = query.trim();
  const chars = [...base];
  if (!chars.some(isHangul)) return [];
  const spaced = [base];
  // 띄어쓰기 없이 쓴 이름: 한 칸씩 띄워 본 후보 (앞뒤 최소 1글자)
  if (!base.includes(' ') && chars.length >= 3 && chars.length <= 10) {
    for (let i = 2; i <= chars.length - 2; i++) spaced.push(chars.slice(0, i).join('') + ' ' + chars.slice(i).join(''));
    if (chars.length === 3 || chars.length === 4) spaced.push(chars[0] + ' ' + chars.slice(1).join(''));
  }
  // 띄어 쓴 이름은 붙여 쓴 후보도
  if (base.includes(' ')) spaced.push(base.split(' ').join(''));
  const out = [];
  const add = (v) => { if (v !== base && !out.includes(v)) out.push(v); };
  spaced.forEach(add);
  // ㅐ/ㅔ 를 한 글자씩 바꾼 후보
  for (const s of spaced) {
    const list = [...s];
    list.forEach((ch, i) => {
      if (!isHangul(ch)) return;
      const swapped = swapVowel(ch);
      if (swapped) add(list.slice(0, i).join('') + swapped + list.slice(i + 1).join(''));
    });
  }
  return out.slice(0, max);
}
function personRecord(p) {
  return {
    id: String(p.id), tmdbId: p.id, name: p.name || '이름 미등록', department: p.known_for_department || '',
    profile: imageUrl(p.profile_path),
    knownFor: (p.known_for || []).map((w) => w.title || w.name).filter(Boolean).slice(0, 3),
  };
}
const usablePerson = (p) => !p.adult && Number.isSafeInteger(p.id) && p.id > 0;

function imageUrl(value) {
  return typeof value === 'string' && /^\/[A-Za-z0-9_.-]+\.(jpg|png|webp)$/i.test(value) ? `https://image.tmdb.org/t/p/w500${value}` : '';
}
function movieRecord(raw, details = false, overviewLanguage = 'ko-KR') {
  const id = Number(raw.id);
  const credits = raw.credits || {};
  return {
    id: String(id), tmdbId: id, source: 'tmdb', detailLoaded: details,
    title: raw.title || raw.original_title || '제목 미등록', originalTitle: raw.original_title || '',
    year: (raw.release_date || '').slice(0, 4), releaseDate: raw.release_date || '',
    runtime: Number.isFinite(raw.runtime) && raw.runtime > 0 ? raw.runtime : null,
    country: (raw.production_countries || []).map((c) => c.name).filter(Boolean).join(' · '),
    genres: (raw.genres || []).map((g) => g.name).filter(Boolean),
    director: (credits.crew || []).filter((c) => c.job === 'Director').map((c) => c.name).filter(Boolean).join(' · '),
    cast: (credits.cast || []).slice(0, 8).map((c) => c.name).filter(Boolean),
    tagline: raw.tagline || '', synopsis: raw.overview || '', overviewLanguage,
    keywords: [], tone: 'space', poster: imageUrl(raw.poster_path),
    tmdbRating: Number.isFinite(raw.vote_average) ? raw.vote_average : null,
    tmdbVoteCount: Number.isFinite(raw.vote_count) ? raw.vote_count : 0,
    tmdbUrl: `https://www.themoviedb.org/movie/${id}`,
    wikidataId: /^Q[1-9]\d*$/.test(raw.external_ids?.wikidata_id || '') ? raw.external_ids.wikidata_id : null,
  };
}

function tvRecord(raw, overviewLanguage = 'ko-KR') {
  const id = Number(raw.id);
  const runtime = (raw.episode_run_time || []).find((minutes) => Number.isFinite(minutes) && minutes > 0) || null;
  return {
    id: String(id), tmdbId: id, type: 'tv', source: 'tmdb',
    title: raw.name || raw.original_name || '제목 미등록',
    originalTitle: raw.original_name || '',
    year: (raw.first_air_date || '').slice(0, 4),
    firstAirDate: raw.first_air_date || '',
    lastAirDate: raw.last_air_date || '',
    status: raw.status || '',
    runtime,
    country: (raw.production_countries || []).map((country) => country.name || country.iso_3166_1).filter(Boolean).join(' · ')
      || (raw.origin_country || []).filter(Boolean).join(' · '),
    genres: (raw.genres || []).map((genre) => genre.name).filter(Boolean),
    creators: (raw.created_by || []).map((creator) => creator.name).filter(Boolean),
    cast: (raw.credits?.cast || []).slice(0, 8).map((person) => person.name).filter(Boolean),
    tagline: raw.tagline || '',
    synopsis: raw.overview || '',
    overviewLanguage,
    poster: imageUrl(raw.poster_path),
    tmdbRating: Number.isFinite(raw.vote_average) ? raw.vote_average : null,
    tmdbVoteCount: Number.isFinite(raw.vote_count) ? raw.vote_count : 0,
    numberOfSeasons: Number.isSafeInteger(raw.number_of_seasons) ? raw.number_of_seasons : null,
    numberOfEpisodes: Number.isSafeInteger(raw.number_of_episodes) ? raw.number_of_episodes : null,
    networks: (raw.networks || []).map((network) => network.name).filter(Boolean),
    tmdbUrl: `https://www.themoviedb.org/tv/${id}`,
  };
}

function searchRecord(raw, mediaType) {
  const isMovie = mediaType === 'movie';
  const date = isMovie ? raw.release_date : raw.first_air_date;
  const originalTitle = isMovie ? raw.original_title : raw.original_name;
  return {
    id: String(raw.id), tmdbId: raw.id, mediaType,
    title: (isMovie ? raw.title : raw.name) || originalTitle || '제목 미등록',
    originalTitle: originalTitle || '',
    year: (date || '').slice(0, 4),
    overview: raw.overview || '',
    poster: imageUrl(raw.poster_path),
    tmdbRating: Number.isFinite(raw.vote_average) ? raw.vote_average : null,
    tmdbUrl: `https://www.themoviedb.org/${mediaType}/${raw.id}`,
  };
}

function upstreamJSON(url, headers, get = https.get) {
  return new Promise((resolve, reject) => {
    let finished = false;
    let request;
    const timer = setTimeout(() => {
      finish(new ApiError(504, 'TMDB_TIMEOUT', 'TMDB 응답이 지연되고 있습니다. 잠시 후 다시 시도해 주세요.'));
      request?.destroy();
    }, 10000);
    function finish(error, data) {
      if (finished) return;
      finished = true; clearTimeout(timer);
      if (error) reject(error); else resolve(data);
    }
    try {
      request = get(url, { headers }, (response) => {
        const status = response.statusCode || 502;
        if (status !== 200) {
          response.resume();
          const errors = {
            401: [502, 'TMDB_AUTH_FAILED', 'TMDB 인증에 실패했습니다. 서버의 토큰 또는 API 키를 확인해 주세요.'],
            403: [502, 'TMDB_AUTH_FAILED', 'TMDB 접근이 거부되었습니다. 서버의 API 사용 권한을 확인해 주세요.'],
            404: [404, 'MOVIE_NOT_FOUND', 'TMDB에 해당 작품이 없습니다.'],
            429: [429, 'TMDB_RATE_LIMIT', 'TMDB 요청이 많습니다. 잠시 후 다시 시도해 주세요.'],
          };
          finish(new ApiError(...(errors[status] || [502, 'TMDB_UNAVAILABLE', 'TMDB에 연결할 수 없습니다. 잠시 후 다시 시도해 주세요.'])));
          return;
        }
        let bytes = 0;
        const chunks = [];
        response.on('data', (chunk) => {
          bytes += chunk.length;
          if (bytes > 5 * 1024 * 1024) {
            finish(new ApiError(502, 'TMDB_RESPONSE_TOO_LARGE', 'TMDB 응답 크기가 허용 범위를 초과했습니다.'));
            response.destroy();
          } else chunks.push(Buffer.from(chunk));
        });
        response.on('end', () => {
          if (finished) return;
          try { finish(null, JSON.parse(Buffer.concat(chunks).toString('utf8'))); }
          catch { finish(new ApiError(502, 'TMDB_INVALID_RESPONSE', 'TMDB에서 올바르지 않은 응답을 받았습니다.')); }
        });
        response.on('error', () => finish(new ApiError(502, 'TMDB_NETWORK_ERROR', 'TMDB 데이터 수신에 실패했습니다.')));
      });
      request.on('error', () => finish(new ApiError(502, 'TMDB_NETWORK_ERROR', 'TMDB에 연결할 수 없습니다. 네트워크를 확인해 주세요.')));
    } catch { finish(new ApiError(502, 'TMDB_NETWORK_ERROR', 'TMDB 요청을 시작할 수 없습니다.')); }
  });
}

function createTmdbService({ token = '', apiKey = '', requestJSON = upstreamJSON, now = Date.now } = {}) {
  token = token.trim().replace(/^Bearer\s+/i, '');
  apiKey = apiKey.trim();
  const configured = Boolean((token || apiKey) && !/[\r\n]/.test(token + apiKey));
  const cache = new Map();
  const inFlight = new Map();
  const ttl = 5 * 60 * 1000;
  async function request(endpoint, params = {}) {
    if (!configured) throw new ApiError(503, 'TMDB_NOT_CONFIGURED', 'TMDB 인증 정보가 없습니다. 서버 루트의 .env를 설정하고 npm start를 다시 실행해 주세요.');
    const url = new URL(`https://api.themoviedb.org/3${endpoint}`);
    for (const [key, value] of Object.entries(params)) url.searchParams.set(key, String(value));
    if (!token) url.searchParams.set('api_key', apiKey);
    const key = endpoint + '?' + new URLSearchParams(params).toString();
    const hit = cache.get(key);
    if (hit && hit.expires > now()) return hit.data;
    if (inFlight.has(key)) return inFlight.get(key);
    if (inFlight.size >= 12) throw new ApiError(503, 'SERVER_BUSY', '현재 요청이 많습니다. 잠시 후 다시 시도해 주세요.');
    const promise = (async () => {
      const headers = { accept: 'application/json' };
      if (token) headers.Authorization = `Bearer ${token}`;
      const data = await requestJSON(url, headers);
      cache.delete(key);
      if (cache.size >= 200) cache.delete(cache.keys().next().value);
      cache.set(key, { data, expires: now() + ttl });
      return data;
    })();
    inFlight.set(key, promise);
    try { return await promise; } finally { inFlight.delete(key); }
  }
  return {
    configured,
    async searchMulti(query, page = 1) {
      const raw = await request('/search/multi', { query, language: 'ko-KR', include_adult: false, page });
      const results = (raw.results || []).filter((item) =>
        ['movie', 'tv'].includes(item.media_type) &&
        !item.adult &&
        Number.isSafeInteger(item.id) &&
        item.id > 0
      ).map((item) => searchRecord(item, item.media_type));
      let people = (raw.results || [])
        .filter((item) => item.media_type === 'person' && usablePerson(item))
        .sort((a, b) => (b.popularity || 0) - (a.popularity || 0))
        .slice(0, 3)
        .map(personRecord);
      let personQuery = query;
      // 작품도 인물도 없고 한글이면: 띄어쓰기·ㅐ/ㅔ 를 바꾼 표기로 인물만 다시 찾기 (4개씩 나눠서, 찾으면 멈춤)
      if (!people.length && !results.length && page === 1) {
        const variants = nameVariants(query);
        for (let i = 0; i < variants.length && !people.length; i += 4) {
          const batch = variants.slice(i, i + 4);
          const answers = await Promise.all(batch.map((v) =>
            request('/search/person', { query: v, language: 'ko-KR', include_adult: false, page: 1 }).catch(() => ({ results: [] }))));
          const hit = answers.findIndex((a) => (a.results || []).some(usablePerson));
          if (hit >= 0) {
            people = answers[hit].results.filter(usablePerson)
              .sort((a, b) => (b.popularity || 0) - (a.popularity || 0)).slice(0, 3).map(personRecord);
            personQuery = batch[hit];
          }
        }
      }
      return {
        results,
        people,
        personQuery,
        page: raw.page || page,
        totalPages: Math.min(500, raw.total_pages || 0),
        totalResults: raw.total_results || 0,
      };
    },
    async search(query, page = 1) {
      const raw = await request('/search/movie', { query, language: 'ko-KR', include_adult: false, page });
      return { results: (raw.results || []).filter((m) => !m.adult && Number.isSafeInteger(m.id) && m.id > 0).map((m) => movieRecord(m)), page: raw.page || page, totalPages: Math.min(500, raw.total_pages || 0), totalResults: raw.total_results || 0 };
    },
    async movie(id) {
      let raw = await request(`/movie/${id}`, { language: 'ko-KR', append_to_response: 'credits,external_ids' });
      if (raw.adult) throw new ApiError(404, 'MOVIE_NOT_FOUND', '표시할 수 없는 작품입니다.');
      let overviewLanguage = 'ko-KR';
      if (!raw.overview) {
        try {
          const english = await request(`/movie/${id}`, { language: 'en-US' });
          if (english.overview) { raw = { ...raw, overview: english.overview }; overviewLanguage = 'en-US'; }
        } catch { /* 번역 보완 실패는 한국어 상세 정보 표시를 막지 않습니다. */ }
      }
      return { movie: movieRecord(raw, true, overviewLanguage) };
    },
    async tv(id) {
      let raw = await request(`/tv/${id}`, { language: 'ko-KR', append_to_response: 'credits' });
      let overviewLanguage = 'ko-KR';
      if (!raw.overview) {
        try {
          const english = await request(`/tv/${id}`, { language: 'en-US' });
          if (english.overview) { raw = { ...raw, overview: english.overview }; overviewLanguage = 'en-US'; }
        } catch { /* 번역 보완 실패는 한국어 상세 정보 표시를 막지 않습니다. */ }
      }
      return { tv: tvRecord(raw, overviewLanguage) };
    },
    async related(id, kind = 'similar') {
      const endpoint = kind === 'similar' ? `/movie/${id}/similar` : '/movie/popular';
      const raw = await request(endpoint, { language: 'ko-KR', page: 1 });
      const seen = new Set([String(id)]);
      const results = (raw.results || []).filter((m) => {
        if (m.adult || !Number.isSafeInteger(m.id) || m.id <= 0 || seen.has(String(m.id))) return false;
        seen.add(String(m.id)); return true;
      }).slice(0, 10).map((m) => movieRecord(m));
      return { movieId: String(id), kind, results };
    },
    // 배우·감독 한 명의 출연작 (영화 + 시리즈). 토크쇼·뉴스 출연과 포스터 없는 항목은 뺌
    async personCredits(id) {
      const [info, credits] = await Promise.all([
        request('/person/' + id, { language: 'ko-KR' }),
        request('/person/' + id + '/combined_credits', { language: 'ko-KR' }),
      ]);
      if (info.adult) throw new ApiError(404, 'PERSON_NOT_FOUND', '표시할 수 없는 인물입니다.');
      const ROLE_JOBS = { Director: '연출', Writer: '각본', Screenplay: '각본', Creator: '창작' };
      const works = new Map();
      const usable = (w) => ['movie', 'tv'].includes(w.media_type) && !w.adult && Number.isSafeInteger(w.id) && w.poster_path
        && !(w.genre_ids || []).includes(10763);
      for (const w of (credits.cast || [])) {
        if (!usable(w)) continue;
        // 시리즈에 1~2화만 나온 게스트 출연은 뺌 (화수 정보가 없으면 남김)
        if (w.media_type === 'tv' && Number.isInteger(w.episode_count) && w.episode_count <= 2) continue;
        const key = w.media_type + ':' + w.id;
        const role = w.character && !/^(self|himself|herself)/i.test(w.character) ? w.character + ' 역' : '';
        if (!works.has(key)) works.set(key, { raw: w, roles: [], self: false });
        if (role) works.get(key).roles.push(role);
        else if (/^(self|himself|herself)/i.test(w.character || '')) works.get(key).self = true;   // 본인 출연(시상식·토크 등)
      }
      for (const w of (credits.crew || [])) {
        const label = ROLE_JOBS[w.job];
        if (!label || !usable(w)) continue;
        const key = w.media_type + ':' + w.id;
        if (!works.has(key)) works.set(key, { raw: w, roles: [], self: false });
        if (!works.get(key).roles.includes(label)) works.get(key).roles.push(label);
      }
      // 예능·토크·리얼리티·다큐(10764, 10767, 99)는 영화·드라마와 따로 묶음
      const isVariety = (w) => (w.genre_ids || []).some((g) => g === 10764 || g === 10767 || g === 99);
      // 최신작순 (개봉·첫 방영일 기준, 날짜 없는 작품은 맨 뒤)
      const dateOf = (w) => w.release_date || w.first_air_date || '';
      const all = [...works.values()]
        .sort((x, y) => dateOf(y.raw).localeCompare(dateOf(x.raw)) || (y.raw.popularity || 0) - (x.raw.popularity || 0))
        .map(({ raw, roles, self }) => ({ ...searchRecord(raw, raw.media_type), role: roles.slice(0, 2).join(' · '), variety: isVariety(raw) || (self && !roles.length) }));
      const results = all.filter((w) => !w.variety).slice(0, 60);
      const variety = all.filter((w) => w.variety).slice(0, 12);
      return {
        person: { id: String(id), name: info.name || '', department: info.known_for_department || '', profile: imageUrl(info.profile_path) },
        results,
        variety,
      };
    },
    async relatedTv(id) {
      const raw = await request(`/tv/${id}/similar`, { language: 'ko-KR', page: 1 });
      const seen = new Set([String(id)]);
      const results = (raw.results || []).filter((m) => {
        if (m.adult || !Number.isSafeInteger(m.id) || m.id <= 0 || seen.has(String(m.id))) return false;
        seen.add(String(m.id)); return true;
      }).slice(0, 10).map((m) => searchRecord(m, 'tv'));
      return { tvId: String(id), results };
    },
    async reviews(id, language, page = 1) {
      const raw = await request(`/movie/${id}/reviews`, { language, page });
      return {
        movieId: String(id), language, page: raw.page || page,
        totalPages: Math.min(500, raw.total_pages || 0), totalResults: raw.total_results || 0,
        results: (raw.results || []).map((r) => {
          const rating = r.author_details?.rating;
          const reviewId = String(r.id || '');
          return {
            id: reviewId, author: r.author_details?.name || r.author || r.author_details?.username || 'TMDB 이용자',
            rating: typeof rating === 'number' && Number.isFinite(rating) && rating >= 0 && rating <= 10 ? rating : null,
            content: typeof r.content === 'string' ? r.content : '', createdAt: r.created_at || '',
            // 외부 응답의 임의 URL 대신 TMDB 도메인 원문 링크만 생성합니다.
            url: /^[A-Za-z0-9]+$/.test(reviewId) ? `https://www.themoviedb.org/review/${reviewId}` : `https://www.themoviedb.org/movie/${id}/reviews`,
          };
        }),
      };
    },
  };
}

function registerTmdbRoutes(app, { service } = {}) {
  const client = service || createTmdbService({ token: process.env.TMDB_READ_ACCESS_TOKEN || '', apiKey: process.env.TMDB_API_KEY || '' });
  const buckets = new Map();
  app.use('/api/tmdb', (req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');
    if (req.method !== 'GET') return res.status(405).json({ error: { code: 'METHOD_NOT_ALLOWED', message: '조회만 지원합니다.' } });
    const key = req.ip || 'unknown';
    const now = Date.now();
    let bucket = buckets.get(key);
    if (!bucket || bucket.expires <= now) { bucket = { count: 0, expires: now + 60000 }; buckets.delete(key); buckets.set(key, bucket); }
    if (buckets.size > 2000) buckets.delete(buckets.keys().next().value);
    if (++bucket.count > 120) { res.setHeader('Retry-After', '60'); return res.status(429).json({ error: { code: 'RATE_LIMIT', message: '요청이 많습니다. 1분 후 다시 시도해 주세요.' } }); }
    next();
  });
  function route(fn) {
    return async (req, res) => {
      try { res.json(await fn(req)); }
      catch (err) {
        const known = err instanceof ApiError;
        // upstream의 원문 오류, 요청 URL, 인증 값은 클라이언트나 로그에 내보내지 않습니다.
        res.status(known ? err.status : 502).json({ error: { code: known ? err.code : 'TMDB_ERROR', message: known ? err.message : 'TMDB 데이터를 불러오지 못했습니다.' } });
      }
    };
  }
  app.get('/api/tmdb/status', route(async () => ({ configured: client.configured })));
  app.get('/api/tmdb/search', route(async (req) => {
    const query = req.query.query ?? req.query.q;
    if (typeof query !== 'string' || !query.trim() || query.trim().length > 100) throw new ApiError(400, 'INVALID_QUERY', '검색어를 1~100자로 입력해 주세요.');
    return client.search(query.trim(), pageNumber(req.query.page));
  }));
  app.get('/api/tmdb/search-all', route(async (req) => {
    const query = req.query.query ?? req.query.q;
    if (typeof query !== 'string' || !query.trim() || query.trim().length > 100) throw new ApiError(400, 'INVALID_QUERY', '검색어를 1~100자로 입력해 주세요.');
    return client.searchMulti(query.trim(), pageNumber(req.query.page));
  }));
  app.get('/api/tmdb/person/:id/credits', route(async (req) => client.personCredits(positiveInteger(req.params.id, '인물 ID'))));
  app.get('/api/tmdb/movies/:id', route(async (req) => client.movie(positiveInteger(req.params.id, '영화 ID'))));
  app.get('/api/tmdb/tv/:id', route(async (req) => client.tv(positiveInteger(req.params.id, '시리즈 ID'))));
  app.get('/api/tmdb/tv/:id/related', route(async (req) => client.relatedTv(positiveInteger(req.params.id, '시리즈 ID'))));
  app.get('/api/tmdb/movies/:id/reviews', route(async (req) => client.reviews(positiveInteger(req.params.id, '영화 ID'), reviewLanguage(req.query.language), pageNumber(req.query.page))));
  app.get('/api/tmdb/movies/:id/related', route(async (req) => {
    const id = positiveInteger(req.params.id, '영화 ID');
    const kind = req.query.kind === undefined ? 'similar' : req.query.kind;
    if (!['similar', 'other'].includes(kind)) throw new ApiError(400, 'INVALID_KIND', 'similar 또는 other만 지원합니다.');
    return client.related(id, kind);
  }));
  app.use('/api/tmdb', (req, res) => res.status(404).json({ error: { code: 'API_NOT_FOUND', message: '존재하지 않는 TMDB API 경로입니다.' } }));
  return client;
}

module.exports = { nameVariants, ApiError, loadLocalEnv, positiveInteger, pageNumber, reviewLanguage, movieRecord, tvRecord, searchRecord, upstreamJSON, createTmdbService, registerTmdbRoutes };
