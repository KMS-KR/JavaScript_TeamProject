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
                    <input id="oc-entry-query" type="search" maxlength="100" autocomplete="off" placeholder="영화·시리즈 제목을 입력하세요" value="${esc(initialQuery)}" required>
                    <button class="oc-button oc-button-primary" type="submit">검색</button>
                </form>
                <p class="oc-entry-status" id="oc-entry-status" role="status" aria-live="polite"></p>
                <section class="oc-entry-results" id="oc-entry-results" aria-label="작품 검색 결과"></section>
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
        const button = form.querySelector('button');
        button.disabled = true;
        status.textContent = '작품을 검색하고 있습니다...';
        results.innerHTML = '';

        try {
            const response = await fetch(`/api/tmdb/search-all?query=${encodeURIComponent(query)}`);
            const data = await response.json();
            if (!response.ok) throw new Error(data.error?.message || '작품 검색에 실패했습니다.');
            if (!Array.isArray(data.results)) throw new Error('검색 결과를 확인할 수 없습니다.');
            if (sequence !== requestSequence) return;

            const cards = data.results.map(resultHtml).filter(Boolean);
            status.textContent = cards.length ? `"${query}" 검색 결과` : `"${query}"에 해당하는 작품을 찾지 못했습니다.`;
            results.innerHTML = cards.join('');
        } catch (error) {
            if (sequence !== requestSequence) return;
            status.textContent = error.message || '작품 검색 중 오류가 발생했습니다.';
        } finally {
            if (sequence === requestSequence) button.disabled = false;
        }
    });

    if (initialQuery) form.requestSubmit();
}

renderSearchPage();
