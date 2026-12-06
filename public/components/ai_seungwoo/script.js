// 승우: AI 추천 탭 화면 담당
// AI 호출은 서버(api_seungwoo.js)가 하고, 여기서는 결과를 받아 화면에 그리기만 합니다.
//   - AI 채팅 추천:      POST /api/seungwoo/chat
//   - 상황별 큐레이션:   POST /api/seungwoo/curate
//   - 지금 날씨(자동):   GET  /api/weather   (api_weather.js, 서울 기준)
// 영화와 OTT 시리즈를 함께 추천합니다. 포스터·시즌 수·볼 수 있는 OTT 는 서버가 TMDB 에서 찾아 붙여 줍니다.
// (TMDB 키가 없으면 OTT 배지는 종원 검색 데이터로 대신 찾아 붙입니다.)
// 날씨·요일은 자동으로 채우고 사용자는 기분만 고르면 됩니다. (틀리면 "바꾸기"로 직접 고르기)
import { PLATFORMS, CONTENTS as SAMPLE } from '../search_jongwon/data.js';

const DAYS = ['일', '월', '화', '수', '목', '금', '토'];
const WEATHER_ICON = { 맑음: '☀️', 흐림: '☁️', 비: '🌧️', 눈: '❄️', 추움: '🥶', 더움: '🥵' };

const OPTIONS = {
    weather: Object.entries(WEATHER_ICON).map(([value, icon]) => ({ value, label: `${icon} ${value}` })),
    day: DAYS.map(d => ({ value: d, label: d })),
    mood: [
        { value: '지침', emoji: '😮‍💨', text: '지쳤어요' }, { value: '신남', emoji: '😆', text: '신나요' },
        { value: '울적', emoji: '😢', text: '울적해요' }, { value: '설렘', emoji: '💗', text: '설레요' },
        { value: '심심', emoji: '🥱', text: '심심해요' }, { value: '스트레스', emoji: '🤯', text: '스트레스 폭발' },
        { value: '생각', emoji: '🤔', text: '생각에 잠기고 싶어요' },
    ],
    // 구독 중인 OTT (고르면 그 OTT 에서 볼 수 있는 작품만)
    ott: [{ value: '', label: '상관없어요' }, ...PLATFORMS.map(p => ({ value: p.id, label: p.name, color: p.color }))],
};

const now = new Date();
const state = {
    weather: null, day: DAYS[now.getDay()], mood: null, ott: '',   // 요일은 오늘, OTT 는 상관없음으로 미리 선택
    tempC: null, auto: true,       // auto: 날씨를 자동으로 채우는 중
    manual: false,                 // "바꾸기"를 눌러 날씨·요일을 직접 고르는 중
    weatherFailed: false,
};
let shown = [];          // 큐레이션에서 이미 보여준 제목 (다시 받기 때 겹치지 않게)
let catalog = SAMPLE;    // 우리 사이트 작품 목록 (OTT 배지용)
let busy = false;

const $ = id => document.getElementById(id);

