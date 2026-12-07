# OTT피아 — 영화·OTT 추천 웹사이트

연암공과대학교 1학년 JavaScript 조별 과제입니다.
뭘 볼지 고르다 지친 사람을 위해 **넷플릭스·티빙 순위, 해시태그 검색, AI 추천, 작품 정보, 스포일러**를 한 사이트에서 보여줍니다.

## 실행 방법

```bash
npm install        # 처음 한 번 (라이브러리 설치)
cp .env.example .env   # 키 값 채우기 (TMDB 키는 필수, Gemini 키는 선택)
npm start          # http://localhost:3000
npm test           # 서버 로직 테스트
npm run tving:backup   # 티빙 예비 순위 갱신 (한국에서 실행 후 커밋)
```

## 전체 흐름

```
브라우저 (public/)                         서버 (server.js + server/)                 외부 서비스
─────────────────                          ──────────────────────────                ───────────
index.html + js/router.js                  /api/top10      → api_top10.js           Netflix Tudum, TVING
  #home    → components/home_hero          /api/seungwoo/* → api_seungwoo.js        Google Gemini, 위키백과
           → components/platform_top10_…   /api/jongwon/*  → api_jongwon.js         TMDB
  #search  → components/search_jongwon     /api/tmdb/*     → tmdb-api.js            TMDB
  #ai      → components/ai_seungwoo
  #spoiler → components/spoiler_seungwoo   /api/weather    → api_weather.js         Open-Meteo
community.html (작품 정보: 검색 / 영화 상세 / 시리즈 상세)
```

- 화면은 `fetch('/api/...')`로만 데이터를 받습니다. **API 키는 서버의 `.env`에만** 있고 브라우저 코드에는 없습니다.
- 모든 화면은 React 같은 프레임워크 없이 **HTML·CSS·JavaScript(ES 모듈)만**으로 만들었습니다.
- `index.html`은 한 페이지 앱입니다. `router.js`가 주소의 `#home`, `#search` 등을 보고 `views/*.html` 껍데기를 넣은 뒤, `core.js`의 `loadComponent()`가 해당 컴포넌트(html·css·js)를 불러옵니다.

## 폴더 구조

```
server.js                서버 시작 파일 (기능별 API 를 순서대로 연결)
server/
  env.js                 .env 읽기 (한 곳에서만)
  tmdb-api.js            작품 검색·상세·비슷한 작품·배우 출연작 (+ 이름 표기 보정)
  api_jongwon.js         태그 검색 (TMDB 조건 검색)
  api_top10.js           넷플릭스·티빙 순위 수집 + 캐시
  api_seungwoo.js        AI 추천(큐레이션·채팅·오늘의 픽), 스포일러 탭
  api_weather.js         AI 추천용 서울 날씨
public/
  index.html             메인 한 페이지 앱
  community.html         작품 정보 페이지 (영화·시리즈 상세)
  views/                 화면별 껍데기 (컴포넌트가 들어갈 자리)
  components/<이름>/      화면 기능 하나 = index.html + style.css + script.js
  js/
    router.js core.js    화면 전환, 컴포넌트 불러오기
    site-nav.js          모든 페이지 공통 헤더·전역 검색·모바일 하단 메뉴
    utils.js             공통 함수 (esc: HTML 이스케이프, detailUrl: 작품 정보 주소)
    rowscroll.js         가로 포스터 줄의 ‹ › 버튼
    person-credits.js    배우 이름 검색 결과 (태그 검색·작품 정보 공용)
    community-search.js  작품 정보 첫 화면 (검색 + 추천 5편)
    movie-detail.js      영화 상세 (별점·한줄평·보고 싶은 작품·함께 살펴볼 작품)
    tv-detail.js         시리즈 상세
  css/main.css           디자인 토큰(색·간격) + 공통 부품
  css/community.css      작품 정보 페이지 전용
test/                    node --test 로 도는 서버 테스트
DESIGN.md                디자인 규칙 (색·글자·부품). 화면을 만들 때 기준
docs/                    점검 문서, 외부 라이선스 고지
```

## 화면별 담당과 파일

| 화면 | 화면 코드 | 서버 코드 | 담당 |
|---|---|---|---|
| 홈 (오늘의 AI 픽, 순위) | `components/home_hero`, `components/platform_top10_memberB` | `api_top10.js`, `api_seungwoo.js` | 민성 |
| 태그 검색 + 제목·배우 검색 | `components/search_jongwon`, `js/person-credits.js` | `api_jongwon.js`, `tmdb-api.js` | 종원 |
| AI 추천 | `components/ai_seungwoo` | `api_seungwoo.js`, `api_weather.js` | 승우 |
| 스포일러 | `components/spoiler_seungwoo` | `api_seungwoo.js` | 승우 |
| 작품 정보 | `community.html`, `js/community-search.js`, `js/movie-detail.js`, `js/tv-detail.js` | `tmdb-api.js` | 규빈 |
| 공통 (헤더, 디자인) | `js/site-nav.js`, `js/utils.js`, `css/main.css`, `DESIGN.md` | `server.js`, `server/env.js` | 민성 |

## 코드 규칙

- 컴포넌트끼리 CSS 가 섞이지 않게 클래스 이름 앞에 접두사를 붙입니다: `sj-`(태그 검색), `sw-`(AI), `sp-`(스포일러), `top10-`, `hh-`(홈 히어로), `oc-`(작품 정보).
- 외부에서 받은 글자를 HTML 에 넣을 때는 항상 `esc()`를 거칩니다 (`js/utils.js`).
- 색·크기는 `css/main.css` 의 `:root` 변수(`var(--primary)` 등)를 씁니다. 자세한 규칙은 `DESIGN.md`.

## 데이터 출처

TMDB, Netflix Tudum Top 10, TVING, 위키백과, Google Gemini, Open-Meteo, JustWatch(TMDB 경유).
This product uses the TMDB API but is not endorsed or certified by TMDB.
