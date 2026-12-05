import { renderPeople } from '/js/person-credits.js';

const root = document.getElementById('root');
const params = new URLSearchParams(window.location.search);
const initialQuery = params.get('query')?.trim() || '';
let requestSequence = 0;

function esc(value) {
    return String(value ?? '').replace(/[&<>"']/g, character => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
    }[character]));
}

function detailHref(item) {
    const id = Number(item.id);
    if (!Number.isSafeInteger(id) || id <= 0) return null;
    if (item.mediaType === 'movie') return `/community.html?movie=${encodeURIComponent(String(id))}`;
    if (item.mediaType === 'tv') return `/community.html?tv=${encodeURIComponent(String(id))}`;
    return null;
}

function resultHtml(item) {
    const href = detailHref(item);
    if (!href) return '';
    const type = item.mediaType === 'tv' ? '시리즈' : '영화';
    const poster = item.poster
        ? `<img class="oc-entry-poster" src="${esc(item.poster)}" alt="${esc(item.title)} 포스터" loading="lazy">`
        : `<div class="oc-entry-poster oc-entry-poster-empty" aria-hidden="true">${esc((item.title || '?').slice(0, 1))}</div>`;
    return `
        <a class="oc-panel oc-entry-result" href="${href}">
            ${poster}
            <span class="oc-entry-result-copy">
                <strong>${esc(item.title)}</strong>
                <span class="oc-entry-result-meta">${type}${item.year ? ` · ${esc(item.year)}` : ''}</span>
                <span class="oc-entry-overview">${esc(item.overview || '작품 소개가 등록되지 않았습니다.')}</span>
            </span>
        </a>`;
}

function renderSearchPage() {
    root.innerHTML = `
        <main class="oc-root">
            <div class="oc-shell">
                <header class="oc-page-heading">
                    <div>
                        <p class="oc-breadcrumb"><a href="/#home">OTT피아</a> · 작품 정보</p>
                        <h1>어떤 작품이 궁금하세요?</h1>
                        <p>영화나 시리즈를 검색해 상세 정보를 확인해 보세요.</p>
                    </div>
                </header>
                <form class="oc-entry-search" id="oc-entry-form" role="search">
                    <label class="oc-sr-only" for="oc-entry-query">영화 또는 시리즈 제목</label>
                    <input id="oc-entry-query" type="search" maxlength="100" autocomplete="off" placeholder="영화·시리즈 제목이나 배우 이름을 입력하세요" value="${esc(initialQuery)}" required>
                    <button class="oc-button oc-button-primary" type="submit">검색</button>
                </form>
                <p class="oc-entry-status" id="oc-entry-status" role="status" aria-live="polite"></p>
                <section class="oc-entry-results" id="oc-entry-results" aria-label="작품 검색 결과"></section>
                <section class="pc" id="oc-people" hidden></section>
                <section class="oc-rec" id="oc-rec" aria-labelledby="oc-rec-title" hidden>
                    <h2 class="oc-rec-title" id="oc-rec-title"></h2>
                    <p class="oc-rec-sub" id="oc-rec-sub"></p>
                    <div class="oc-rec-grid" id="oc-rec-grid"></div>
                </section>
            </div>
        </main>`;

    const form = document.getElementById('oc-entry-form');
    const input = document.getElementById('oc-entry-query');
    const status = document.getElementById('oc-entry-status');
    const results = document.getElementById('oc-entry-results');

    form.addEventListener('submit', async event => {
        event.preventDefault();
        const query = input.value.trim();
        if (!query) {
            status.textContent = '검색할 작품명을 입력해 주세요.';
            results.innerHTML = '';
            input.focus();
            return;
        }

        const sequence = ++requestSequence;
        document.getElementById('oc-rec').hidden = true;
        const button = form.querySelector('button');
        button.disabled = true;
        status.textContent = '작품을 검색하고 있습니다...';
        results.innerHTML = '';
        renderPeople(document.getElementById('oc-people'), []);

        try {
            const response = await fetch(`/api/tmdb/search-all?query=${encodeURIComponent(query)}`);
            const data = await response.json();
            if (!response.ok) throw new Error(data.error?.message || '작품 검색에 실패했습니다.');
            if (!Array.isArray(data.results)) throw new Error('검색 결과를 확인할 수 없습니다.');
            if (sequence !== requestSequence) return;

            const cards = data.results.map(resultHtml).filter(Boolean);
            const people = Array.isArray(data.people) ? data.people : [];
            status.textContent = cards.length || people.length ? `"${query}" 검색 결과` : `"${query}"에 해당하는 작품이나 인물을 찾지 못했습니다.`;
            results.innerHTML = cards.join('');
            renderPeople(document.getElementById('oc-people'), people, data.personQuery && data.personQuery !== query ? `'${query}' 대신 '${data.personQuery}'(으)로 찾았어요.` : '');
        } catch (error) {
            if (sequence !== requestSequence) return;
            status.textContent = error.message || '작품 검색 중 오류가 발생했습니다.';
        } finally {
            if (sequence === requestSequence) button.disabled = false;
        }
    });

    if (initialQuery) form.requestSubmit();
}

