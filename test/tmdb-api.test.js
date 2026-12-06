'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const express = require('express');
const { createTmdbService, registerTmdbRoutes } = require('../server/tmdb-api');

function createMockService() {
  return createTmdbService({
    token: 'test-token',
    requestJSON: async url => {
      if (url.pathname === '/3/search/multi') {
        return {
          page: 1,
          total_pages: 1,
          total_results: 3,
          results: [
            { id: 11, media_type: 'movie', title: '영화', release_date: '2024-01-01' },
            { id: 22, media_type: 'tv', name: '시리즈', first_air_date: '2023-02-01' },
            { id: 33, media_type: 'person', name: '제외' },
          ],
        };
      }
      if (url.pathname === '/3/tv/22') {
        return {
          id: 22,
          name: '시리즈',
          original_name: 'Series',
          first_air_date: '2023-02-01',
          overview: '작품 소개',
          number_of_seasons: 2,
          number_of_episodes: 16,
          episode_run_time: [45],
          vote_average: 8.2,
          genres: [{ name: '드라마' }],
          networks: [{ name: '방송사' }],
          created_by: [{ name: '제작자' }],
          credits: { cast: [{ name: '배우' }] },
        };
      }
      throw new Error(`Unexpected TMDB path: ${url.pathname}`);
    },
  });
}

test('TMDB exposes movie and TV search results and TV details', async t => {
  const app = express();
  registerTmdbRoutes(app, { service: createMockService() });
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  t.after(() => new Promise((resolve, reject) => {
    server.close(error => error ? reject(error) : resolve());
  }));

  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const searchResponse = await fetch(`${baseUrl}/api/tmdb/search-all?query=test`);
  const search = await searchResponse.json();
  assert.equal(searchResponse.status, 200);
  assert.deepEqual(search.results.map(result => result.mediaType), ['movie', 'tv']);
  assert.equal(search.results[1].title, '시리즈');

  const tvResponse = await fetch(`${baseUrl}/api/tmdb/tv/22`);
  const tv = await tvResponse.json();
  assert.equal(tvResponse.status, 200);
  assert.equal(tv.tv.title, '시리즈');
  assert.equal(tv.tv.numberOfSeasons, 2);
  assert.equal(tv.tv.creators[0], '제작자');

  const invalidResponse = await fetch(`${baseUrl}/api/tmdb/tv/not-an-id`);
  assert.equal(invalidResponse.status, 400);
});
