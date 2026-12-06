'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const express = require('express');
const { createTmdbService, registerTmdbRoutes, nameVariants } = require('../server/tmdb-api');

test('이름 표기 후보: ㅐ/ㅔ 혼동과 띄어쓰기를 바꿔 본다', () => {
  assert.ok(nameVariants('멧 데이먼').includes('맷 데이먼'));
  assert.ok(nameVariants('키아누리브스').includes('키아누 리브스'));
  assert.ok(nameVariants('맷데이먼').includes('맷 데이먼'));
  assert.deepEqual(nameVariants('Matt Damon'), []);       // 영어는 TMDB가 바로 찾으므로 후보 없음
  assert.ok(nameVariants('멧데이먼').length <= 12);
});

test('인물이 없으면 다른 표기로 다시 찾고 어떤 표기로 찾았는지 알려준다', async t => {
  const asked = [];
  const service = createTmdbService({
    token: 'test-token',
    requestJSON: async url => {
      const q = url.searchParams.get('query');
      if (url.pathname === '/3/search/multi') return { page: 1, total_pages: 0, total_results: 0, results: [] };
      if (url.pathname === '/3/search/person') {
        asked.push(q);
        return q === '맷 데이먼' ? { results: [{ id: 1892, name: '맷 데이먼', known_for_department: 'Acting', popularity: 30 }] } : { results: [] };
      }
      throw new Error('Unexpected TMDB path: ' + url.pathname);
    },
  });
  const app = express();
  registerTmdbRoutes(app, { service });
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  t.after(() => new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve())));
  const base = 'http://127.0.0.1:' + server.address().port;
  const body = await (await fetch(base + '/api/tmdb/search-all?query=' + encodeURIComponent('멧 데이먼'))).json();
  assert.deepEqual(body.people.map(p => p.name), ['맷 데이먼']);
  assert.equal(body.personQuery, '맷 데이먼');
  assert.ok(asked.includes('맷 데이먼'));
});
