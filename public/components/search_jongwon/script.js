// 종원 - 해시태그 기반 태그 검색
import { esc, detailUrl } from '/js/utils.js';
import { PLATFORMS, TAG_GROUPS, CONTENTS as SAMPLE } from './data.js';
import { renderPeople } from '/js/person-credits.js';

const MAX_PER_PLATFORM = 10;            // 플랫폼마다 최대 몇 개 보여줄지

// 작품 종류 탭: 전체 / 영화 / 드라마·예능 (서버에는 movie / tv 로 보냄)
const TYPES = [
    { id: 'all',   name: '전체' },
    { id: 'movie', name: '영화' },
    { id: 'tv',    name: '드라마·예능' },
];

const hashQuery = window.location.hash.includes('?')
    ? window.location.hash.slice(window.location.hash.indexOf('?') + 1)
    : '';
const titleQuery = new URLSearchParams(hashQuery).get('query')?.trim() || '';

// ── 작품 데이터: 서버(/api/jongwon/contents)가 TMDB에서 받아온 걸 쓰고,
//    실패하면(키 없음 등) data.js 의 샘플을 대신 씀
let CONTENTS = SAMPLE;
let source = 'sample';

async function loadContents() {
    try {
        const res = await fetch('/api/jongwon/contents');
        if (!res.ok) return;
        const data = await res.json();
        if (Array.isArray(data.items) && data.items.length > 0) {
            CONTENTS = data.items;
            source = 'tmdb';
        }
    } catch (e) { /* 서버 연결 실패 → 샘플 그대로 */ }
}

// 글자 안의 < > 같은 기호가 태그로 해석되지 않게 바꿔주기 (외부 데이터라서 필요)
// ── 현재 선택 상태
const state = {
    tags: {},          // 예: { genres: ['액션'], moods: [] ... }
    myOtts: loadMyOtts(),
    onlyMine: false,
    type: 'all',       // 'all' | 'movie' | 'tv'
};
TAG_GROUPS.forEach(g => { state.tags[g.key] = []; });

function loadMyOtts() {
    try {
        const saved = JSON.parse(localStorage.getItem('ottpia-my-otts')) || [];
        return Array.isArray(saved) ? saved.filter(id => PLATFORMS.some(platform => platform.id === id)) : [];
    } catch (error) {
        console.error('저장된 OTT 구독 목록을 불러오지 못했습니다.', error);
        return [];
    }
}

function saveMyOtts() {
    try {
        localStorage.setItem('ottpia-my-otts', JSON.stringify(state.myOtts));
    } catch (error) {
        console.error('OTT 구독 목록을 저장하지 못했습니다.', error);
    }
}

function renderOttChips() {
    const box = document.getElementById('sj-ott-chips');
    box.innerHTML = PLATFORMS.map(platform => `
        <button type="button" class="sj-chip ott ${state.myOtts.includes(platform.id) ? 'on' : ''}"
                style="--sj-color:${platform.color}" data-ott="${platform.id}"
                aria-pressed="${state.myOtts.includes(platform.id)}">${platform.name}</button>
    `).join('');
}

function visiblePlatforms() {
    return state.onlyMine ? PLATFORMS.filter(platform => state.myOtts.includes(platform.id)) : PLATFORMS;
}

// 배열에 값이 있으면 빼고, 없으면 넣기 (칩 눌렀다 뗐다)
function toggle(list, value) {
    const i = list.indexOf(value);
    if (i === -1) list.push(value); else list.splice(i, 1);
}

// ── 화면 그리기: 영화 / 드라마 탭
function renderTypeTabs() {
    const box = document.getElementById('sj-types');
    box.innerHTML = TYPES.map(t => `
        <button type="button" class="sj-type ${state.type === t.id ? 'on' : ''}" role="tab"
                data-type="${t.id}" aria-selected="${state.type === t.id}">${t.name}</button>
    `).join('');
}

// 작품이 지금 고른 종류 탭에 맞는지
function matchesType(item) {
    if (state.type === 'all') return true;
    return state.type === 'movie' ? item.type === '영화' : item.type !== '영화';
}

// 카드에 붙일 종류 표시: 영화 / 드라마 / 예능
function kindLabel(item) {
    if (item.type === '영화') return { text: '영화', cls: 'movie' };
    if (item.genres.includes('예능')) return { text: '예능', cls: 'show' };
    return { text: '드라마', cls: 'drama' };
}

