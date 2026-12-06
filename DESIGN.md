---
version: alpha
name: OTT피아
description: 영화·OTT 시리즈를 대신 골라주는 추천 웹사이트. 다크 배경 위에서 포스터가 주인공이고, 앰버(극장 간판 같은 금색) 한 가지 색으로 "지금 눌러야 할 것"만 알려준다.
colors:
  bg: "#0b0d12"
  surface-1: "#12151c"
  surface-2: "#1a1f2a"
  line: "#262c39"
  text: "#f3f5f9"
  text-muted: "#9aa3b5"
  primary: "#ffb21e"
  on-primary: "#201400"
  primary-text: "#ffc857"
  primary-soft: "#2a2110"
  spoiler: "#ff6b73"
  focus: "#89b7ff"
  ott:
    netflix: "#e50914"
    tving: "#ff153c"
    disney: "#113ccf"
    wavve: "#1351f9"
    watcha: "#ff0558"
typography:
  display:
    fontFamily: Pretendard
    fontSize: 42px
    fontWeight: 900
    lineHeight: 1.2
    letterSpacing: -0.02em
  h1:
    fontFamily: Pretendard
    fontSize: 28px
    fontWeight: 800
    lineHeight: 1.25
  h2:
    fontFamily: Pretendard
    fontSize: 20px
    fontWeight: 800
    lineHeight: 1.3
  body:
    fontFamily: Pretendard
    fontSize: 15px
    fontWeight: 400
    lineHeight: 1.7
  label:
    fontFamily: Pretendard
    fontSize: 14px
    fontWeight: 700
    lineHeight: 1.4
  caption:
    fontFamily: Pretendard
    fontSize: 13px
    fontWeight: 500
    lineHeight: 1.5
rounded:
  sm: 6px
  md: 10px
  lg: 16px
  pill: 999px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 40px
  container: 1200px
  gutter: 40px
  gutter-mobile: 16px
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    height: 44px
    padding: 0 20px
  button-secondary:
    backgroundColor: "{colors.surface-2}"
    textColor: "{colors.text}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    height: 44px
    padding: 0 20px
  chip:
    backgroundColor: "{colors.surface-2}"
    textColor: "{colors.text}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    height: 36px
    padding: 0 15px
  chip-selected:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
  poster-card:
    backgroundColor: "{colors.surface-1}"
    textColor: "{colors.text}"
    rounded: "{rounded.md}"
  header:
    backgroundColor: "{colors.bg}"
    textColor: "{colors.text-muted}"
    height: 64px
  input-search:
    backgroundColor: "{colors.surface-2}"
    textColor: "{colors.text}"
    rounded: "{rounded.pill}"
    height: 40px
  link:
    textColor: "{colors.primary-text}"
    typography: "{typography.label}"
  divider:
    backgroundColor: "{colors.line}"
    height: 1px
  callout:
    backgroundColor: "{colors.primary-soft}"
    textColor: "{colors.text}"
    rounded: "{rounded.md}"
    padding: 16px
  spoiler-warning:
    textColor: "{colors.spoiler}"
    typography: "{typography.caption}"
  ott-badge:
    backgroundColor: "{colors.surface-2}"
    textColor: "{colors.text}"
    typography: "{typography.caption}"
    rounded: "{rounded.sm}"
    padding: 2px 8px
  focus-ring:
    backgroundColor: "{colors.focus}"
    height: 2px
  ott-dot-netflix:
    backgroundColor: "{colors.ott.netflix}"
    rounded: "{rounded.pill}"
    size: 8px
  ott-dot-tving:
    backgroundColor: "{colors.ott.tving}"
    rounded: "{rounded.pill}"
    size: 8px
  ott-dot-disney:
    backgroundColor: "{colors.ott.disney}"
    rounded: "{rounded.pill}"
    size: 8px
  ott-dot-wavve:
    backgroundColor: "{colors.ott.wavve}"
    rounded: "{rounded.pill}"
    size: 8px
  ott-dot-watcha:
    backgroundColor: "{colors.ott.watcha}"
    rounded: "{rounded.pill}"
    size: 8px
---

## Overview

OTT피아는 "뭘 볼지 고르다 지친 사람"을 위한 사이트다. 화면의 주인공은 **포스터**이고, UI는 포스터를 방해하지 않는 어두운 무대(극장 객석)처럼 뒤로 물러난다. 분위기는 차분하고 고급스러운 극장, 말투는 친근한 존댓말(“골라드려요”)이다.

