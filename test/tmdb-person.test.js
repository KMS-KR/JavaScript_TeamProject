'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const express = require('express');
const { createTmdbService, registerTmdbRoutes } = require('../server/tmdb-api');

test('배우 이름을 검색하면 인물과 출연작(영화·시리즈)을 돌려준다', async t => {
  const service = createTmdbService({
    token: 'test-token',
    requestJSON: async url => {
      if (url.pathname === '/3/search/multi') {
        return { page: 1, total_pages: 1, total_results: 2, results: [
          { id: 7, media_type: 'person', name: '배우', known_for_department: 'Acting', profile_path: '/p.jpg', popularity: 9, known_for: [{ title: '대표작' }] },
          { id: 8, media_type: 'person', name: '성인', adult: true },
        ] };
      }
      if (url.pathname === '/3/person/7') return { id: 7, name: '배우', known_for_department: 'Acting', profile_path: '/p.jpg' };
      if (url.pathname === '/3/person/7/combined_credits') {
        return { cast: [
          { id: 1, media_type: 'movie', title: '영화A', poster_path: '/a.jpg', popularity: 5, character: '주인공', genre_ids: [18], release_date: '2015-01-01' },
          { id: 6, media_type: 'tv', name: '게스트작', poster_path: '/g.jpg', popularity: 90, character: '손님', episode_count: 1, genre_ids: [35], first_air_date: '2024-01-01' },
          { id: 2, media_type: 'tv', name: '드라마B', poster_path: '/b.jpg', popularity: 8, genre_ids: [18], episode_count: 16, first_air_date: '2020-03-01' },
          { id: 3, media_type: 'tv', name: '토크쇼', poster_path: '/c.jpg', popularity: 99, genre_ids: [10767] },
          { id: 5, media_type: 'tv', name: '뉴스', poster_path: '/n.jpg', popularity: 1, genre_ids: [10763] },
          { id: 4, media_type: 'movie', title: '포스터없음', popularity: 50, genre_ids: [] },
          { id: 1, media_type: 'movie', title: '영화A', poster_path: '/a.jpg', popularity: 5, genre_ids: [] },
        ], crew: [
          { id: 9, media_type: 'movie', title: '연출작', poster_path: '/d.jpg', popularity: 7, job: 'Director', genre_ids: [18], release_date: '2022-05-01' },
          { id: 1, media_type: 'movie', title: '영화A', poster_path: '/a.jpg', popularity: 5, job: 'Writer', genre_ids: [18] },
          { id: 10, media_type: 'movie', title: '촬영작', poster_path: '/e.jpg', popularity: 7, job: 'Director of Photography', genre_ids: [] },
        ] };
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

  const search = await (await fetch(base + '/api/tmdb/search-all?query=test')).json();
  assert.deepEqual(search.results, []);
  assert.equal(search.people.length, 1);
  assert.equal(search.people[0].name, '배우');
  assert.deepEqual(search.people[0].knownFor, ['대표작']);

  const credits = await (await fetch(base + '/api/tmdb/person/7/credits')).json();
  // 게스트작(1화)은 빠지고, 최신작순
  assert.deepEqual(credits.results.map(w => w.title), ['연출작', '드라마B', '영화A']);
  assert.equal(credits.results[0].role, '연출');
  assert.equal(credits.results[2].role, '주인공 역 · 각본');
  assert.deepEqual(credits.variety.map(w => w.title), ['토크쇼']);
  assert.equal((await fetch(base + '/api/tmdb/person/abc/credits')).status, 400);
});
