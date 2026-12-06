# UI/UX 점검 & 개편 결과 (민성 브랜치)

점검 일자: 2026-12-04 · 개편 일자: 2026-12-05 · 대상: 홈 / 태그 검색 / 작품 정보 / 스포일러 / AI 추천

팀 결정 사항: 브랜드명 **OTT피아**, 강조색 **B 앰버(#ffb21e)**, “작품 정보” 메뉴 유지(검색 결과 포스터 → 작품 정보 이동, 빈 공간에 비슷한 작품 5편), DESIGN.md 먼저 작성 후 **P0+P1 전체 개편**.
디자인 기준은 프로젝트 루트의 [`DESIGN.md`](../../DESIGN.md)(Google DESIGN.md 형식, 공식 CLI lint 오류·경고 0)입니다.

## 1. 점검에서 찾은 문제

![요약](ux-summary.png)

| 우선 | 문제 | 처리 |
|---|---|---|
| P0 | `index.html`에 viewport 메타 없음 → 폰에서 980px PC 화면이 축소 | ✅ 메타 추가 + 모바일 하단 탭바 |
| P0 | 홈에 “추천”이 없음 (검색창 + 순위만) | ✅ 홈 상단 **오늘의 AI 픽** 히어로 |
| P0 | 검색창 4중복, 작품 정보는 빈 검색 화면 | ✅ 헤더 **전역 검색 1개**(`/` 또는 Ctrl K), 홈의 큰 검색창 제거 |
| P1 | 박스 버튼 메뉴 5개, 페이지마다 다른 헤더 | ✅ 텍스트 탭 + 밑줄, `site-nav.js`가 모든 페이지에 같은 헤더 렌더링 |
| P1 | 페이지마다 다른 콘텐츠 폭 | ✅ 공통 컨테이너(1200px, gutter 40/16px) |
| P1 | 파랑·빨강·금색 혼용, 브랜드명 혼용 | ✅ 토큰 1벌(앰버), 브랜드명 OTT피아로 통일 |
| P1 | 카드 정보 부족, 순위 숫자가 포스터를 가림 | ✅ 통합 카드(순위 배지 · OTT 배지 · hover 안내) |
| P1 | AI 추천 4단계 선택 | ✅ 기분 1탭 + 요일·날씨 자동 감지 |
| P1 | 스포일러·작품 정보 빈 화면 | ✅ 인기 작품 · 최근 검색 · 비슷한 작품 5편 |
| P2 | 가로 스크롤 단서 없음 | ✅ ‹ › 버튼 + 끝 페이드 + scroll-snap |
| P2 | 글자 대비·크기 | ✅ 홈·태그 검색·AI·스포일러의 어두운 회색 글자(`#666`·`#555`)를 `#9aa3b5`(7.7:1)로 교체. 작품 상세(`community.css`)의 10~11px 작은 글자는 범위 밖이라 그대로 |
| P2 | 로딩 텍스트, `<title>` 고정, favicon·description 없음 | ✅ 스켈레톤(홈), 화면별 title, favicon, description |

## 2. 브랜드 색 후보 (선택: B 앰버)

![색 후보](color-candidates.png)

## 3. 개편 결과

| | |
|---|---|
| ![홈](after/01-home-desktop.png) | ![홈 모바일](after/02-home-mobile.png) |
| ![태그 검색](after/03-tag-search.png) | ![AI 추천](after/04-ai-recommend.png) |
| ![AI 모바일](after/05-ai-mobile.png) | ![스포일러](after/06-spoiler.png) |
| ![작품 정보 첫 화면](after/07-work-info-entry.png) | ![시리즈 상세](after/08-tv-detail.png) |

### 바뀐 파일
- 공통: `public/css/main.css`(토큰·헤더·칩·배지), `public/js/site-nav.js`(헤더·탭바·전역 검색), `public/js/rowscroll.js`(가로 행 버튼), `public/js/router.js`, `public/index.html`, `public/community.html`, `public/css/community.css`
- 홈: `public/components/home_hero/`(새), `platform_top10_memberB/`(OTT 필터, 카드), `public/views/home.html`
- 태그 검색: `components/search_jongwon/`(카드·스타일)
- AI 추천: `components/ai_seungwoo/`(기분 카드, 자동 감지, 결과 배치)
- 스포일러: `components/spoiler_seungwoo/`(인기 작품, 최근 검색)
- 작품 정보: `public/js/community-search.js`(첫 화면 추천 5편), `public/js/tv-detail.js`(시리즈 상세 비슷한 시리즈)
- 서버: `server/api_weather.js`(새, `GET /api/weather`), `server/tmdb-api.js`(`GET /api/tmdb/tv/:id/related`), `server.js`(날씨 연결, `PORT` 환경변수)
- 테스트: `test/weather.test.js`, `test/tmdb-tv-related.test.js` (`npm test` 10개 통과)

### 동작 방식 메모
- **날씨 자동 감지**: 서버가 Open-Meteo(키 필요 없음)에서 **서울 기준** 현재 날씨를 받아 20분 캐시합니다. 사용자의 위치·IP는 외부로 나가지 않습니다. 틀리면 “바꾸기”로 직접 선택, 불러오기 실패 시 직접 선택 화면이 자동으로 열립니다.
- **작품 정보 첫 화면 추천 5편**: 최근 본 **영화**가 있으면 그 영화와 비슷한 작품(TMDB similar), 없으면 넷플릭스·티빙 순위의 인기 작품. 최근 본 작품은 이 브라우저(localStorage)에만 저장됩니다. 시리즈 상세에는 오른쪽 패널에 비슷한 시리즈 5편.
- **포스터 클릭 → 작품 정보**: 순위·태그 검색·통합 검색 결과 카드 모두 `/community.html?movie=ID | ?tv=ID`로 연결됩니다(원래도 연결돼 있었고 카드 전체가 링크로 유지됨).
- **카드에 평점을 넣지 않았습니다.** 순위·태그 검색 데이터에 평점이 없어서 가짜 값을 만들지 않았습니다.

### 알아둘 점
- (이후 변경) 영화 상세는 React 번들 대신 일반 JavaScript(`public/js/movie-detail.js`)로 다시 만들었습니다. 아래는 개편 당시 기록: 영화 상세 페이지 본체는 컴파일된 번들(`public/js/community.js`, 소스 없음)이라 **코드는 수정하지 않고** CSS 변수·색만 앰버로 바꿨습니다. 영화 상세에는 이미 “함께 살펴볼 작품”이 있습니다.
- 홈의 OTT 필터는 순위 데이터가 있는 **넷플릭스·티빙만** 있습니다.
- 사용 중인 서버(`npm start`)는 **재시작해야** `/api/weather`와 시리즈 비슷한 작품 API가 켜집니다. 화면 파일은 재시작 없이 바로 반영됩니다.
- 기분 카드의 이모지는 감정 표현이라 남겼습니다(DESIGN.md의 “이모지 아이콘 금지”는 메뉴·검색 같은 기능 아이콘 기준).

## 4. 디자인 MD 파일 추천

DESIGN.md는 Google Stitch가 제안한 형식으로, 색·타이포·간격 토큰(YAML)과 “왜 그렇게 쓰는지”(마크다운)를 한 파일에 담아 AI 코딩 에이전트에게 주는 문서입니다.

| 우선순위 | 자료 | 왜 맞는지 |
|---|---|---|
| ★ 1 | [Spotify DESIGN.md](https://getdesign.md/spotify/design-md) — 목록: [VoltAgent/awesome-design-md](https://github.com/VoltAgent/awesome-design-md) | “Vibrant green on dark, bold type, album-art-driven”. 다크 + 커버아트 중심이라 포스터 중심 OTT 사이트와 가장 비슷 |
| ★ 2 | [PlayStation](https://getdesign.md/playstation/design-md) | 다크 채널형 레이아웃과 hover 확대 인터랙션 |
| 3 | [Airbnb](https://getdesign.md/airbnb/design-md), [Pinterest](https://getdesign.md/pinterest/design-md) | 이미지 우선 카드 그리드 |
| 4 | [Runway](https://getdesign.md/runwayml/design-md), [ElevenLabs](https://getdesign.md/elevenlabs/design-md) | “cinematic dark hero” → 홈 히어로 참고 |
| 형식 | [google-labs-code/design.md](https://github.com/google-labs-code/design.md) | 공식 스펙. `npx @google/design.md lint DESIGN.md` (alpha) |
| 보조 | Anthropic `frontend-design` 스킬 (`anthropics/skills`) | “흔한 AI 룩을 피하라”는 지침 |

- 넷플릭스·디즈니+·티빙의 DESIGN.md는 없습니다. awesome-design-md의 파일은 실제 사이트의 공개 CSS 값을 추출한 것(MIT)이고 상표·로고 권한은 별개라, **참고해서 우리 값으로 새로 쓴 것**이 루트의 `DESIGN.md`입니다.
- 앞으로 팀원이 AI로 화면을 만들 때 “루트의 DESIGN.md를 따라 만들어줘”라고 하면 같은 톤이 유지됩니다.
