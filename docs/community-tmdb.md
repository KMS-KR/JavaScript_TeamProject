# 작품 정보 페이지 구조 (규빈)

`/community.html` 하나에서 주소에 따라 세 화면 중 하나를 그립니다. 모두 HTML·CSS·JavaScript(ES 모듈)만 사용합니다.

| 주소 | 파일 | 내용 |
|---|---|---|
| `/community.html` | `public/js/community-search.js` | 영화·시리즈·배우 검색, 최근 본 영화와 비슷한 작품 / 지금 인기 작품 5편 |
| `/community.html?movie=ID` | `public/js/movie-detail.js` | 영화 상세, 별점(별 반 개 = 1점)·한줄평, 보고 싶은 작품, 함께 살펴볼 작품, 스포일러 페이지로 이동 |
| `/community.html?tv=ID` | `public/js/tv-detail.js` | 시리즈 상세, 비슷한 시리즈 |

- 스타일: `public/css/community.css` (클래스 접두사 `oc-`)
- 한줄평·보고 싶은 작품은 브라우저 localStorage(`ottpia:reviews`, `ottpia:wishlist`)에만 저장됩니다.
- 스포일러(줄거리·결말)는 사이트의 스포일러 페이지(`/#spoiler`, 승우)를 함께 씁니다.

## 서버 API (`server/tmdb-api.js`)

| 경로 | 용도 |
|---|---|
| `GET /api/tmdb/search-all?query=` | 영화·시리즈 검색 + 인물(배우·감독) |
| `GET /api/tmdb/movies/:id` | 영화 상세 |
| `GET /api/tmdb/movies/:id/related?kind=similar|other` | 비슷한 작품 / 다른 인기 작품 |
| `GET /api/tmdb/tv/:id`, `/api/tmdb/tv/:id/related` | 시리즈 상세, 비슷한 시리즈 |
| `GET /api/tmdb/person/:id/credits` | 배우·감독 출연작 |

TMDB 키(`TMDB_READ_ACCESS_TOKEN` 또는 `TMDB_API_KEY`)는 서버의 `.env`에만 둡니다.
This product uses the TMDB API but is not endorsed or certified by TMDB.
