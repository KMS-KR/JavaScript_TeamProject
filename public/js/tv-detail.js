const root = document.getElementById('tv-root');
const id = new URLSearchParams(window.location.search).get('tv');
const detailLink = document.getElementById('oc-nav-detail');

function esc(value) {
    return String(value ?? '').replace(/[&<>"']/g, character => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
    }[character]));
}

function renderMessage(message, isError = false) {
    root.hidden = false;
    root.innerHTML = `
        <main class="oc-root">
            <div class="oc-shell">
                <section class="oc-api-message ${isError ? 'oc-api-error' : ''}" role="${isError ? 'alert' : 'status'}">
                    <p>${esc(message)}</p>
                    <a class="oc-button oc-button-secondary" href="/community.html">다른 작품 검색</a>
                </section>
            </div>
        </main>`;
}

function fact(label, value) {
    return value ? `<span>${esc(label)} ${esc(value)}</span>` : '';
}

function renderTv(tv) {
    document.title = `${tv.title} — 작품 정보`;
    if (detailLink) detailLink.href = `/community.html?tv=${encodeURIComponent(tv.id)}`;

    const facts = [
        fact('방영', tv.year),
        fact('상태', tv.status),
        fact('시즌', tv.numberOfSeasons),
        fact('에피소드', tv.numberOfEpisodes),
        fact('회당', tv.runtime ? `${tv.runtime}분` : ''),
        fact('평점', tv.tmdbRating === null ? '' : `${tv.tmdbRating.toFixed(1)} / 10`),
        fact('국가', tv.country),
        fact('방송사', tv.networks.join(' · ')),
    ].filter(Boolean).join('');
    const genres = tv.genres.length
        ? `<div class="oc-chips oc-genre-chips">${tv.genres.map(genre => `<span class="oc-chip">${esc(genre)}</span>`).join('')}</div>`
        : '';
    const credits = [
        tv.creators.length ? `<dt>제작</dt><dd>${tv.creators.map(esc).join(' · ')}</dd>` : '',
        tv.cast.length ? `<dt>출연</dt><dd>${tv.cast.map(esc).join(' · ')}</dd>` : '',
    ].join('');

    root.hidden = false;
    root.innerHTML = `
        <main class="oc-root">
            <div class="oc-shell">
                <header class="oc-page-heading">
                    <div>
                        <p class="oc-breadcrumb"><a href="/#home">OTT피아</a> · 작품 정보</p>
                        <h2>작품을 살펴보고, 한 줄로 남겨요.</h2>
                        <p>시리즈 상세 정보</p>
                    </div>
                    <a class="oc-button oc-button-secondary" href="/community.html">다른 작품 검색</a>
                </header>
                <article class="oc-panel oc-detail-card">
                    ${tv.poster ? `<img class="oc-main-poster" src="${esc(tv.poster)}" alt="${esc(tv.title)} 포스터">` : ''}
                    <div class="oc-movie-info">
                        <div class="oc-detail-topline">
                            <span class="oc-eyebrow">TMDB TV DETAILS</span>
                        </div>
                        <h1 id="oc-movie-title">${esc(tv.title)}</h1>
                        ${tv.originalTitle && tv.originalTitle !== tv.title ? `<p class="oc-original-title">${esc(tv.originalTitle)}</p>` : ''}
                        ${facts ? `<div class="oc-movie-facts">${facts}</div>` : ''}
                        ${genres}
                        ${tv.tagline ? `<p class="oc-tagline">${esc(tv.tagline)}</p>` : ''}
                        <section class="oc-synopsis">
                            <h2>작품 소개</h2>
                            <p>${esc(tv.synopsis || '등록된 작품 소개가 없습니다.')}</p>
                        </section>
                        ${credits ? `<dl class="oc-credit">${credits}</dl>` : ''}
                        <div class="oc-movie-footer">
                            <a class="oc-button oc-button-secondary" href="/community.html">다른 작품 검색</a>
                            <a class="oc-action-link" href="${esc(tv.tmdbUrl)}" target="_blank" rel="noopener noreferrer">TMDB 작품 원문 ↗</a>
                        </div>
                    </div>
                </article>
                <p class="oc-demo-note">작품 정보 출처: TMDB. This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
            </div>
        </main>`;
}

if (!id || !/^[1-9]\d{0,9}$/.test(id)) {
    renderMessage('시리즈 ID가 올바르지 않습니다.', true);
} else {
    renderMessage('시리즈 작품 정보를 불러오는 중입니다.');
    try {
        const response = await fetch(`/api/tmdb/tv/${encodeURIComponent(id)}`);
        const data = await response.json();
        if (!response.ok) throw new Error(data.error?.message || '시리즈 작품 정보를 불러오지 못했습니다.');
        if (!data.tv) throw new Error('시리즈 작품 정보가 비어 있습니다.');
        renderTv(data.tv);
    } catch (error) {
        renderMessage(error.message || '시리즈 작품 정보를 불러오지 못했습니다.', true);
    }
}
