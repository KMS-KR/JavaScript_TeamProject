// 화면 코드 여러 곳에서 같이 쓰는 작은 함수 모음
// (예전에는 파일마다 같은 함수를 복사해 두었던 것을 한 곳으로 모았습니다)

// 외부 데이터(TMDB·AI 응답)를 HTML 에 넣기 전에 < > & " ' 를 바꿔서 화면이 깨지거나 스크립트가 실행되지 않게
export function esc(value) {
    return String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// 작품 정보 페이지 주소. type 이 'tv' 면 시리즈, 나머지는 영화. id 가 올바르지 않으면 빈 문자열
export function detailUrl(type, id) {
    const n = Number(id);
    if (!Number.isSafeInteger(n) || n <= 0) return '';
    return `/community.html?${type === 'tv' ? 'tv' : 'movie'}=${n}`;
}