// 외부 데이터에 < > 같은 기호가 있어도 화면이 깨지지 않게
function esc(v) {
    return String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// ── 포스터 & OTT 표시
const platformOf = id => PLATFORMS.find(p => p.id === id);

// TMDB 키가 없을 때만: 종원 검색 데이터에 같은 제목이 있으면 그 OTT
function ottOf(movie) {
    const hit = catalog.find(c => c.title === movie.title);
    return hit ? platformOf(hit.platform) : null;
}

function posterHtml(movie, size = '') {
    return movie.poster
        ? `<img class="sw-poster ${size}" src="${esc(movie.poster)}" alt="${esc(movie.title)} 포스터">`
        : `<div class="sw-poster sw-poster-empty ${size}" aria-hidden="true"><span>${esc(movie.title[0] || '?')}</span></div>`;
}

function typeHtml(m) {
    return `<span class="sw-type">${m.type === 'tv' ? '시리즈' : '영화'}</span>`;
}

function metaHtml(m) {
    const isTv = m.type === 'tv';
    const parts = [
        m.year && `${m.year}`,
        isTv && m.seasons && `시즌 ${m.seasons}개`,
        m.director && `${isTv ? '연출' : '감독'} ${m.director}`,
        ...(m.genres || []),
    ].filter(Boolean);
    return `<p class="sw-meta">${typeHtml(m)}${parts.map(esc).join(' · ')}</p>`;
}

function detailLink(m, label = '작품 정보') {
    if (!m.tmdbId) return '';
    return `<a class="sw-link" href="/community.html?${m.type === 'tv' ? 'tv' : 'movie'}=${encodeURIComponent(m.tmdbId)}">${label} →</a>`;
}

// 볼 수 있는 OTT (TMDB → JustWatch 정보). 우리 사이트 OTT 는 한국어 이름 + 서비스 색 점으로
function ottBadge(name, color) {
    return `<span class="ott-badge sw-ott" style="--ott:${color}"><i></i>${esc(name)}</span>`;
}
function ottHtml(m, small = false) {
    const list = m.providers?.list || [];
    if (list.length) {
        const shown = list.slice(0, small ? 3 : 5);
        return `<div class="sw-otts${small ? ' is-small' : ''}">
            <span class="sw-otts-label">볼 수 있는 곳</span>
            ${shown.map(o => {
                const p = platformOf(o.id);
                return p
                    ? ottBadge(p.name, p.color)
                    : `<span class="ott-badge sw-ott">${o.logo ? `<img src="${esc(o.logo)}" alt="" loading="lazy">` : '<i></i>'}${esc(o.name)}</span>`;
            }).join('')}
        </div>`;
    }
    const p = ottOf(m);
    return p ? `<div class="sw-otts">${ottBadge(`${p.name}에서 바로 보기`, p.color)}</div>` : '';
}

// ── AI 채팅 추천 (Gemini 와 대화)
const CHAT_START_CHIPS = ['웃긴 영화 추천해줘', '울고 싶어', '긴장감 넘치는 거', '잔잔한 힐링 영화', '정주행할 시리즈'];
const chatMsgs = [];     // 서버로 보내는 대화 기록 ({role, content})
let chatBusy = false;

function chatScroll() {
    const log = $('sw-chat-log');
    if (log) log.scrollTop = log.scrollHeight;   // 페이지가 아니라 대화창만 내림
}

function pickHtml(p) {
    return `<article class="sw-chat-pick">
        ${posterHtml(p, 'is-small')}
        <div>
            ${metaHtml(p)}
            <h5>${esc(p.title)}</h5>
            <p>${esc(p.reason)}</p>
            ${ottHtml(p, true)}
            ${detailLink(p)}
        </div>
    </article>`;
}

function addBubble(role, text, extra = '', cls = '') {
    const log = $('sw-chat-log');
    if (!log) return null;
    const el = document.createElement('div');
    el.className = `sw-bubble is-${role} ${cls}`.trim();
    el.innerHTML = `<p>${esc(text)}</p>${extra}`;
    log.appendChild(el);
    chatScroll();
    return el;
}

function renderChatChips(list) {
    const box = $('sw-chat-chips');
    if (!box) return;
    box.innerHTML = list.map(c => `<button type="button" class="chip sw-chat-chip" data-text="${esc(c)}">${esc(c)}</button>`).join('');
}

function setChatBusy(on) {
    chatBusy = on;
    const input = $('sw-chat-input');
    const send = $('sw-chat-send');
    if (!input || !send) return;
    input.disabled = on;
    send.disabled = on;
    send.textContent = on ? '생각 중...' : '보내기';
    if (!on) input.focus({ preventScroll: true });
}

async function sendChat(raw) {
    const text = String(raw || '').trim();
    if (!text || chatBusy) return;
    $('sw-chat-input').value = '';
    renderChatChips([]);
    addBubble('user', text);
    chatMsgs.push({ role: 'user', content: text });
    setChatBusy(true);
    const typing = addBubble('ai', '', '', 'is-typing');
    if (typing) typing.innerHTML = '<span class="sw-dots" aria-label="AI가 답을 쓰는 중"><i></i><i></i><i></i></span>';

    try {
        const res = await fetch('/api/seungwoo/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ messages: chatMsgs }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || '답을 받지 못했어요.');
        if (!$('sw-chat-log')) return;           // 그사이 다른 페이지로 갔으면 중단
        typing?.remove();

        const picks = Array.isArray(data.picks) ? data.picks : [];
        const extra = (picks.length ? `<div class="sw-chat-picks">${picks.map(pickHtml).join('')}</div>` : '')
            + (data.notice ? `<p class="sw-notice">${esc(data.notice)} 지금은 기본 추천으로 답하고 있어요.</p>` : '');
        addBubble('ai', data.reply, extra);
        // 다음 대화에서 같은 작품을 또 추천하지 않도록 제목도 기록에 남김
        chatMsgs.push({ role: 'assistant', content: `${data.reply}${picks.map(p => ` 「${p.title}」`).join('')}` });
        renderChatChips(data.chips?.length ? data.chips : ['다른 거 추천해줘', '더 가벼운 거']);
    } catch (e) {
        chatMsgs.pop();                          // 실패한 질문은 기록에서 빼서 다시 보낼 수 있게
        typing?.remove();
        addBubble('ai', `답을 받지 못했어요. ${e.message || ''} 서버가 켜져 있는지 확인하고 다시 보내 주세요.`);
        renderChatChips(CHAT_START_CHIPS);
    } finally {
        if ($('sw-chat-log')) setChatBusy(false);
    }
}

function initChat() {
    addBubble('ai', '안녕하세요! 오늘 어떤 영화나 시리즈가 보고 싶으세요? 기분, 같이 보는 사람, 싫은 장르 등을 편하게 말해 주세요.');
    renderChatChips(CHAT_START_CHIPS);
    $('sw-chat-form').addEventListener('submit', e => {
        e.preventDefault();
        sendChat($('sw-chat-input').value);
    });
    $('sw-chat-chips').addEventListener('click', e => {
        const chip = e.target.closest('.sw-chat-chip');
        if (chip) sendChat(chip.dataset.text);
    });
}

// ── 상황별 큐레이션
function periodOf(hour) {
    if (hour < 6) return '새벽';
    if (hour < 12) return '아침';
    if (hour < 18) return '오후';
    if (hour < 22) return '저녁';
    return '밤';
}

function renderContext() {
    const box = $('sw-context');
    const period = periodOf(new Date().getHours());
    let body;
    if (state.weather) {
        const temp = state.auto && state.tempC !== null ? ` ${state.tempC}°C` : '';
        body = `<span class="sw-context-text">${WEATHER_ICON[state.weather]} ${esc(state.weather)}${temp} · ${esc(state.day)}요일 ${period}
            <small>${state.auto ? '자동 감지 (서울 기준)' : '직접 선택'}</small></span>`;
    } else if (state.weatherFailed) {
        body = '<span class="sw-context-text">날씨를 불러오지 못했어요. 직접 골라 주세요.</span>';
    } else {
        body = `<span class="sw-context-text">날씨를 확인하는 중이에요... · ${esc(state.day)}요일 ${period}</span>`;
    }
    box.innerHTML = `${body}
        <button type="button" class="sw-edit" data-act="toggle-manual" aria-expanded="${state.manual}">${state.manual ? '접기' : '바꾸기'}</button>`;
    $('sw-manual').hidden = !state.manual;
}

function renderPicker() {
    renderContext();
    document.querySelectorAll('.sw-chips').forEach(box => {
        const key = box.dataset.key;
        box.innerHTML = OPTIONS[key].map(o => `
            <button type="button" class="chip sw-chip" data-key="${key}" data-value="${esc(o.value)}"
                    aria-pressed="${state[key] === o.value}">${o.color ? `<i class="dot" style="--ott:${o.color}"></i>` : ''}${esc(o.label)}</button>`).join('');
    });
    document.querySelector('.sw-moods').innerHTML = OPTIONS.mood.map(o => `
        <button type="button" class="sw-mood" data-key="mood" data-value="${esc(o.value)}" aria-pressed="${state.mood === o.value}">
            <span class="sw-mood-emoji" aria-hidden="true">${o.emoji}</span>
            <span class="sw-mood-text">${esc(o.text)}</span>
        </button>`).join('');
    const go = $('sw-go');
    go.disabled = busy;
    go.textContent = busy ? 'AI가 분석하는 중...' : '이 기분으로 추천받기';
}

function setHint(text) {
    if ($('sw-hint')) $('sw-hint').textContent = text;
}

async function detectWeather() {
    try {
        const res = await fetch('/api/weather');
        if (!res.ok) throw new Error('weather failed');
        const data = await res.json();
        if (!WEATHER_ICON[data.weather]) throw new Error('bad weather');
        if (!$('sw-picker')) return;
        if (state.auto) {                  // 그사이 사용자가 직접 골랐다면 덮어쓰지 않음
            state.weather = data.weather;
            state.tempC = data.tempC;
        }
    } catch (e) {
        if (!$('sw-picker')) return;
        if (state.auto) { state.weatherFailed = true; state.manual = true; }
    }
    renderPicker();
}

async function curate(again = false) {
    if (busy) return;
    if (!state.mood) {
        setHint('기분을 하나 골라 주세요.');
        document.querySelector('.sw-mood')?.focus();
        return;
    }
    if (!state.weather) {
        setHint('날씨를 골라 주세요.');
        state.manual = true;
        renderPicker();
        return;
    }
    setHint('');
    if (!again) shown = [];
    busy = true;
    renderPicker();
    $('sw-result').innerHTML = '<div class="sw-loading">날씨, 요일, 기분을 분석하고 있어요...</div>';

    try {
        const res = await fetch('/api/seungwoo/curate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                weather: state.weather, day: state.day, mood: state.mood, ott: state.ott,
                hour: new Date().getHours(), avoid: shown,
                catalog: catalog.map(c => c.title),
            }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message);

        const all = [data.main, ...data.alternatives];
        shown.push(...all.map(m => m.title));
        if (!$('sw-result')) return;
        renderResult(data);
        // 화면이 한 줄로 쌓이는 폭(모바일)에서는 결과로 내려가서 보여줌
        if (window.matchMedia('(max-width: 900px)').matches) {
            const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            $('sw-result').scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
        }
    } catch (e) {
        if ($('sw-result')) $('sw-result').innerHTML = `<div class="sw-loading">추천을 받지 못했어요. ${esc(e.message || '')}</div>`;
    } finally {
        busy = false;
        if ($('sw-go')) renderPicker();
    }
}

function renderResult(data) {
    const m = data.main;
    $('sw-result').innerHTML = `
        <p class="sw-analysis"><span>AI 분석</span>${esc(data.analysis)}</p>
        ${data.notice ? `<p class="sw-notice">${esc(data.notice)} 지금은 기본 추천을 보여드려요.</p>` : ''}
        ${data.ottNotice ? `<p class="sw-notice">${esc(data.ottNotice)}</p>` : ''}

        <article class="sw-main">
            ${posterHtml(m)}
            <div class="sw-main-body">
                <p class="sw-badge">지금 상황에 찰떡인 ${m.type === 'tv' ? '시리즈' : '영화'}</p>
                <h3 class="sw-title">${esc(m.title)}${m.originalTitle && m.originalTitle !== m.title ? `<small>${esc(m.originalTitle)}</small>` : ''}</h3>
                ${metaHtml(m)}
                <p class="sw-hook">${esc(m.hook)}</p>
                <ol class="sw-reasons">${m.reasons.map(r => `<li>${esc(r)}</li>`).join('')}</ol>
                ${ottHtml(m)}
                ${detailLink(m)}
            </div>
        </article>

        ${data.alternatives.length ? `
        <h4 class="sw-alt-title">이게 별로라면, 이것도 있어요</h4>
        <div class="sw-alts">
            ${data.alternatives.map(a => `
                <article class="sw-alt">
                    ${posterHtml(a, 'is-small')}
                    <div>
                        <p class="sw-alt-type">${typeHtml(a)}</p>
                        <h5>${esc(a.title)} <span>${esc([a.year, a.type === 'tv' && a.seasons ? `시즌 ${a.seasons}개` : ''].filter(Boolean).join(' · '))}</span></h5>
                        <p>${esc(a.reason)}</p>
                        ${ottHtml(a, true)}
                        ${detailLink(a)}
                    </div>
                </article>`).join('')}
        </div>` : ''}

        <button type="button" class="btn btn-secondary sw-again" id="sw-again">다른 작품으로 다시 추천받기</button>`;
}

// ── 클릭 연결 (페이지에 올 때마다 새로 그려지니까 각 요소에 직접 연결)
$('sw-picker').addEventListener('click', e => {
    if (e.target.closest('[data-act="toggle-manual"]')) {
        state.manual = !state.manual;
        renderContext();
        return;
    }
    const chip = e.target.closest('button[data-key]');
    if (chip && !busy) {
        const key = chip.dataset.key;
        state[key] = chip.dataset.value;
        if (key === 'weather') { state.auto = false; state.weatherFailed = false; }
        if (key === 'mood') setHint('');
        const keepFocus = chip.dataset.value;
        renderPicker();
        document.querySelector(`[data-key="${key}"][data-value="${CSS.escape(keepFocus)}"]`)?.focus();
    }
    if (e.target.closest('#sw-go')) curate(false);
});
$('sw-result').addEventListener('click', e => {
    if (e.target.closest('#sw-again')) curate(true);
});

// ── 시작
renderPicker();
detectWeather();
initChat();

(async () => {
    try {    // TMDB 키가 있으면 실시간 작품 목록으로 OTT 배지 표시
        const res = await fetch('/api/jongwon/contents');
        if (res.ok) {
            const data = await res.json();
            if (Array.isArray(data.items) && data.items.length) catalog = data.items;
        }
    } catch (e) { /* 샘플 그대로 */ }
    try {
        const s = await (await fetch('/api/seungwoo/status')).json();
        if ($('sw-foot')) $('sw-foot').textContent = s.ai
            ? `Google Gemini(${s.model})가 추천하고 있어요. AI 추천은 가끔 틀릴 수 있어요. 볼 수 있는 OTT 정보는 JustWatch 제공(TMDB), 날씨는 Open-Meteo 제공이에요.`
            : 'GEMINI_API_KEY가 없어서 기본(규칙 기반) 추천으로 동작하고 있어요. 볼 수 있는 OTT 정보는 JustWatch 제공(TMDB), 날씨는 Open-Meteo 제공이에요.';
    } catch (e) { /* 무시 */ }
})();
