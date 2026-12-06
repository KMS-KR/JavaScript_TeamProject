'use strict';

// AI 추천이 쓰는 "지금 날씨"(맑음·흐림·비·눈·추움·더움)를 서울 기준으로 알려줍니다.
// 날씨 출처: Open-Meteo (API 키 필요 없음). 브라우저가 직접 부르지 않고 서버가 대신 받아서
// 사용자의 IP·위치가 외부에 전달되지 않게 하고, 20분 동안 결과를 재사용합니다.
const URL_SEOUL = 'https://api.open-meteo.com/v1/forecast?latitude=37.5665&longitude=126.978&current=temperature_2m,weather_code&timezone=Asia%2FSeoul';
const CACHE_MS = 20 * 60 * 1000;
const TIMEOUT_MS = 4000;

// WMO 날씨 코드 → AI 추천의 날씨 값. 비·눈이 가장 우선, 그다음 기온(영하 추움 / 30도 이상 더움)
function mapWeather(code, tempC) {
    if ([71, 73, 75, 77, 85, 86].includes(code)) return '눈';
    if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99].includes(code)) return '비';
    if (typeof tempC === 'number' && tempC <= 0) return '추움';
    if (typeof tempC === 'number' && tempC >= 30) return '더움';
    if ([0, 1].includes(code)) return '맑음';
    return '흐림';
}

function registerWeatherApi(app, { fetchImpl = globalThis.fetch, now = Date.now } = {}) {
    let cache = null;

    app.get('/api/weather', async (req, res) => {
        if (cache && cache.expires > now()) return res.json(cache.data);
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
        try {
            const response = await fetchImpl(URL_SEOUL, { signal: controller.signal });
            if (!response.ok) throw new Error(`weather ${response.status}`);
            const raw = await response.json();
            const code = raw?.current?.weather_code;
            const tempC = raw?.current?.temperature_2m;
            if (!Number.isInteger(code)) throw new Error('weather payload');
            const data = { weather: mapWeather(code, tempC), tempC: typeof tempC === 'number' ? Math.round(tempC) : null, place: '서울', source: 'open-meteo' };
            cache = { data, expires: now() + CACHE_MS };
            res.json(data);
        } catch {
            res.status(502).json({ message: '지금 날씨를 불러오지 못했어요.' });
        } finally {
            clearTimeout(timer);
        }
    });
}

module.exports = registerWeatherApi;
module.exports.mapWeather = mapWeather;