- 색은 **앰버 한 가지**만 강조에 쓴다. 눌러야 할 것(주 버튼, 선택된 칩, 현재 위치)에만 쓰면 사용자가 어디를 봐야 할지 헷갈리지 않는다.
- OTT 서비스(넷플릭스·티빙 등)의 브랜드 색은 **작은 색 점**에만 쓴다(어두운 알약 배지 안의 점). 색 배경 위에 글자를 얹으면 티빙·왓챠 색은 대비가 3.5:1이라 AA를 못 넘는다. 제목, 탭, 테두리에 퍼뜨리지 않는다.
- 참고한 디자인: Spotify(다크 + 커버아트 중심), PlayStation(다크 채널 행과 hover 확대). 로고·상표는 가져오지 않고 구조와 원칙만 참고한다.

## Colors

- **bg `#0b0d12`**: 페이지 배경. 순수 검정보다 살짝 푸른 검정이라 포스터의 검은 영역과 구분된다.
- **surface-1 / surface-2**: 카드·패널(`surface-1`), 칩·입력창(`surface-2`). 한 화면에서 3단계(bg → surface-1 → surface-2) 이상 쌓지 않는다.
- **line `#262c39`**: 모든 1px 경계선.
- **text `#f3f5f9`**: 본문. 배경 대비 17.8:1.
- **text-muted `#9aa3b5`**: 연도·장르 같은 보조 정보. 배경 대비 7.7:1이라 작은 글자에도 쓸 수 있다. 이보다 어두운 회색(`#666` 등)은 쓰지 않는다.
- **primary `#ffb21e`**: 주 버튼·선택된 칩의 **배경**. 이 위의 글자는 반드시 `on-primary`(어두운 갈색, 대비 10:1)를 쓴다. 흰 글자 금지.
- **primary-text `#ffc857`**: 어두운 배경 위의 링크·활성 탭·강조 글자(대비 12.6:1). 배경으로는 쓰지 않는다.
- **spoiler `#ff6b73`**: 스포일러 경고 전용. 다른 곳에서는 빨강을 쓰지 않는다(OTT 배지의 빨강과 구분하기 위해).
- **focus `#89b7ff`**: 키보드 포커스 링 전용(2px, offset 2~3px). 모든 버튼·링크·입력에 보여야 한다.
- AI 추천은 별도 색 없이 primary를 쓴다. 평점 별(★)도 primary-text를 쓰되, 평점 숫자는 `text`로 둬서 별만 노란색으로 보이게 한다.

## Typography

폰트는 **Pretendard** 하나만 쓴다(한글·영문 모두). 굵기 대비로 위계를 만든다.

- `display` 42/900: 홈 히어로 제목 한 곳에만.
- `h1` 28/800: 페이지 제목. 페이지마다 1개.
- `h2` 20/800: 섹션 제목(“넷플릭스 한국 TOP 10”).
- `body` 15/400, 줄 간격 1.7: 줄거리·추천 이유처럼 읽는 글.
- `label` 14/700: 버튼·칩·탭.
- `caption` 13/500: 연도·장르·출처. **최소 글자 크기는 12.5px.** 그보다 작게 쓰지 않는다.
- 한글 제목에는 `word-break: keep-all`을 쓴다. 이모지를 아이콘 대신 쓰지 않고(장식 목적 제외) 인라인 SVG 아이콘을 쓴다.

## Layout

- 모든 페이지는 **같은 컨테이너**(최대 1200px, 좌우 gutter 40px, 모바일 16px)를 쓴다. 페이지마다 폭이나 왼쪽 시작선이 달라지면 안 된다.
- 간격은 4·8·16·24·40px 단위만 쓴다. 섹션 사이는 40px.
- 헤더는 모든 페이지 공통(높이 64px, sticky). 구성: 로고 · 텍스트 탭 · 전역 검색.
- 760px 이하(모바일)에서는 상단 탭을 숨기고 **하단 탭바**(높이 64px)로 이동한다. 상단에는 로고와 검색만 남긴다.
- 가로 스크롤 행(순위·검색 결과)은 오른쪽 끝에 페이드를 주고, 데스크톱에는 ‹ › 버튼을 둔다. `scroll-snap`으로 카드 단위로 멈춘다.
- 검색창은 헤더에 **하나만** 둔다. 페이지 안에 같은 목적의 검색창을 또 만들지 않는다(스포일러·작품 정보처럼 그 페이지 전용 동작이 있는 경우는 예외).

## Elevation & Depth

