// 홈 화면 순위: 서버(/api/top10)에서 받아 플랫폼마다 한 줄씩 보여주기
// 넷플릭스는 영화 | 시리즈 전환, 티빙은 TOP 20 을 순서 그대로
const TYPES = [
    { id: 'movie', name: '영화' },
    { id: 'tv',    name: '시리즈' },
];
// 서비스 색은 카드의 OTT 배지 안 작은 점으로만 씁니다 (main.css 의 --ott-* 토큰)
const OTT = {
    netflix: { name: '넷플릭스', color: 'var(--ott-netflix)' },
    tving:   { name: '티빙',     color: 'var(--ott-tving)' },
};
const platformOf = id => (id === 'tving' ? 'tving' : 'netflix');
// 묶음 제목과, 그 안에 들어가는 줄
const GROUPS = [
    { title: '넷플릭스 주간 TOP 10', platform: 'netflix', ids: ['netflix-kr', 'netflix-global'] },
    { title: '티빙 일간 TOP 20',     platform: 'tving',   ids: ['tving'] },
];
const ROW_NAMES = { 'netflix-kr': '한국', 'netflix-global': '글로벌' };   // 티빙은 줄이 하나라 이름 생략

// 외부에서 받아온 글자가 태그로 해석되지 않게 바꿔주기
function esc(text) {
    return String(text ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const dot = date => date.replaceAll('-', '.');

// 기준 날짜: 넷플릭스는 한 주(월~일), 티빙은 수집한 날
function dateText(row) {
    if (row.week) {
        const start = new Date(`${row.week}T00:00:00Z`);
        start.setUTCDate(start.getUTCDate() - 6);
        return `기준 ${dot(start.toISOString().slice(0, 10))} ~ ${dot(row.week)}`;
    }
    if (row.fetchedAt) {
        return `기준 ${new Date(row.fetchedAt).toLocaleDateString('ko-KR')} 수집`;
    }
    return '';
}

function cardHtml(item, platform) {
    const external = item.source === 'wikipedia';
    const tag = item.href ? 'a' : 'div';
    const link = !item.href ? ''
        : ` href="${esc(item.href)}"${external ? ' target="_blank" rel="noopener noreferrer"' : ''}`;
    const meta = [item.season || item.year, item.fromWikipedia ? '출처: 위키백과' : ''].filter(Boolean).map(esc).join(' · ');
    const ott = OTT[platform];
    return `
        <${tag} class="top10-card" title="${esc(item.overview || item.title)}"${link}>
            <div class="top10-poster">
                <span class="top10-noimage">${esc(item.title)}</span>
                ${item.poster ? `<img src="${esc(item.poster)}" data-fallback="${esc(item.fallbackPoster)}" alt="${esc(item.title)} 포스터" loading="lazy">` : ''}
                <span class="top10-rank rank-badge" aria-label="${item.rank}위">${item.rank}</span>
                <span class="top10-ott ott-badge" style="--ott:${ott.color}"><i></i>${ott.name}</span>
                ${item.href && !external ? '<span class="top10-hover">작품 정보 보기</span>' : ''}
            </div>
            <strong class="top10-title">${esc(item.title)}</strong>
            ${meta ? `<span class="top10-meta">${meta}</span>` : ''}
        </${tag}>`;
}

function listHtml(row, type, platform) {
    if (row.error) return `<p class="top10-message">${esc(row.error)}</p>`;
    const list = row.items || row[type];
    if (!list.length) {
        const name = TYPES.find(t => t.id === type).name;
        return `<p class="top10-message">지금 순위에는 ${name} 작품이 없어요.</p>`;
    }
    return `<div class="top10-scroll">${list.map(item => cardHtml(item, platform)).join('')}</div>`;
}

function rowElement(row) {
    let type = 'movie';
    const single = row.id === 'tving';   // 전환 버튼 없이 한 목록
    const section = document.createElement('section');
    section.className = 'top10-row';
    section.dataset.platform = platformOf(row.id);

    const draw = () => {
        section.innerHTML = `
            <div class="top10-head">
                ${ROW_NAMES[row.id] ? `<h3>${ROW_NAMES[row.id]}</h3>` : ''}
                ${single ? '' : `<div class="top10-tabs">
                    ${TYPES.map(t => `<button type="button" class="top10-tab ${t.id === type ? 'active' : ''}"
                        data-type="${t.id}" aria-pressed="${t.id === type}">${t.name}</button>`).join('')}
                </div>`}
                <span class="top10-date">${esc(dateText(row))}</span>
            </div>
            ${listHtml(row, type, platformOf(row.id))}`;
    };

    section.addEventListener('click', e => {
        const button = e.target.closest('[data-type]');
        if (!button) return;
        type = button.dataset.type;
        draw();
    });
    // 포스터를 못 불러오면 다른 이미지로, 그것도 안 되면 제목 카드로
    section.addEventListener('error', e => {
        const img = e.target;
        if (img.tagName !== 'IMG') return;
        if (img.dataset.fallback) {
            img.src = img.dataset.fallback;
            img.dataset.fallback = '';
        } else img.remove();
    }, true);

    draw();
    return section;
}

function groupElement(group, rows) {
    const element = document.createElement('div');
    element.className = 'top10-group';
    element.dataset.platform = group.platform;
    element.innerHTML = `<h2>${group.title}</h2>`;
    element.append(...rows.filter(row => group.ids.includes(row.id)).map(rowElement));
    return element;
}

// ── OTT 필터 칩: 고른 서비스의 순위만 보여주기 (고른 값은 이 브라우저에 기억)
const FILTER_KEY = 'ottpia:home-ott';
function currentFilter() {
    try { return localStorage.getItem(FILTER_KEY) || 'all'; } catch { return 'all'; }
}
function applyFilter(value) {
    document.querySelectorAll('.top10-group').forEach(group => {
        group.hidden = value !== 'all' && group.dataset.platform !== value;
    });
    document.querySelectorAll('.top10-filter [data-ott]').forEach(button => {
        button.setAttribute('aria-pressed', String(button.dataset.ott === value));
    });
}
document.querySelector('.top10-filter')?.addEventListener('click', event => {
    const button = event.target.closest('[data-ott]');
    if (!button) return;
    try { localStorage.setItem(FILTER_KEY, button.dataset.ott); } catch { /* 저장 못 해도 동작에는 문제 없음 */ }
    applyFilter(button.dataset.ott);
});
applyFilter(currentFilter());

async function load() {
    const box = document.getElementById('top10-rows');
    try {
        const res = await fetch('/api/top10');
        if (!res.ok) throw new Error('top10 failed');
        const { rows } = await res.json();
        if (!box.isConnected) return;   // 그사이 다른 페이지로 갔으면 건너뜀
        box.replaceChildren(...GROUPS.map(group => groupElement(group, rows)));
        applyFilter(currentFilter());
    } catch (error) {
        box.innerHTML = '<p class="top10-message">TOP 10을 불러오지 못했어요. 서버(npm start)가 켜져 있는지 확인해 주세요.</p>';
    }
}

load();
