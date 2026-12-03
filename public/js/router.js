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

window.addEventListener('hashchange', loadView);
window.addEventListener('DOMContentLoaded', loadView);