// 규빈: 작품 정보 > 영화 상세 화면  (주소: /community.html?movie=영화ID)
//
// 화면 구성
//   1) 상세 카드   : 포스터, 제목, 개봉·국가·상영시간, 장르, 줄거리, 감독·출연     GET /api/tmdb/movies/:id
//   2) 별점·한줄평 : 별 반 개 = 1점(10점 만점), 작성·삭제·정렬, 스포일러 글은 가려서 표시
//   3) 오른쪽 패널 : TMDB 평점, 이 브라우저의 한줄평 평균, 함께 살펴볼 작품          GET /api/tmdb/movies/:id/related
//   4) 스포일러 확인 버튼 → 사이트의 스포일러 페이지(/#spoiler)로 이동
//
// 한줄평과 "보고 싶은 작품"은 서버가 아니라 이 브라우저(localStorage)에만 저장됩니다.
import { esc, detailUrl } from './utils.js';

const root = document.getElementById('root');
const movieId = new URLSearchParams(window.location.search).get('movie');

const REVIEW_KEY = 'ottpia:reviews';     // { 영화ID: [ { id, nick, rating, text, spoiler, at } ] }
const WISH_KEY = 'ottpia:wishlist';      // [ 영화ID, ... ]
const MAX_TEXT = 80;                     // 한줄평 최대 글자 수

const STAR = '<svg viewBox="0 0 24 24" width="28" height="28" fill="currentColor" aria-hidden="true"><path d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7L12 17.3 5.8 20.9l1.6-7L2 9.2l7.1-.6z"/></svg>';

// 화면이 기억하는 값
const state = {
    movie: null,
    rating: 0,              // 작성 중인 별점 (0 = 아직 안 고름)
    sort: 'latest',         // 한줄평 정렬: latest(최신순) | high(평점 높은순)
    relatedKind: 'similar', // 함께 살펴볼 작품: similar(비슷한 작품) | other(다른 인기 작품)
    opened: new Set(),      // 내용을 펼쳐 본 스포일러 한줄평 id
};

// ── 1. 브라우저 저장소 (사생활 보호 모드 등에서 막혀 있을 수 있어 try/catch)
function load(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
function save(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
}
const reviews = () => load(REVIEW_KEY, {})[movieId] || [];
function saveReviews(list) {
    const all = load(REVIEW_KEY, {});
    all[movieId] = list;
    return save(REVIEW_KEY, all);
}
const isWished = () => load(WISH_KEY, []).includes(movieId);

// ── 2. 작은 화면 조각
function stars(value, clickable = false) {
    // 별 5개. 각 별의 왼쪽 반 = 홀수 점수, 오른쪽 반 = 짝수 점수
    return `<span class="oc-stars">${[1, 2, 3, 4, 5].map(n => {
        const fill = Math.max(0, Math.min(2, value - (n - 1) * 2)) * 50;   // 0 / 50 / 100 %
        const buttons = clickable
            ? `<button type="button" data-rate="${n * 2 - 1}" aria-label="${n * 2 - 1}점" style="left:0"></button>
               <button type="button" data-rate="${n * 2}" aria-label="${n * 2}점" style="left:50%"></button>`
            : '';
        return `<span class="oc-star">${STAR}<span class="oc-star-fill" style="width:${fill}%">${STAR}</span>${buttons}</span>`;
    }).join('')}</span>`;
}

function showToast(message) {
    document.querySelector('.oc-toast')?.remove();
    const toast = document.createElement('div');
    toast.className = 'oc-toast';
    toast.setAttribute('role', 'status');
    toast.textContent = message;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 2400);
}

function renderMessage(message, isError = false) {
    root.innerHTML = `
        <main class="oc-root"><div class="oc-shell">
            <section class="oc-api-message ${isError ? 'oc-api-error' : ''}" role="${isError ? 'alert' : 'status'}">
                <p>${esc(message)}</p>
                <a class="oc-button oc-button-secondary" href="/community.html">다른 작품 검색</a>
            </section>
        </div></main>`;
}

