const express = require('express');
const path = require('path');
const { loadLocalEnv, registerTmdbRoutes } = require('./tmdb-api');
const { registerSpoilerRoutes } = require('./spoiler-api');
loadLocalEnv(path.join(__dirname, '.env'));
const app = express();
const PORT = process.env.PORT || 3000;

registerTmdbRoutes(app);
registerSpoilerRoutes(app);

app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());

// 종원: 검색 페이지용 TMDB API (키는 .env 에서 읽음)
require('./api_jongwon')(app);

// 홈 화면 TOP 10 (넷플릭스·티빙 순위)
const top10 = require('./api_top10').registerTop10Api(app);

// AI 추천용 서울 현재 날씨 (Open-Meteo, 키 필요 없음)
require('./api_weather')(app);

// 승우: AI 추천 탭 (Gemini API, 키는 .env 의 GEMINI_API_KEY)
require('./api_seungwoo')(app);

app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
    console.log(`🚀 서버가 http://localhost:${PORT} 에서 실행 중입니다.`);
    top10.getAll();   // 첫 방문자가 덜 기다리도록 순위를 미리 받아둠
});