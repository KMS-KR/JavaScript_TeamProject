import { loadComponent } from './core.js';
import { enhanceRowScroll } from './rowscroll.js';

// 화면마다 브라우저 탭 제목을 바꿔줌
const TITLES = {
    home: '홈',
    search: '태그 검색',
    spoiler: '스포일러',
    ai: 'AI 추천',
};

async function loadView() {
    let hash = window.location.hash || '#home';
    const viewName = hash.slice(1).split('?')[0];
    const appRoot = document.getElementById('app-root');

    // (현재 메뉴 강조는 site-nav.js 가 합니다)
    document.title = `${TITLES[viewName] ? `${TITLES[viewName]} · ` : ''}OTT피아`;

    try {
        const response = await fetch(`/views/${viewName}.html`);
        if (!response.ok) throw new Error('View not found');
        appRoot.innerHTML = await response.text();

        if (viewName === 'home') {
            loadComponent('zone-hero', 'home_hero');
            loadComponent('zone-memberB', 'platform_top10_memberB');
        }
        if (viewName === 'search') {
            loadComponent('zone-search', 'search_jongwon');
        }
        if (viewName === 'ai') {
            loadComponent('zone-ai', 'ai_seungwoo');
        }
        if (viewName === 'spoiler') {
            loadComponent('zone-spoiler', 'spoiler_seungwoo');
        }
    } catch (error) {
        appRoot.innerHTML = '<div style="padding: 100px 4%; text-align:center;"><h2>페이지 준비 중입니다.</h2></div>';
    }
}

document.addEventListener('submit', event => {
    const form = event.target;
    if (!(form instanceof HTMLFormElement)) return;

    const inputId = {
        'global-search-form': 'global-search-query',
        'home-search-form': 'home-search-query',
    }[form.id];
    if (!inputId) return;

    event.preventDefault();
    const query = document.getElementById(inputId).value.trim();
    if (!query) return;
    window.location.hash = `search?query=${encodeURIComponent(query)}`;
});

// 메뉴를 옮기면 화면 맨 위에서 시작 (검색어만 바뀌는 경우는 제외)
let lastView = null;
function onNavigate() {
    const view = (window.location.hash || '#home').slice(1).split('?')[0];
    if (lastView !== null && view !== lastView) window.scrollTo(0, 0);
    lastView = view;
    loadView();
}

// 순위·검색 결과 줄에 ‹ › 버튼과 끝 페이드를 자동으로 붙임
enhanceRowScroll(document.getElementById('app-root'));

window.addEventListener('hashchange', onNavigate);
window.addEventListener('DOMContentLoaded', onNavigate);
