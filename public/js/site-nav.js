// 모든 페이지가 같은 헤더(로고 · 메뉴 · 전역 검색)와 모바일 하단 탭바를 쓰도록 한곳에서 그려줍니다.
// 메뉴를 바꾸고 싶으면 아래 MENU 만 고치면 index / community 페이지가 함께 바뀝니다.
(function () {
    var onApp = location.pathname === '/' || location.pathname === '/index.html';

    // view: index.html 안에서 보여줄 화면 이름(#home 등). path: 별도 HTML 페이지
    var ICONS = {
        home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>',
        search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
        film: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4"/>',
        alert: '<path d="M12 3 2 20h20L12 3z"/><path d="M12 10v4M12 17.5v.5"/>',
        spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3z"/><path d="M19 16l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7.7-2z"/>'
    };
    var MENU = [
        { label: '홈', tab: '홈', view: 'home', icon: 'home' },
        { label: '태그 검색', tab: '태그 검색', view: 'search', icon: 'search' },
        { label: '작품 정보', tab: '작품 정보', path: '/community.html', icon: 'film' },
        { label: '스포일러', tab: '스포일러', view: 'spoiler', icon: 'alert' },
        { label: 'AI 추천', tab: 'AI 추천', view: 'ai', icon: 'spark' }
    ];

    function hrefOf(item) {
        if (item.path) return item.path;
        return (onApp ? '#' : '/#') + item.view;
    }
    function icon(name) {
        return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONS[name] + '</svg>';
    }

    var nav = document.createElement('nav');
    nav.className = 'navbar';
    nav.setAttribute('aria-label', '사이트 메뉴');
    nav.innerHTML =
        '<div class="navbar-inner">' +
            '<a href="' + (onApp ? '#home' : '/#home') + '" class="logo" aria-label="OTT피아 홈">' +
                '<svg viewBox="0 0 28 28" aria-hidden="true"><rect width="28" height="28" rx="8" fill="#ffb21e"/><path d="M11 8.5v11l9-5.5-9-5.5z" fill="#201400"/></svg>' +
                '<span>OTT<b>피아</b></span>' +
            '</a>' +
            '<ul class="nav-links">' +
                MENU.map(function (m) { return '<li><a href="' + hrefOf(m) + '" data-nav="' + (m.view || 'info') + '">' + m.label + '</a></li>'; }).join('') +
            '</ul>' +
            '<form class="nav-search" id="nav-search" role="search">' +
                '<label class="sr-only" for="nav-search-input">영화·시리즈·배우 검색</label>' +
                icon('search') +
                '<input id="nav-search-input" type="search" maxlength="100" autocomplete="off" placeholder="제목·배우 검색">' +
                '<kbd aria-hidden="true">/</kbd>' +
            '</form>' +
        '</div>';
    document.body.insertBefore(nav, document.body.firstChild);

    var tabbar = document.createElement('nav');
    tabbar.className = 'tabbar';
    tabbar.setAttribute('aria-label', '하단 메뉴');
    tabbar.innerHTML = MENU.map(function (m) {
        return '<a href="' + hrefOf(m) + '" data-nav="' + (m.view || 'info') + '">' + icon(m.icon) + '<span>' + m.tab + '</span></a>';
    }).join('');
    document.addEventListener('DOMContentLoaded', function () { document.body.appendChild(tabbar); });

    // 지금 보고 있는 메뉴 표시
    function currentKey() {
        if (!onApp) return location.pathname.indexOf('/community') === 0 ? 'info' : '';
        return (location.hash || '#home').slice(1).split('?')[0] || 'home';
    }
    function markCurrent() {
        var key = currentKey();
        document.querySelectorAll('[data-nav]').forEach(function (a) {
            if (a.getAttribute('data-nav') === key) a.setAttribute('aria-current', 'page');
            else a.removeAttribute('aria-current');
        });
    }
    markCurrent();
    window.addEventListener('hashchange', markCurrent);

    // 전역 검색: 어느 페이지에서든 제목 검색 결과(태그 검색 화면)로 이동
    var form = document.getElementById('nav-search');
    var input = document.getElementById('nav-search-input');
    form.addEventListener('submit', function (event) {
        event.preventDefault();
        var query = input.value.trim();
        if (!query) { input.focus(); return; }
        var target = 'search?query=' + encodeURIComponent(query);
        if (onApp) location.hash = target;
        else location.assign('/#' + target);
        input.blur();
    });
    // "/" 또는 Ctrl+K 로 검색창으로 바로 이동
    document.addEventListener('keydown', function (event) {
        var typing = /^(INPUT|TEXTAREA|SELECT)$/.test((event.target.tagName || '')) || event.target.isContentEditable;
        if ((event.key === '/' && !typing && !event.ctrlKey && !event.metaKey) || ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k')) {
            event.preventDefault();
            input.focus();
            input.select();
        }
    });
})();
