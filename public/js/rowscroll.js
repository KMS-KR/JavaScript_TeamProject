// 가로로 스크롤되는 포스터 줄에 ‹ › 버튼과 오른쪽 끝 페이드를 자동으로 붙여줍니다.
// 컴포넌트(순위·검색 결과)가 줄을 새로 그려도 MutationObserver 가 다시 붙여주므로
// 각 컴포넌트 코드는 건드릴 필요가 없습니다. 대상은 아래 SELECTOR 에 클래스만 추가하면 됩니다.
const SELECTOR = '.top10-scroll, .sj-scroll';

function makeButton(direction) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `rs-btn ${direction}`;
    button.setAttribute('aria-label', direction === 'prev' ? '이전 작품 보기' : '다음 작품 보기');
    button.textContent = direction === 'prev' ? '‹' : '›';
    return button;
}

function enhance(scroller) {
    if (scroller.dataset.rs) return;
    scroller.dataset.rs = '1';

    const wrap = document.createElement('div');
    wrap.className = 'rs-wrap';
    scroller.parentNode.insertBefore(wrap, scroller);
    wrap.appendChild(scroller);

    const prev = makeButton('prev');
    const next = makeButton('next');
    wrap.append(prev, next);

    const update = () => {
        const max = scroller.scrollWidth - scroller.clientWidth;
        const atEnd = max <= 8 || scroller.scrollLeft >= max - 8;
        prev.hidden = scroller.scrollLeft < 8;
        next.hidden = atEnd;
        wrap.classList.toggle('at-end', atEnd);
    };
    scroller.addEventListener('scroll', update, { passive: true });
    scroller.addEventListener('load', update, true);   // 포스터가 늦게 뜨며 폭이 바뀌는 경우
    new ResizeObserver(update).observe(scroller);
    prev.addEventListener('click', () => scroller.scrollBy({ left: -scroller.clientWidth * 0.85 }));
    next.addEventListener('click', () => scroller.scrollBy({ left: scroller.clientWidth * 0.85 }));
    update();
}

export function enhanceRowScroll(root) {
    if (!root) return;
    let queued = false;
    const scan = () => {
        queued = false;
        root.querySelectorAll(SELECTOR).forEach(enhance);
    };
    new MutationObserver(() => {
        if (queued) return;
        queued = true;
        requestAnimationFrame(scan);
    }).observe(root, { childList: true, subtree: true });
    scan();
}