// ── 화면 그리기: 해시태그 칩
function renderTagGroups() {
    const box = document.getElementById('sj-tag-groups');
    box.innerHTML = TAG_GROUPS.map(g => `
        <div class="sj-group">
            <span class="sj-group-name">${g.name}</span>
            <div class="sj-chips">
                ${g.tags.map(t => `
                    <button type="button" class="sj-chip ${state.tags[g.key].includes(t) ? 'on' : ''}"
                            data-group="${g.key}" data-tag="${t}"
                            aria-pressed="${state.tags[g.key].includes(t)}">#${t}</button>
                `).join('')}
            </div>
        </div>
    `).join('');
}

// ── 검색 규칙
// 같은 묶음 안에서는 하나만 맞아도 OK (액션 또는 스릴러)
// 다른 묶음끼리는 모두 맞아야 함 (장르도 맞고 기분도 맞고)
function matchesTags(item) {
    return TAG_GROUPS.every(g => {
        const picked = state.tags[g.key];
        if (picked.length === 0) return true;
        return picked.some(t => item[g.key].includes(t));
    });
}

// 선택한 태그와 몇 개나 겹치는지 (많이 겹칠수록 위로)
function score(item) {
    let n = 0;
    TAG_GROUPS.forEach(g => {
        state.tags[g.key].forEach(t => { if (item[g.key].includes(t)) n++; });
    });
    return n;
}

function pickedTags() {
    return TAG_GROUPS.flatMap(g => state.tags[g.key]);
}

function byRank(a, b) {
    return score(b) - score(a) || (a.rank ?? 0) - (b.rank ?? 0) || b.year - a.year;
}


// ── 결과 만들기 (1) 내 브라우저가 가진 목록에서 찾기
//    태그를 안 골랐을 때, 그리고 샘플 데이터로 동작할 때 사용
//    모자라면 태그가 하나라도 맞는 작품을 "비슷한 작품"으로 채움
function searchLocal(platformId) {
    const mine = CONTENTS.filter(item => item.platform === platformId && matchesType(item));
    const exact = mine.filter(matchesTags).sort(byRank).slice(0, MAX_PER_PLATFORM);
    if (pickedTags().length === 0 || exact.length >= MAX_PER_PLATFORM) return exact;

    const similar = mine
        .filter(item => !exact.includes(item) && score(item) > 0)
        .sort(byRank)
        .slice(0, MAX_PER_PLATFORM - exact.length)
        .map(item => ({ ...item, similar: true }));
    return [...exact, ...similar];
}

// ── 결과 만들기 (2) 서버에 태그 조건을 보내서 TMDB에서 직접 찾기
//    서버가 플랫폼마다 최대 10개를 채워서 돌려줌 (모자라면 비슷한 작품 포함)
async function searchServer(platforms) {
    const params = new URLSearchParams();
    TAG_GROUPS.forEach(g => {
        if (state.tags[g.key].length) params.set(g.key, state.tags[g.key].join(','));
    });
    if (state.type !== 'all') params.set('type', state.type);
    params.set('otts', platforms.map(p => p.id).join(','));
    const res = await fetch('/api/jongwon/search?' + params);
    if (!res.ok) throw new Error('search failed');
    return (await res.json()).platforms || {};
}

function detailHref(item) {
    const isTv = item.type === '시리즈' || item.mediaType === 'tv';
    return detailUrl(isTv ? 'tv' : 'movie', item.tmdbId) || null;
}

// ── 검색 카드를 눌렀을 때 작품정보로 이동
//    샘플 데이터에 TMDB ID가 없으면 제목으로 작품을 찾아 상세 페이지로 연결
function linkOf(item) {
    const href = detailHref(item);
    if (href) return { href };
    return {
        href: `/#search?query=${encodeURIComponent(item.title)}`,
        lookup: true,
    };
}