// ── 3. 페이지 전체 틀 (한 번만 그림)
function renderPage(movie) {
    document.title = `${movie.title} — 작품 정보`;
    const facts = [movie.year, movie.country, movie.runtime ? `${movie.runtime}분` : '']
        .filter(Boolean).map(f => `<span>${esc(f)}</span>`).join('');
    const genres = movie.genres.length
        ? `<div class="oc-chips oc-genre-chips">${movie.genres.map(g => `<span class="oc-chip">#${esc(g)}</span>`).join('')}</div>` : '';
    const credits = [
        movie.director ? `<dt>감독</dt><dd>${esc(movie.director)}</dd>` : '',
        movie.cast.length ? `<dt>출연</dt><dd>${movie.cast.map(esc).join(' · ')}</dd>` : '',
    ].join('');
    const spoilerHref = `/?movie=${encodeURIComponent(movie.id)}#spoiler`;

    root.innerHTML = `
        <main class="oc-root"><div class="oc-shell">
            <header class="oc-page-heading">
                <div>
                    <p class="oc-breadcrumb"><a href="/#home">OTT피아</a> · 작품 정보</p>
                    <h2>작품을 살펴보고, 한 줄로 남겨요.</h2>
                    <p>반전과 결말은 스포일러 페이지에서 따로 확인할 수 있어요.</p>
                </div>
                <a class="oc-button oc-button-secondary" href="/community.html">다른 작품 검색</a>
            </header>

            <article class="oc-panel oc-detail-card">
                ${movie.poster ? `<img class="oc-main-poster oc-poster" src="${esc(movie.poster)}" alt="${esc(movie.title)} 포스터">` : ''}
                <div class="oc-movie-info">
                    <div class="oc-detail-topline"><span class="oc-eyebrow">TMDB MOVIE DETAILS</span></div>
                    <h1 id="oc-movie-title">${esc(movie.title)}</h1>
                    ${movie.originalTitle && movie.originalTitle !== movie.title ? `<p class="oc-original-title">${esc(movie.originalTitle)}</p>` : ''}
                    ${facts ? `<div class="oc-movie-facts">${facts}</div>` : ''}
                    ${genres}
                    ${movie.tagline ? `<p class="oc-tagline">${esc(movie.tagline)}</p>` : ''}
                    <section class="oc-synopsis">
                        <h2>작품 소개</h2>
                        <p>${esc(movie.synopsis || '등록된 작품 소개가 없어요.')}</p>
                    </section>
                    ${credits ? `<dl class="oc-credit">${credits}</dl>` : ''}
                    <div class="oc-movie-footer">
                        <button type="button" class="oc-button oc-button-secondary" id="oc-wish" aria-pressed="false"></button>
                        <a class="oc-action-link" href="${esc(movie.tmdbUrl)}" target="_blank" rel="noopener noreferrer">TMDB 작품 원문 ↗</a>
                        <a class="oc-button oc-button-spoiler" href="${spoilerHref}">스포일러 확인</a>
                    </div>
                </div>
            </article>

            <div class="oc-detail-layout">
                <section class="oc-reviews-slot oc-panel oc-review-panel" aria-labelledby="oc-review-title">
                    <div class="oc-section-heading">
                        <h2 id="oc-review-title">별점 · 한줄평 <span id="oc-review-count">0</span></h2>
                        <span class="oc-small oc-muted">최대 ${MAX_TEXT}자</span>
                    </div>
                    <form class="oc-review-form" id="oc-review-form">
                        <div class="oc-form-rating">
                            <span class="oc-field-caption">이 작품, 어땠나요?</span>
                            <span class="oc-small oc-muted">별 반 개 = 1점</span>
                        </div>
                        <div class="oc-rating-control" id="oc-rating"></div>
                        <div class="oc-review-inputs">
                            <div class="oc-nickname">
                                <label class="oc-sr-only" for="oc-nick">닉네임</label>
                                <input id="oc-nick" maxlength="12" placeholder="닉네임 (선택)" autocomplete="off">
                            </div>
                            <div class="oc-review-text">
                                <label class="oc-sr-only" for="oc-text">한줄평</label>
                                <input id="oc-text" maxlength="${MAX_TEXT}" placeholder="결말을 밝히지 않고 감상을 남겨 주세요" autocomplete="off">
                                <span id="oc-text-count">0/${MAX_TEXT}</span>
                            </div>
                        </div>
                        <div class="oc-form-bottom">
                            <label class="oc-check"><input type="checkbox" id="oc-spoiler"> 스포일러 포함 (가려서 표시)</label>
                            <button type="submit" class="oc-button oc-button-primary">한줄평 등록</button>
                        </div>
                        <p class="oc-error" id="oc-form-error" role="alert"></p>
                    </form>
                    <div class="oc-list-toolbar">
                        <div class="oc-text-tabs" role="group" aria-label="정렬">
                            <button type="button" data-sort="latest">최신순</button>
                            <button type="button" data-sort="high">평점 높은순</button>
                        </div>
                        <span class="oc-small oc-muted">이 브라우저에만 저장돼요</span>
                    </div>
                    <div id="oc-review-list"></div>
                </section>

                <aside class="oc-detail-aside">
                    <section class="oc-panel oc-score-card">
                        <p>TMDB 평균 평점</p>
                        <div class="oc-big-score">${STAR}<strong>${movie.tmdbRating === null ? '—' : movie.tmdbRating.toFixed(1)}</strong><span>/ 10</span></div>
                        <p>${movie.tmdbVoteCount.toLocaleString('ko-KR')}명이 TMDB에서 평가</p>
                    </section>
                    <section class="oc-panel oc-score-card" id="oc-my-score"></section>
                    <section class="oc-panel oc-related">
                        <h2>함께 살펴볼 작품</h2>
                        <div class="oc-text-tabs oc-related-tabs" role="group" aria-label="추천 종류">
                            <button type="button" data-kind="similar">비슷한 작품</button>
                            <button type="button" data-kind="other">다른 인기 작품</button>
                        </div>
                        <div id="oc-related-list"><p class="oc-small oc-muted">불러오는 중이에요...</p></div>
                    </section>
                </aside>
            </div>

            <p class="oc-demo-note">작품 정보 출처: TMDB. This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
        </div></main>`;
}