그림자보다 **표면 단계와 경계선**으로 깊이를 표현한다. 그림자는 hover 중인 카드, 팝오버, 히어로의 포스터 3곳에만 쓴다(`0 14px 30px rgba(0,0,0,.6)`). 히어로 배경은 포스터를 흐리게(blur 30px, 밝기 50%) 깔고 아래쪽을 `bg`로 녹인다.

## Shapes

- 포스터 카드: 2:3 비율, 반경 10px(`md`).
- 패널·히어로: 반경 16px(`lg`).
- 칩·검색창·세그먼트 버튼: 알약형(`pill`).
- 버튼: 반경 10px. 배지(OTT, 순위): 반경 6px(`sm`).

## Motion & Micro-interaction

- 속도: 빠른 반응(hover·칩) 150ms ease-out, 화면 전환·펼침 250ms ease-out.
- hover: 150ms, 카드는 위로 6px 이동 + 1.04배. 이동·확대만 쓰고 색을 깜빡이지 않는다.
- 화면 전환·펼침: 250ms ease-out.
- `prefers-reduced-motion: reduce`에서는 이동·확대를 끈다.
- 로딩은 글자 대신 같은 크기의 회색 자리 표시(스켈레톤)를 쓴다.

## Voice & Content Strategy

- 존댓말, 짧게, 결정을 대신해 주는 말투: “오늘은 이거 어때요?”, “이 기분으로 추천받기”.
- 스포일러는 항상 먼저 경고하고 **흐림 처리 후 사용자가 눌러서 연다**.
- 예시·가짜 데이터를 실제 데이터처럼 보이지 않게 한다. 데이터가 없으면 비워 두거나 “정보 없음”이라고 쓴다(평점이 없는데 ★을 그리지 않는다).
- 출처 표기(TMDB, JustWatch, 위키백과)는 caption 크기로 페이지 하단에 둔다. TMDB 문구: “This product uses the TMDB API but is not endorsed or certified by TMDB.”

## Components

- **버튼** — `button-primary`(브랜드 배경, 한 화면에 1개 원칙), `button-secondary`(보조). 비활성은 `surface-2` 배경 + `text-muted` 글자.
- **칩** — `chip` / `chip-selected`. 선택 상태는 브랜드 배경 + `on-primary` 글자. `aria-pressed`로 상태를 전달한다.
- **포스터 카드** — 2:3 포스터 위에 **순위 배지(좌상단, 작은 알약)** 와 **OTT 배지(우상단: 어두운 알약 + 서비스 색 점 + 이름)** 를 올린다. 순위 숫자를 크게 키워 포스터 제목을 가리지 않는다. 아래에 제목(1줄 말줄임)과 `caption` 크기의 연도·종류. hover 시 위로 이동하고 “작품 정보 보기”가 나타난다. 카드 전체가 작품 정보 링크다.
- **헤더** — 로고 + 텍스트 탭(현재 위치는 `primary-text` 글자 + 하단 2px 밑줄) + 알약형 검색창. 박스 버튼 모양의 메뉴는 쓰지 않는다.
- **하단 탭바(모바일)** — 홈 · 태그 검색 · 작품 정보 · 스포일러 · AI 추천. 현재 탭은 `primary-text`.
- **OTT 필터 칩** — 전체 + 서비스별(색 점 + 이름). 선택하면 홈의 순위 행을 해당 서비스만 보여 준다.
- **스포일러 블록** — 내용은 blur 처리, “눌러서 보기” 버튼으로 열기. 경고 색은 `spoiler`.

## Do's and Don'ts

- ✅ 주 버튼·선택 칩·현재 탭에만 primary를 쓴다. ✅ primary 배경 위에는 `on-primary` 글자.
- ✅ 모든 페이지에서 같은 컨테이너·같은 헤더를 쓴다. ✅ 포스터가 보이도록 카드 위 글자는 최소한으로.
- ✅ 글자 대비는 AA(4.5:1) 이상, 터치 대상은 최소 40×40px.
- ❌ 빨강·파랑 같은 OTT 색을 탭·제목·테두리에 쓰지 않는다(배지·점만).
- ❌ primary 배경 위에 흰 글자, `#666`·`#555` 같은 어두운 보조 글자.
- ❌ 페이지마다 다른 강조색(파랑·빨강·금색 혼용)을 만들지 않는다.
- ❌ 이모지를 아이콘 대신 쓰지 않는다. ❌ 없는 데이터(평점 등)를 가짜로 표시하지 않는다.
- ❌ 보라 그라데이션, 기본 시스템 폰트 같은 “흔한 AI 룩”.
