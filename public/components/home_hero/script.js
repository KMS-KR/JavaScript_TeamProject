// 홈 맨 위 히어로: 오늘의 AI 픽을 한 장으로 보여주기
// 데이터는 승우 AI 추천이 쓰는 GET /api/seungwoo/today 를 그대로 씁니다. (AI 호출은 서버가 함)
const hero = document.getElementById('hh');

// 우리 사이트가 색을 가진 OTT (서비스 색은 배지 안의 작은 점으로만 씁니다)
const OTT_COLORS = { netflix: 'var(--ott-netflix)', tving: 'var(--ott-tving)', disney: 'var(--ott-disney)', wavve: 'var(--ott-wavve)', watcha: 'var(--ott-watcha)' };

function esc(value) {
    return String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const SPARK = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2l2.1 6.4L20.5 10l-6.4 2.1L12 18.5l-2.1-6.4L3.5 10l6.4-1.6L12 2z"/></svg>';

function ottBadges(m) {
    const list = m.providers?.list || [];
    if (!list.length) return '';
    return `<div class="hh-otts"><span class="hh-otts-label">볼 수 있는 곳</span>${list.slice(0, 4).map(o =>
        `<span class="ott-badge" style="--ott:${OTT_COLORS[o.id] || '#8b90a0'}"><i></i>${esc(o.id === 'netflix' ? '넷플릭스' : o.id === 'tving' ? '티빙' : o.id === 'disney' ? '디즈니+' : o.id === 'wavve' ? '웨이브' : o.id === 'watcha' ? '왓챠' : o.name)}</span>`
    ).join('')}</div>`;
}

function watchLink(link) {
    try {
        const url = new URL(link);
        return url.protocol === 'https:' && url.hostname === 'www.themoviedb.org' ? url.href : '';
    } catch { return ''; }
}

function render(data) {
    const m = data.movie;
    const kind = m.type === 'tv' ? 'tv' : 'movie';
    const detail = m.tmdbId ? `/community.html?${kind}=${encodeURIComponent(m.tmdbId)}` : '';
    const watch = watchLink(m.providers?.link);
    const meta = [m.type === 'tv' ? '시리즈' : '영화', m.year, ...(m.genres || []).slice(0, 3)].filter(Boolean).map(esc).join(' · ');
    const poster = m.poster
        ? `<img class="hh-poster" src="${esc(m.poster)}" alt="${esc(m.title)} 포스터">`
        : '<div class="hh-poster" aria-hidden="true"></div>';

    hero.innerHTML = `
        ${m.poster ? `<img class="hh-bg" src="${esc(m.poster)}" alt="" aria-hidden="true">` : ''}
        <div class="hh-shade"></div>
        <div class="hh-inner">
            <div>
                <span class="hh-chip">${SPARK}오늘의 AI 픽 · ${esc(data.label)}</span>
                <h1 class="hh-title">${esc(data.theme?.name || '오늘 볼 작품')}</h1>
                <p class="hh-pick"><strong>${esc(m.title)}</strong>${m.hook ? ' — ' + esc(m.hook) : ''}</p>
                <p class="hh-meta">${meta}</p>
                ${ottBadges(m)}
                <div class="hh-actions">
                    ${watch ? `<a class="btn btn-primary" href="${esc(watch)}" target="_blank" rel="noopener noreferrer">볼 수 있는 곳 보기</a>` : ''}
                    ${detail ? `<a class="btn ${watch ? 'btn-secondary' : 'btn-primary'}" href="${esc(detail)}">작품 정보</a>` : ''}
                    <a class="btn btn-secondary" href="#ai">내 기분에 맞는 추천 받기</a>
                </div>
                ${data.notice ? `<p class="hh-notice">${esc(data.notice)} 지금은 기본 추천을 보여드려요.</p>` : ''}
            </div>
            ${detail ? `<a class="hh-poster-link" href="${esc(detail)}" aria-label="${esc(m.title)} 작품 정보 보기">${poster}</a>` : poster}
        </div>`;
    hero.setAttribute('aria-busy', 'false');
}

function renderFallback() {
    hero.innerHTML = `
        <div class="hh-empty">
            <h1>오늘 뭐 볼지 고민이라면</h1>
            <p>오늘의 AI 픽을 불러오지 못했어요. 지금 기분을 알려주면 AI가 골라드려요.</p>
            <a class="btn btn-primary" href="#ai">AI 추천 받으러 가기</a>
        </div>`;
    hero.setAttribute('aria-busy', 'false');
}

async function load() {
    const d = new Date();
    const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    try {
        const res = await fetch(`/api/seungwoo/today?date=${date}`);
        if (!res.ok) throw new Error('today failed');
        const data = await res.json();
        if (!hero.isConnected) return;     // 그사이 다른 화면으로 갔으면 건너뜀
        if (!data.movie?.title) throw new Error('empty');
        render(data);
    } catch (error) {
        if (hero.isConnected) renderFallback();
    }
}

load();
