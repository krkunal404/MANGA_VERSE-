// API integration tests. They run against a real, throw-away MongoDB started
// in memory by mongodb-memory-server, so no external database is needed (this
// is what lets Jenkins run the tests on any agent).
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { createApp } = require('../src/app');
const { connectDB, disconnectDB } = require('../src/db');
const { seedDatabase } = require('../src/seed/seed');
const sampleManga = require('../src/seed/data');

let mongod;
let app;

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await connectDB(mongod.getUri('mangaverse-test'));
  await seedDatabase({ reset: true });
  app = createApp();
});

afterAll(async () => {
  await disconnectDB();
  if (mongod) await mongod.stop();
});

describe('health', () => {
  test('GET /api/health reports ok with a DB connection', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 'ok', db: 'connected' });
  });

  test('liveness and readiness probes', async () => {
    expect((await request(app).get('/api/health/live')).status).toBe(200);
    expect((await request(app).get('/api/health/ready')).status).toBe(200);
  });
});

describe('GET /api/manga', () => {
  test('returns a paginated list', async () => {
    const res = await request(app).get('/api/manga?limit=5');
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(5);
    expect(res.body.pagination).toEqual({
      page: 1,
      limit: 5,
      total: sampleManga.length,
      totalPages: Math.ceil(sampleManga.length / 5),
    });
  });

  test('sorts by popularity by default', async () => {
    const res = await request(app).get('/api/manga');
    const views = res.body.data.map((m) => m.views);
    expect(views).toEqual([...views].sort((a, b) => b - a));
  });

  test('searches by title (case-insensitive)', async () => {
    const res = await request(app).get('/api/manga?search=TIDEBOUND');
    expect(res.status).toBe(200);
    expect(res.body.data.map((m) => m.slug)).toEqual(['tidebound']);
  });

  test('search treats regex characters literally', async () => {
    const res = await request(app).get('/api/manga?search=' + encodeURIComponent('.*'));
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(0);
  });

  test('filters by genre', async () => {
    const res = await request(app).get('/api/manga?genre=Mystery&limit=50');
    const expected = sampleManga.filter((m) => m.genres.includes('Mystery')).length;
    expect(res.body.data).toHaveLength(expected);
    res.body.data.forEach((m) => expect(m.genres).toContain('Mystery'));
  });

  test('filters featured manga', async () => {
    const res = await request(app).get('/api/manga?featured=true&limit=50');
    expect(res.body.data.length).toBe(sampleManga.filter((m) => m.featured).length);
  });

  test.each([
    ['page=0'],
    ['limit=500'],
    ['limit=abc'],
    ['sort=random'],
    ['status=unknown'],
    ['featured=maybe'],
    ['search=' + 'x'.repeat(101)],
  ])('rejects invalid query %s with 400', async (qs) => {
    const res = await request(app).get('/api/manga?' + qs);
    expect(res.status).toBe(400);
    expect(res.body.message).toBeDefined();
  });
});

describe('GET /api/manga/:id', () => {
  test('finds manga by slug', async () => {
    const res = await request(app).get('/api/manga/iron-petal');
    expect(res.status).toBe(200);
    expect(res.body.data.title).toBe('Iron Petal');
  });

  test('finds manga by ObjectId', async () => {
    const bySlug = await request(app).get('/api/manga/iron-petal');
    const res = await request(app).get('/api/manga/' + bySlug.body.data._id);
    expect(res.status).toBe(200);
    expect(res.body.data.slug).toBe('iron-petal');
  });

  test('404 for unknown manga', async () => {
    expect((await request(app).get('/api/manga/does-not-exist')).status).toBe(404);
  });

  test('400 for malformed id', async () => {
    expect((await request(app).get('/api/manga/Bad%20Id!')).status).toBe(400);
  });
});