// ── 4. 부분별로 다시 그리기 (값이 바뀔 때마다 그 부분만)
function renderWish() {
    const button = document.getElementById('oc-wish');
    const on = isWished();
    button.setAttribute('aria-pressed', String(on));
    button.classList.toggle('oc-button-selected', on);
    button.textContent = on ? '✓ 보고 싶은 작품' : '＋ 보고 싶은 작품';
}

function renderRating() {
    document.getElementById('oc-rating').innerHTML =
        `${stars(state.rating, true)}<strong>${state.rating ? state.rating : '—'}<small> / 10</small></strong>`;
}

function renderMyScore() {
    const list = reviews();
    const avg = list.length ? list.reduce((sum, r) => sum + r.rating, 0) / list.length : null;
    const spoilers = list.filter(r => r.spoiler).length;
    document.getElementById('oc-my-score').innerHTML = `
        <p>이 브라우저의 한줄평 점수</p>
        <div class="oc-big-score">${STAR}<strong>${avg === null ? '—' : avg.toFixed(1)}</strong><span>/ 10</span></div>
        <p>한줄평 ${list.length}개${spoilers ? ` · 스포일러 포함 ${spoilers}개` : ''}</p>`;
}

function renderReviews() {
    const list = [...reviews()].sort((a, b) =>
        state.sort === 'high' ? b.rating - a.rating || b.at - a.at : b.at - a.at);
    document.getElementById('oc-review-count').textContent = list.length;
    document.querySelectorAll('[data-sort]').forEach(b => b.classList.toggle('is-active', b.dataset.sort === state.sort));

    document.getElementById('oc-review-list').innerHTML = list.length ? list.map(r => {
        const hidden = r.spoiler && !state.opened.has(r.id);
        const body = hidden
            ? `<button type="button" class="oc-spoiler" data-open="${esc(r.id)}">결말이나 반전이 담긴 한줄평이에요<strong>눌러서 보기</strong></button>`
            : `<p class="oc-review-body">${esc(r.text)}</p>`;
        return `
            <article class="oc-review">
                <div class="oc-review-top">
                    <div class="oc-user"><strong>${esc(r.nick || '익명')}</strong>
                        <span class="oc-small oc-muted">${new Date(r.at).toLocaleDateString('ko-KR')}</span>
                        ${r.spoiler ? '<span class="oc-tiny-tag">스포일러</span>' : ''}</div>
                    <span class="oc-review-score">★ ${r.rating}<small>/10</small></span>
                </div>
                ${body}
                <div class="oc-review-bottom"><span></span>
                    <button type="button" class="oc-action-link" data-delete="${esc(r.id)}">삭제</button></div>
            </article>`;
    }).join('') : `<div class="oc-empty"><h3>첫 한줄평을 남겨 주세요.</h3><p>별점과 짧은 감상 한 줄이면 충분해요.</p></div>`;
    renderMyScore();
}

