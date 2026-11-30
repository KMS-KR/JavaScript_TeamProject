import { loadComponent } from './core.js';

async function loadView() {
    let hash = window.location.hash || '#home';
    const viewName = hash.slice(1).split('?')[0];
    const appRoot = document.getElementById('app-root');

    // 지금 보고 있는 메뉴를 강조
    document.querySelectorAll('.nav-links a').forEach(link => {
        if (link.getAttribute('href') === `#${viewName}`) link.setAttribute('aria-current', 'page');
        else link.removeAttribute('aria-current');
    });

    try {
        const response = await fetch(`/views/${viewName}.html`);
        if (!response.ok) throw new Error('View not found');
        appRoot.innerHTML = await response.text();

        if (viewName === 'home') {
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

// 홈 화면의 검색창 (홈 화면은 나중에 그려지므로 document 에서 받음)
document.addEventListener('submit', event => {
    if (event.target.id !== 'home-search-form') return;
    event.preventDefault();
    const query = document.getElementById('home-search-query').value.trim();
    if (!query) return;
    window.location.hash = `search?query=${encodeURIComponent(query)}`;
});

window.addEventListener('hashchange', loadView);
window.addEventListener('DOMContentLoaded', loadView);