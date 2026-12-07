'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { createTop10Service, parseNetflixKorea, parseNetflixGlobal, parseTving, pickTmdbMatch, titleVariants } = require('../server/api_top10');

const KR = [
  'country_name\tcountry_iso2\tweek\tcategory\tweekly_rank\tshow_title\tseason_title\tcumulative_weeks_in_top_10',
  'South Korea\tKR\t2026-11-15\tFilms\t1\tOld Movie\tN/A\t1',
  'South Korea\tKR\t2026-11-22\tFilms\t2\tSecond\tN/A\t1',
  'South Korea\tKR\t2026-11-22\tFilms\t1\tFirst\tN/A\t1',
  'South Korea\tKR\t2026-11-22\tTV\t1\tShow\tShow: Season 2\t1',
  'Japan\tJP\t2026-11-22\tFilms\t1\tOther\tN/A\t1',
].join('\r\n');

const GLOBAL = [
  'week\tcategory\tweekly_rank\tshow_title\tseason_title\tweekly_views',
  '2026-11-22\tFilms (English)\t1\tEnglish Hit\tN/A\t100',
  '2026-11-22\tFilms (Non-English)\t1\tWorld Hit\tN/A\t300',
  '2026-11-22\tTV (English)\t1\tSeries\tSeries: Season 1\t50',
].join('\n');

const TVING = `<script id="__NEXT_DATA__" type="application/json">${JSON.stringify({ bands: [{
  bandType: 'VOD_BASIC_RANKING', bandName: '오늘의 티빙 TOP 20', items: [
    { code: 'P1', title: '드라마', imageUrl: 'https://image.tving.com/a.jpg' },
    { code: 'M1', title: '영화', imageUrl: 'https://evil.example/b.jpg' },
  ],
}] })}</script>`;

test('Netflix Korea keeps only the latest week in rank order', () => {
  const result = parseNetflixKorea(KR);
  assert.equal(result.week, '2026-11-22');
  assert.deepEqual(result.movie.map(e => e.title), ['First', 'Second']);
  assert.equal(result.tv[0].season, 'Show: Season 2');
});

test('Netflix global merges English and non-English by views', () => {
  const result = parseNetflixGlobal(GLOBAL);
  assert.deepEqual(result.movie.map(e => [e.rank, e.title]), [[1, 'World Hit'], [2, 'English Hit']]);
});

test('TVING TOP 20 keeps the original order without splitting', () => {
  const result = parseTving(TVING);
  assert.deepEqual(result.items.map(e => [e.rank, e.title, e.kind]), [[1, '드라마', 'tv'], [2, '영화', 'movie']]);
  assert.equal(result.items[1].image, '');
  assert.throws(() => parseTving('<html></html>'));
});

test('TMDB match requires the same title and prefers recent work', () => {
  const results = [
    { id: 1, title: 'Steps', release_date: '1990-01-01', popularity: 90 },
    { id: 2, title: 'Steps', release_date: '2026-01-01', popularity: 5 },
    { id: 3, title: 'Steps Again', release_date: '2026-01-01', popularity: 99 },
  ];
  assert.equal(pickTmdbMatch(results, 'steps', 'movie', 2026).id, 2);
  assert.equal(pickTmdbMatch(results, 'Missing', 'movie', 2026), null);
  assert.deepEqual(titleVariants('블랙클로버 New Chapter(자막)'), ['블랙클로버 New Chapter', '블랙클로버']);
  assert.deepEqual(titleVariants('냉장고를 부탁해 since 2014'), ['냉장고를 부탁해 since 2014', '냉장고를 부탁해']);
  assert.deepEqual(titleVariants("Dr. Seuss' The Grinch"), ["Dr. Seuss' The Grinch", 'The Grinch']);
  assert.deepEqual(titleVariants('신인감독 김연경2'), ['신인감독 김연경2', '신인감독 김연경']);
});

test('Missing data falls back to Wikipedia, then a title-only card; rankings are cached', async () => {
  const calls = [];
  let time = 1_000_000_000_000;
  const fetchImpl = async url => {
    const address = String(url);
    calls.push(address);
    if (address.endsWith('countries.tsv')) return new Response(KR);
    if (address.endsWith('global.tsv')) return new Response(GLOBAL);
    if (address.startsWith('https://www.tving.com')) return new Response('', { status: 500 });
    if (address.includes('themoviedb')) return Response.json({ results: [] });
    const query = new URL(address).searchParams.get('gsrsearch');
    return Response.json({ query: { pages: query === 'First'
      ? [{ index: 1, pageid: 7, title: 'First (film)', description: '2026 film', thumbnail: { source: 'https://upload.wikimedia.org/p.jpg' } }]
      : [] } });
  };
  const service = createTop10Service({ fetchImpl, env: { TMDB_API_KEY: 'test' }, cacheFile: null, backupFile: null, now: () => time, wikiGap: 0 });

  const [korea, , tving] = await service.getAll();
  assert.equal(korea.movie[0].source, 'wikipedia');
  assert.equal(korea.movie[0].poster, 'https://upload.wikimedia.org/p.jpg');
  assert.equal(korea.movie[1].source, 'basic');
  assert.equal(korea.movie[1].title, 'Second');
  assert.ok(tving.error);

  const rankingCalls = () => calls.filter(u => u.endsWith('.tsv') || u.startsWith('https://www.tving.com')).length;
  await service.getAll();
  assert.equal(rankingCalls(), 3);
  time += 25 * 60 * 60 * 1000;
  await service.getAll();
  assert.equal(rankingCalls(), 6);
});

test('TVING uses the backup ranking when the live page is unavailable', async () => {
  const backupFile = path.join(os.tmpdir(), `tving-backup-${process.pid}.json`);
  fs.writeFileSync(backupFile, JSON.stringify({ fetchedAt: '2026-12-01T00:00:00.000Z', items: [{ rank: 1, title: '드라마', season: '', kind: 'tv', image: '' }] }));
  const fetchImpl = async url => (String(url).includes('tving.com') ? new Response('<html></html>') : new Response('', { status: 500 }));
  const service = createTop10Service({ fetchImpl, env: {}, cacheFile: null, backupFile, wikiGap: 0 });
  try {
    const [, , tving] = await service.getAll();
    assert.equal(tving.error, undefined);
    assert.equal(tving.items[0].title, '드라마');
    assert.equal(tving.fetchedAt, '2026-12-01T00:00:00.000Z');
  } finally {
    fs.rmSync(backupFile, { force: true });
  }
});