// ── 화면 그리기: 카드 한 장
function cardHtml(item, i, p, picked) {
    const tags = [...item.genres, ...item.moods];
    const kind = kindLabel(item);
    const link = linkOf(item);
    const linkAttrs = ` href="${esc(link.href)}" title="작품 정보 보기"${link.lookup ? ` data-title-lookup="${esc(item.title)}" data-media-type="${item.type === '시리즈' ? 'tv' : 'movie'}"` : ''}`;
    return `
        <a class="sj-card ${item.poster ? 'has-poster' : ''} ${item.similar ? 'similar' : ''} is-link" style="--sj-color:${p.color}; --ott:${p.color}"${linkAttrs}>
            <div class="sj-card-poster">
                ${item.poster ? `<img src="${esc(item.poster)}" alt="${esc(item.title)} 포스터" loading="lazy">` : `<span class="sj-card-noimg">${esc(item.title)}</span>`}
                <span class="sj-card-rank rank-badge" aria-label="${i + 1}번째">${i + 1}</span>
                <span class="sj-card-ott ott-badge"><i></i>${esc(p.name)}</span>
                <span class="sj-card-hover">작품 정보 보기</span>
            </div>
            <div class="sj-card-badges">
                <span class="sj-card-kind ${kind.cls}">${kind.text}</span>
                ${item.similar ? '<span class="sj-card-similar">비슷한 작품</span>' : ''}
            </div>
            <div class="sj-card-title">${esc(item.title)}</div>
            <div class="sj-card-meta">${[item.year, item.country[0]].filter(Boolean).map(esc).join(' · ')}</div>
            <div class="sj-card-line">${esc(item.line) || '줄거리 정보가 아직 없어요.'}</div>
            <div class="sj-card-tags">
                ${tags.map(t => `<span class="${picked.includes(t) ? 'hit' : ''}">#${esc(t)}</span>`).join('')}
            </div>
        </a>`;
}

function titleResultHtml(item) {
    const href = detailHref(item);
    const mediaType = item.mediaType === 'tv' ? '시리즈' : '영화';
    return `
        <a class="sj-title-result" href="${esc(href)}" title="작품 정보 보기">
            ${item.poster ? `<img class="sj-title-poster" src="${esc(item.poster)}" alt="${esc(item.title)} 포스터" loading="lazy">` : ''}
            <strong>${esc(item.title)}</strong>
            <span class="sj-title-meta">${[mediaType, item.year].filter(Boolean).map(esc).join(' · ')}</span>
            ${item.overview ? `<span class="sj-title-overview">${esc(item.overview)}</span>` : ''}
        </a>`;
}

let titleSearchSeq = 0;
async function renderTitleSearch(query) {
    const box = document.getElementById('sj-title-search');
    const heading = document.getElementById('sj-title-search-heading');
    const results = document.getElementById('sj-title-results');
    if (!query) {
        box.hidden = true;
        return;
    }

    const seq = ++titleSearchSeq;
    box.hidden = false;
    heading.textContent = `"${query}" 작품 검색 중...`;
    results.innerHTML = '';
    renderPeople(document.getElementById('sj-people'), []);
    try {
        const response = await fetch(`/api/tmdb/search-all?query=${encodeURIComponent(query)}`);
        const data = await response.json();
        if (!response.ok) throw new Error(data.error?.message || '작품 검색에 실패했습니다.');
        if (!Array.isArray(data.results)) throw new Error('작품 검색 결과를 확인할 수 없습니다.');
        if (seq !== titleSearchSeq || !document.getElementById('sj-title-search')) return;
        const people = Array.isArray(data.people) ? data.people : [];
        heading.textContent = `"${query}" 검색 결과`;
        results.innerHTML = data.results.length
            ? data.results.map(titleResultHtml).join('')
            : (people.length ? '' : '<p class="sj-empty">검색 결과가 없습니다. 작품명이나 배우 이름을 확인해 주세요.</p>');
        renderPeople(document.getElementById('sj-people'), people, data.personQuery && data.personQuery !== query ? `'${query}' 대신 '${data.personQuery}'(으)로 찾았어요.` : '');
    } catch (error) {
        if (seq !== titleSearchSeq || !document.getElementById('sj-title-search')) return;
        heading.textContent = `"${query}" 검색을 완료하지 못했습니다.`;
        results.innerHTML = `<p class="sj-empty">${esc(error.message || '작품 검색 중 오류가 발생했습니다.')}</p>`;
    }
}

// ── 화면 그리기: 결과 전체
let searchSeq = 0;   // 태그를 빠르게 여러 번 누르면, 늦게 도착한 예전 결과는 버리기 위한 번호

async function renderResults() {
    const seq = ++searchSeq;
    const picked = pickedTags();
    const platforms = visiblePlatforms();
    const summary = document.getElementById('sj-summary');
    const results = document.getElementById('sj-results');

    if (state.onlyMine && platforms.length === 0) {
        summary.textContent = '';
        results.classList.remove('loading');
        results.innerHTML = '<div class="sj-empty">구독 중인 OTT를 위에서 먼저 골라주세요.</div>';
        return;
    }

    // 플랫폼별 결과 모으기
    let lists = null;
    if (source === 'tmdb' && picked.length > 0) {
        summary.textContent = '조건에 맞는 작품을 찾는 중이에요...';
        results.classList.add('loading');
        try {
            lists = await searchServer(platforms);
        } catch (e) { /* 서버 검색 실패 → 아래에서 내 목록으로 대신 찾음 */ }
        if (seq !== searchSeq || !document.getElementById('sj-results')) return;   // 그사이 다른 태그를 눌렀거나 페이지를 떠남
        results.classList.remove('loading');
    }
    const listOf = p => (lists ? lists[p.id] || [] : searchLocal(p.id)).filter(item => matchesType(item));

    let exactTotal = 0;
    let similarTotal = 0;
    const rowsHtml = platforms.map(p => {
        const list = listOf(p);
        const similarCount = list.filter(item => item.similar).length;
        exactTotal += list.length - similarCount;
        similarTotal += similarCount;

        const countText = similarCount
            ? `${list.length}개 <span class="sj-row-similar">(비슷한 작품 ${similarCount}개 포함)</span>`
            : `${list.length}개`;
        return `
            <section class="sj-row" style="--sj-color:${p.color}">
                <div class="sj-row-head">
                    <span class="sj-brand" style="--b-bg:${p.badge.bg}; --b-fg:${p.badge.fg}; --b-accent:${p.badge.accent}">${p.name}</span>
                    <span class="sj-row-count">${countText}</span>
                </div>
                ${list.length
                    ? `<div class="sj-scroll">${list.map((item, i) => cardHtml(item, i, p, picked)).join('')}</div>`
                    : '<div class="sj-empty">조건에 맞는 작품이 없어요. 태그를 줄여보세요.</div>'}
            </section>`;
    }).join('');

    const typeName = { all: '', movie: '영화 · ', tv: '드라마·예능 · ' }[state.type];
    const tagText = typeName + (picked.length ? picked.map(t => '#' + t).join(' ') : '전체');
    const similarText = similarTotal ? ` + 비슷한 작품 ${similarTotal}개` : '';
    summary.innerHTML = `<strong>${tagText}</strong> 검색 결과 · ${platforms.length}개 플랫폼에서 <strong>${exactTotal}개</strong>${similarText}`;
    results.innerHTML = rowsHtml;

    document.getElementById('sj-source').textContent = source === 'tmdb'
        ? '실시간 데이터 · This product uses the TMDB API but is not endorsed or certified by TMDB.'
        : '지금은 샘플 데이터예요. (서버에 TMDB 키가 없거나 연결에 실패했어요)';
}

// ── 클릭 연결
document.getElementById('sj-ott-chips').addEventListener('click', event => {
    const button = event.target.closest('[data-ott]');
    if (!button) return;
    toggle(state.myOtts, button.dataset.ott);
    saveMyOtts();
    renderOttChips();
    renderResults();
});

document.getElementById('sj-only-mine').addEventListener('change', event => {
    state.onlyMine = event.target.checked;
    renderResults();
});

document.getElementById('sj-types').addEventListener('click', e => {
    const btn = e.target.closest('[data-type]');
    if (!btn || btn.dataset.type === state.type) return;
    state.type = btn.dataset.type;
    renderTypeTabs();
    renderResults();
});

document.getElementById('sj-tag-groups').addEventListener('click', e => {
    const btn = e.target.closest('[data-tag]');
    if (!btn) return;
    toggle(state.tags[btn.dataset.group], btn.dataset.tag);
    renderTagGroups();
    renderResults();
});

document.getElementById('sj-reset').addEventListener('click', () => {
    TAG_GROUPS.forEach(g => { state.tags[g.key] = []; });
    renderTagGroups();
    renderResults();
});

document.getElementById('sj-results').addEventListener('click', async event => {
    const link = event.target.closest('a[data-title-lookup]');
    if (!link) return;
    event.preventDefault();

    const title = link.dataset.titleLookup;
    const mediaType = link.dataset.mediaType;
    link.setAttribute('aria-busy', 'true');
    try {
        const response = await fetch(`/api/tmdb/search-all?query=${encodeURIComponent(title)}`);
        const data = await response.json();
        if (!response.ok) throw new Error(data.error?.message || '작품 검색에 실패했습니다.');
        if (!Array.isArray(data.results)) throw new Error('작품 검색 결과를 확인할 수 없습니다.');
        const normalize = value => String(value || '').trim().toLowerCase();
        const exactMatches = data.results.filter(item =>
            normalize(item.title) === normalize(title) || normalize(item.originalTitle) === normalize(title)
        );
        const match = exactMatches.find(item => item.mediaType === mediaType);
        window.location.assign(match ? detailHref(match) : link.href);
    } catch (error) {
        document.getElementById('sj-source').textContent =
            error.message || '작품 검색 중 오류가 발생했습니다.';
        link.removeAttribute('aria-busy');
    }
});
// ── 처음 한 번 그리기
renderOttChips();
renderTypeTabs();
renderTagGroups();
document.getElementById('sj-summary').textContent = '작품 정보를 불러오는 중이에요...';
await Promise.all([loadContents(), renderTitleSearch(titleQuery)]);
if (document.getElementById('sj-results')) renderResults();   // 그사이 다른 페이지로 갔으면 건너뜀
