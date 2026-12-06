'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const registerWeatherApi = require('../server/api_weather');
const { mapWeather } = registerWeatherApi;

test('날씨 코드와 기온을 AI 추천의 날씨 값으로 바꾼다', () => {
    assert.equal(mapWeather(0, 15), '맑음');
    assert.equal(mapWeather(3, 15), '흐림');
    assert.equal(mapWeather(61, 15), '비');
    assert.equal(mapWeather(95, 25), '비');
    assert.equal(mapWeather(73, -2), '눈');       // 눈이 추위보다 우선
    assert.equal(mapWeather(0, -3), '추움');
    assert.equal(mapWeather(1, 32), '더움');
    assert.equal(mapWeather(61, 32), '비');       // 비가 더위보다 우선
});

function fakeApp() {
    const routes = {};
    return { routes, get: (path, handler) => { routes[path] = handler; } };
}
function fakeRes() {
    return { statusCode: 200, body: null, status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } };
}

test('날씨를 한 번 받으면 20분 동안 다시 부르지 않는다', async () => {
    const app = fakeApp();
    let calls = 0;
    let time = 1000;
    registerWeatherApi(app, {
        now: () => time,
        fetchImpl: async () => { calls += 1; return { ok: true, json: async () => ({ current: { weather_code: 61, temperature_2m: 11.6 } }) }; },
    });
    const first = fakeRes();
    await app.routes['/api/weather']({}, first);
    assert.deepEqual(first.body, { weather: '비', tempC: 12, place: '서울', source: 'open-meteo' });
    await app.routes['/api/weather']({}, fakeRes());
    assert.equal(calls, 1);
    time += 21 * 60 * 1000;
    await app.routes['/api/weather']({}, fakeRes());
    assert.equal(calls, 2);
});

test('날씨 서버가 실패하면 502 로 알려준다', async () => {
    const app = fakeApp();
    registerWeatherApi(app, { fetchImpl: async () => { throw new Error('network'); } });
    const res = fakeRes();
    await app.routes['/api/weather']({}, res);
    assert.equal(res.statusCode, 502);
    assert.match(res.body.message, /날씨/);
});
