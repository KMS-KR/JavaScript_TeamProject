// 배우·감독 이름으로 검색했을 때: 인물 카드 + 그 사람의 출연작(영화·시리즈) 목록
// 태그 검색 화면과 작품 정보 화면이 함께 씁니다. 데이터: GET /api/tmdb/person/:id/credits
let sequence = 0;

function esc(value) {
    return String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function workCard(work) {
    const kind = work.mediaType === 'tv' ? 'tv' : 'movie';
    const href = '/community.html?' + kind + '=' + encodeURIComponent(work.id);
    return '<a class="pc-card" href="' + href + '">' +
        '<span class="pc-poster"><img src="' + esc(work.poster) + '" alt="' + esc(work.title) + ' 포스터" loading="lazy"><span class="pc-hover">작품 정보 보기</span></span>' +
        '<strong>' + esc(work.title) + '</strong>' +
        '<span class="pc-meta">' + (kind === 'tv' ? '시리즈' : '영화') + (work.year ? ' · ' + esc(work.year) : '') + '</span>' +
        (work.role ? '<span class="pc-role">' + esc(work.role) + '</span>' : '') +
        '</a>';
}

async function showCredits(box, person) {
    const seq = ++sequence;
    const list = box.querySelector('.pc-credits');
    list.innerHTML = '<p class="pc-message">' + esc(person.name) + '님의 출연작을 불러오는 중이에요...</p>';
    box.querySelectorAll('.pc-person').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.id === person.id)));
    try {
        const res = await fetch('/api/tmdb/person/' + encodeURIComponent(person.id) + '/credits');
        const data = await res.json();
        if (!res.ok) throw new Error(data.error?.message || '출연작을 불러오지 못했어요.');
        if (seq !== sequence) return;
        const variety = data.variety || [];
        list.innerHTML = (data.results.length
            ? '<p class="pc-count">' + esc(person.name) + ' 영화·드라마 <strong>' + data.results.length + '</strong>편 (최신작순)</p><div class="pc-grid">' + data.results.map(workCard).join('') + '</div>'
            : '<p class="pc-message">' + esc(person.name) + '님의 영화·드라마 정보를 찾지 못했어요.</p>')
            + (variety.length ? '<p class="pc-count pc-count-sub">예능·본인 출연 <strong>' + variety.length + '</strong>편</p><div class="pc-grid">' + variety.map(workCard).join('') + '</div>' : '');
    } catch (error) {
        if (seq === sequence) list.innerHTML = '<p class="pc-message">' + esc(error.message || '출연작을 불러오지 못했어요.') + '</p>';
    }
}

export function renderPeople(box, people, notice = '') {
    sequence += 1;
    if (!box) return;
    if (!Array.isArray(people) || !people.length) {
        box.hidden = true;
        box.innerHTML = '';
        return;
    }
    box.hidden = false;
    box.innerHTML = '<h2 class="pc-title">인물 검색 결과</h2>' +
        (notice ? '<p class="pc-notice">' + esc(notice) + '</p>' : '') +
        '<div class="pc-people">' + people.map(p =>
            '<button type="button" class="pc-person" data-id="' + esc(p.id) + '" aria-pressed="false">' +
            (p.profile ? '<img src="' + esc(p.profile) + '" alt="" loading="lazy">' : '<span class="pc-noimg" aria-hidden="true">' + esc((p.name || '?').slice(0, 1)) + '</span>') +
            '<span class="pc-person-copy"><strong>' + esc(p.name) + '</strong><small>' + esc([p.department === 'Acting' ? '배우' : p.department === 'Directing' ? '감독' : p.department, (p.knownFor || []).join(', ')].filter(Boolean).join(' · ')) + '</small></span>' +
            '</button>').join('') + '</div>' +
        '<div class="pc-credits" aria-live="polite"></div>';
    const byId = Object.fromEntries(people.map(p => [p.id, p]));
    box.querySelector('.pc-people').addEventListener('click', event => {
        const button = event.target.closest('.pc-person');
        if (button) showCredits(box, byId[button.dataset.id]);
    });
    showCredits(box, people[0]);
}
