'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const express = require('express');
const { createTmdbService, registerTmdbRoutes } = require('../server/tmdb-api');

test('시리즈 상세에 보여줄 비슷한 시리즈를 자기 자신과 성인물을 빼고 돌려준다', async t => {
  const service = createTmdbService({
    token: 'test-token',
    requestJSON: async url => {
      if (url.pathname === '/3/tv/22/similar') {
        return {
          results: [
            { id: 22, name: '자기 자신', first_air_date: '2023-02-01' },
            { id: 23, name: '비슷한 시리즈', first_air_date: '2021-05-01', poster_path: '/a.jpg', vote_average: 7.5 },
            { id: 24, name: '성인물', adult: true },
            { id: 23, name: '중복' },
            { id: 25, name: '또 다른 시리즈', first_air_date: '2020-01-01' },
          ],
        };
      }
      throw new Error('Unexpected TMDB path: ' + url.pathname);
    },
  });
  const app = express();
  registerTmdbRoutes(app, { service });
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  t.after(() => new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve())));

  const baseUrl = 'http://127.0.0.1:' + server.address().port;
  const response = await fetch(baseUrl + '/api/tmdb/tv/22/related');
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.deepEqual(body.results.map(item => item.title), ['비슷한 시리즈', '또 다른 시리즈']);
  assert.equal(body.results[0].mediaType, 'tv');
  assert.ok(body.results[0].poster.endsWith('/a.jpg'));

  const invalid = await fetch(baseUrl + '/api/tmdb/tv/abc/related');
  assert.equal(invalid.status, 400);
});