describe('chapters', () => {
  test('lists chapters in order without page arrays', async () => {
    const res = await request(app).get('/api/manga/tidebound/chapters');
    expect(res.status).toBe(200);
    expect(res.body.data.map((c) => c.number)).toEqual([1, 2, 3, 4]);
    expect(res.body.data[0].pageCount).toBe(5);
    expect(res.body.data[0].pages).toBeUndefined();
  });

  test('chapter details include pages and prev/next navigation', async () => {
    const list = await request(app).get('/api/manga/tidebound/chapters');
    const [first, second] = list.body.data;

    const res = await request(app).get('/api/chapters/' + second._id);
    expect(res.status).toBe(200);
    expect(res.body.data.pages).toHaveLength(5);
    expect(res.body.data.manga.slug).toBe('tidebound');
    expect(res.body.data.prevChapterId).toBe(first._id);
    expect(res.body.data.nextChapterId).toBe(list.body.data[2]._id);

    const firstRes = await request(app).get('/api/chapters/' + first._id);
    expect(firstRes.body.data.prevChapterId).toBeNull();
  });

  test('400 for invalid chapter id, 404 for missing chapter', async () => {
    expect((await request(app).get('/api/chapters/not-an-id')).status).toBe(400);
    expect((await request(app).get('/api/chapters/507f1f77bcf86cd799439011')).status).toBe(404);
  });
});

describe('genres', () => {
  test('returns genre names with counts', async () => {
    const res = await request(app).get('/api/genres');
    expect(res.status).toBe(200);
    const fantasy = res.body.data.find((g) => g.name === 'Fantasy');
    expect(fantasy.count).toBe(sampleManga.filter((m) => m.genres.includes('Fantasy')).length);
  });
});

describe('assets', () => {
  test('serves generated cover SVGs', async () => {
    const res = await request(app).get('/api/assets/covers/tidebound.svg');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/image\/svg\+xml/);
    expect(res.body.toString()).toContain('TIDEBOUND');
  });

  test('serves generated page SVGs', async () => {
    const res = await request(app).get('/api/assets/pages/tidebound/1/2.svg');
    expect(res.status).toBe(200);
    expect(res.body.toString()).toContain('<svg');
  });

  test('rejects unsafe asset names', async () => {
    expect((await request(app).get('/api/assets/covers/%3Cscript%3E.svg')).status).toBe(400);
  });
});

describe('metrics and errors', () => {
  test('GET /metrics exposes Prometheus metrics', async () => {
    await request(app).get('/api/manga');
    const res = await request(app).get('/metrics');
    expect(res.status).toBe(200);
    expect(res.text).toContain('mangaverse_http_requests_total');
    expect(res.text).toContain('route="/api/manga/"');
    expect(res.text).toContain('mangaverse_http_request_duration_seconds_bucket');
  });

  test('unknown routes return JSON 404', async () => {
    const res = await request(app).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.error).toBe('Not Found');
  });
});

describe('catalog titles', () => {
  test('filters by origin', async () => {
    const res = await request(app).get('/api/manga?origin=catalog&limit=50');
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBe(sampleManga.filter((m) => m.origin === 'catalog').length);
    res.body.data.forEach((m) => expect(m.origin).toBe('catalog'));
    expect((await request(app).get('/api/manga?origin=pirated')).status).toBe(400);
  });

  test('details include the "what it is about" fields', async () => {
    const res = await request(app).get('/api/manga/berserk');
    expect(res.status).toBe(200);
    const m = res.body.data;
    expect(m.synopsis.length).toBeGreaterThan(0);
    expect(m.coverUrl).toBe('/api/assets/remote-covers/berserk');
    expect(m).toMatchObject({ author: 'Kentaro Miura', startYear: 1989, origin: 'catalog' });
    expect(m.coverCredit).toMatch(/MangaDex/);
  });
});

