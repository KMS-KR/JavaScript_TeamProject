// OTT피아 서버 시작 파일
// 기능별 API 는 server/ 폴더에 있고, 여기서는 순서대로 연결만 합니다.
const express = require('express');
const path = require('path');
const { loadLocalEnv } = require('./server/env');

loadLocalEnv(path.join(__dirname, '.env'));   // API 키 읽기 (.env, 한 번만)

const app = express();
const PORT = process.env.PORT || 3000;

// ── API (브라우저는 /api/... 로만 데이터를 요청합니다)
require('./server/tmdb-api').registerTmdbRoutes(app);          // 작품 정보·검색·배우 출연작   /api/tmdb/*
require('./server/spoiler-api').registerSpoilerRoutes(app);    // 작품 정보 페이지 스포일러   /api/spoilers/*
app.use(express.json());   // 아래 API 들의 POST 본문(JSON) 읽기. 스포일러 API 는 자체 크기 제한을 쓰므로 그 뒤에 둠
require('./server/api_jongwon')(app);                          // 종원: 태그 검색             /api/jongwon/*
const top10 = require('./server/api_top10').registerTop10Api(app); // 홈 넷플릭스·티빙 순위  /api/top10
require('./server/api_weather')(app);                          // AI 추천용 서울 날씨         /api/weather
require('./server/api_seungwoo')(app);                         // 승우: AI 추천·스포일러       /api/seungwoo/*

// ── 화면 파일 (public 폴더). 없는 주소는 index.html 로 보내 화면 라우터가 처리
app.use(express.static(path.join(__dirname, 'public')));
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
    console.log(`🚀 서버가 http://localhost:${PORT} 에서 실행 중입니다.`);
    top10.getAll();   // 첫 방문자가 덜 기다리도록 순위를 미리 받아둠
});