// ── 검색 전 빈 화면 채우기: 비슷한 작품(최근 본 영화 기준) 또는 지금 인기 작품 5편
function recCard(item) {
    const href = detailHref(item);
    if (!href) return '';
    const poster = item.poster
        ? `<img src="${esc(item.poster)}" alt="${esc(item.title)} 포스터" loading="lazy">`
        : `<span class="oc-rec-noimg" aria-hidden="true">${esc((item.title || '?').slice(0, 1))}</span>`;
    const meta = [item.mediaType === 'tv' ? '시리즈' : '영화', item.year].filter(Boolean).map(esc).join(' · ');
    return `<a class="oc-rec-card" href="${href}"><span class="oc-rec-poster">${poster}<span class="oc-rec-hover">작품 정보 보기</span></span><strong>${esc(item.title)}</strong><span class="oc-rec-meta">${meta}</span></a>`;
}

function lastViewed() {
    try {
        const value = JSON.parse(localStorage.getItem('ottpia:last-viewed') || 'null');
        return value && value.type === 'movie' && /^[1-9]\d{0,9}$/.test(String(value.id)) ? value : null;
    } catch { return null; }
}

async function similarToLastViewed() {
    const last = lastViewed();
    if (!last) return null;
    const [movieRes, relatedRes] = await Promise.all([
        fetch(`/api/tmdb/movies/${last.id}`),
        fetch(`/api/tmdb/movies/${last.id}/related?kind=similar`),
    ]);
    if (!movieRes.ok || !relatedRes.ok) return null;
    const movie = await movieRes.json();
    const related = await relatedRes.json();
    const items = (related.results || []).filter(item => item.poster).slice(0, 5).map(item => ({ ...item, mediaType: 'movie' }));
    if (items.length < 3) return null;
    return { title: `'${movie.title}'와 비슷한 작품`, sub: '최근 보신 작품을 기준으로 골랐어요.', items };
}

async function popularNow() {
    const res = await fetch('/api/top10');
    if (!res.ok) return null;
    const { rows } = await res.json();
    const seen = new Set();
    const pool = rows.flatMap(row => [...(row.items || []), ...(row.movie || []), ...(row.tv || [])]);
    const items = pool
        .filter(item => item.poster && typeof item.href === 'string' && /^\/community\.html\?(movie|tv)=[1-9]\d{0,9}$/.test(item.href) && !seen.has(item.title) && seen.add(item.title))
        .slice(0, 5)
        .map(item => {
            const [mediaType, id] = item.href.split('?')[1].split('=');
            return { id, mediaType, title: item.title, poster: item.poster, year: item.year };
        });
    if (!items.length) return null;
    return { title: '지금 인기 있는 작품', sub: '넷플릭스·티빙 순위에 오른 작품이에요. 눌러서 작품 정보를 확인해 보세요.', items };
}

async function renderRecommendations() {
    try {
        const picked = (await similarToLastViewed().catch(() => null)) || (await popularNow());
        const box = document.getElementById('oc-rec');
        if (!picked || !box || requestSequence > 0) return;     // 그사이 검색을 시작했으면 건너뜀
        const cards = picked.items.map(recCard).filter(Boolean);
        if (!cards.length) return;
        document.getElementById('oc-rec-title').textContent = picked.title;
        document.getElementById('oc-rec-sub').textContent = picked.sub;
        document.getElementById('oc-rec-grid').innerHTML = cards.join('');
        box.hidden = false;
    } catch { /* 추천을 못 불러와도 검색은 그대로 쓸 수 있어요 */ }
}

renderSearchPage();
if (!initialQuery) renderRecommendations();