describe('remote covers', () => {
  const assets = require('../src/routes/assets');
  const Manga = require('../src/models/Manga');
  let fetchSpy;

  beforeEach(() => {
    assets.clearCoverCache();
    fetchSpy = jest.spyOn(global, 'fetch');
  });
  afterEach(() => fetchSpy.mockRestore());

  test('proxies and caches the upstream image', async () => {
    fetchSpy.mockResolvedValue(new Response(Buffer.from('JPEGDATA'), { headers: { 'content-type': 'image/jpeg' } }));
    const first = await request(app).get('/api/assets/remote-covers/one-piece');
    expect(first.status).toBe(200);
    expect(first.headers['content-type']).toBe('image/jpeg');
    expect(first.body.toString()).toBe('JPEGDATA');
    expect(fetchSpy.mock.calls[0][0]).toMatch(/^https:\/\/uploads\.mangadex\.org\//);

    await request(app).get('/api/assets/remote-covers/one-piece');
    expect(fetchSpy).toHaveBeenCalledTimes(1); // second request served from cache
  });

  test('falls back to the generated SVG when the upstream fails', async () => {
    fetchSpy.mockRejectedValue(new Error('network down'));
    const res = await request(app).get('/api/assets/remote-covers/naruto');
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe('/api/assets/covers/naruto.svg');
  });

  test('remembers upstream failures and does not retry on every request', async () => {
    fetchSpy.mockRejectedValue(new Error('network down'));
    await request(app).get('/api/assets/remote-covers/vagabond');
    const again = await request(app).get('/api/assets/remote-covers/vagabond');
    expect(again.status).toBe(302);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  test('warm-up pre-loads every catalog cover', async () => {
    fetchSpy.mockImplementation(async () => new Response(Buffer.from('IMG'), { headers: { 'content-type': 'image/jpeg' } }));
    const r = await assets.warmCoverCache();
    expect(r.ok).toBe(r.total);
    expect(r.total).toBe(sampleManga.filter((m) => m.origin === 'catalog').length);
    fetchSpy.mockClear();
    expect((await request(app).get('/api/assets/remote-covers/berserk')).status).toBe(200);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  test('never fetches hosts outside the allow-list', async () => {
    await Manga.updateOne({ slug: 'death-note' }, { coverSource: 'http://169.254.169.254/latest/meta-data' });
    const res = await request(app).get('/api/assets/remote-covers/death-note');
    expect(res.status).toBe(302);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  test('404 for unknown manga', async () => {
    expect((await request(app).get('/api/assets/remote-covers/nope')).status).toBe(404);
  });
});

describe('seeding', () => {
  const Manga = require('../src/models/Manga');
  const Chapter = require('../src/models/Chapter');
  const SeedInfo = require('../src/models/SeedInfo');
  const { SEED_VERSION } = require('../src/seed/seed');
  const expectedChapters = sampleManga.reduce((n, m) => n + m.chapters.length, 0);

  test('two replicas seeding an empty DB at once do not crash or duplicate data', async () => {
    await Promise.all([Manga.deleteMany({}), Chapter.deleteMany({}), SeedInfo.deleteMany({})]);
    const results = await Promise.all([seedDatabase(), seedDatabase()]);
    expect(results.filter((r) => r.seeded)).toHaveLength(1);
    expect(await Manga.countDocuments()).toBe(sampleManga.length);
    expect(await Chapter.countDocuments()).toBe(expectedChapters);
  });

  test('skips when already at the current version', async () => {
    expect((await seedDatabase()).seeded).toBe(false);
  });

  test('replaces old sample data when the seed version changes', async () => {
    await SeedInfo.updateOne({ _id: 'seed' }, { version: SEED_VERSION - 1 });
    await Manga.create({ slug: 'stale', title: 'Stale', author: 'x', description: 'x', coverUrl: 'x' });
    expect((await seedDatabase()).seeded).toBe(true);
    expect(await Manga.countDocuments({ slug: 'stale' })).toBe(0);
    expect(await Manga.countDocuments()).toBe(sampleManga.length);
  });
});