async function renderRelated() {
    const kind = state.relatedKind;
    document.querySelectorAll('[data-kind]').forEach(b => b.classList.toggle('is-active', b.dataset.kind === kind));
    const box = document.getElementById('oc-related-list');
    try {
        const res = await fetch(`/api/tmdb/movies/${encodeURIComponent(movieId)}/related?kind=${kind}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error?.message);
        if (kind !== state.relatedKind) return;   // 그사이 탭을 바꿨으면 버림
        const items = (data.results || []).filter(m => m.poster).slice(0, 5);
        box.innerHTML = items.length ? items.map(m => `
            <a class="oc-related-movie" href="${detailUrl('movie', m.id)}">
                <img class="oc-poster" src="${esc(m.poster)}" alt="${esc(m.title)} 포스터" loading="lazy">
                <span><strong>${esc(m.title)}</strong><small>${esc(m.year || '개봉일 미등록')}</small></span>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>
            </a>`).join('') : '<p class="oc-small oc-muted">표시할 작품이 없어요.</p>';
    } catch {
        if (kind === state.relatedKind) box.innerHTML = '<p class="oc-small oc-muted">작품 목록을 불러오지 못했어요.</p>';
    }
}

// ── 5. 버튼·입력 연결
function connectEvents() {
    document.getElementById('oc-wish').addEventListener('click', () => {
        const list = load(WISH_KEY, []);
        const next = list.includes(movieId) ? list.filter(id => id !== movieId) : [...list, movieId];
        if (!save(WISH_KEY, next)) return showToast('브라우저 저장이 막혀 있어 저장하지 못했어요.');
        renderWish();
        showToast(next.includes(movieId) ? '보고 싶은 작품에 저장했어요.' : '보고 싶은 작품에서 뺐어요.');
    });

    document.getElementById('oc-rating').addEventListener('click', e => {
        const star = e.target.closest('[data-rate]');
        if (!star) return;
        state.rating = Number(star.dataset.rate);
        renderRating();
        document.querySelector(`[data-rate="${state.rating}"]`)?.focus();
    });

    const text = document.getElementById('oc-text');
    text.addEventListener('input', () => {
        document.getElementById('oc-text-count').textContent = `${text.value.length}/${MAX_TEXT}`;
    });

    document.getElementById('oc-review-form').addEventListener('submit', e => {
        e.preventDefault();
        const error = document.getElementById('oc-form-error');
        const value = text.value.trim();
        if (!state.rating) { error.textContent = '별점을 먼저 선택해 주세요.'; return; }
        if (!value) { error.textContent = '한줄평을 입력해 주세요.'; text.focus(); return; }
        const review = {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            nick: document.getElementById('oc-nick').value.trim(),
            rating: state.rating,
            text: value,
            spoiler: document.getElementById('oc-spoiler').checked,
            at: Date.now(),
        };
        if (!saveReviews([review, ...reviews()])) { error.textContent = '브라우저 저장이 막혀 있어 저장하지 못했어요.'; return; }
        error.textContent = '';
        e.target.reset();
        state.rating = 0;
        renderRating();
        document.getElementById('oc-text-count').textContent = `0/${MAX_TEXT}`;
        renderReviews();
        showToast('한줄평을 저장했어요.');
    });

    document.querySelector('.oc-list-toolbar').addEventListener('click', e => {
        const button = e.target.closest('[data-sort]');
        if (!button) return;
        state.sort = button.dataset.sort;
        renderReviews();
    });

    document.getElementById('oc-review-list').addEventListener('click', e => {
        const open = e.target.closest('[data-open]');
        if (open) { state.opened.add(open.dataset.open); renderReviews(); return; }
        const del = e.target.closest('[data-delete]');
        if (del) {
            saveReviews(reviews().filter(r => r.id !== del.dataset.delete));
            renderReviews();
            showToast('한줄평을 삭제했어요.');
        }
    });

    document.querySelector('.oc-related-tabs').addEventListener('click', e => {
        const button = e.target.closest('[data-kind]');
        if (!button || button.dataset.kind === state.relatedKind) return;
        state.relatedKind = button.dataset.kind;
        renderRelated();
    });
}

// ── 6. 시작: 영화 정보를 받아 화면을 그림
async function start() {
    if (!movieId || !/^[1-9]\d{0,9}$/.test(movieId)) {
        renderMessage('영화 ID가 올바르지 않습니다.', true);
        return;
    }
    renderMessage('영화 정보를 불러오는 중이에요...');
    try {
        const res = await fetch(`/api/tmdb/movies/${encodeURIComponent(movieId)}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error?.message || '영화 정보를 불러오지 못했어요.');
        const movie = data.movie || data;
        if (!movie?.title) throw new Error('영화 정보가 비어 있어요.');
        state.movie = movie;
        save('ottpia:last-viewed', { type: 'movie', id: movieId });   // 작품 정보 첫 화면의 "비슷한 작품" 추천에 사용
        renderPage(movie);
        renderWish();
        renderRating();
        renderReviews();
        connectEvents();
        renderRelated();
    } catch (error) {
        renderMessage(error.message || '영화 정보를 불러오지 못했어요.', true);
    }
}

start();
