const Manga = require('../models/Manga');
const Chapter = require('../models/Chapter');
const SeedInfo = require('../models/SeedInfo');
const sampleManga = require('./data');

// Bump this whenever data.js / catalog.js change: every environment then
// replaces its sample data on the next backend start.
const SEED_VERSION = 3;
const PAGES_PER_CHAPTER = 5;
const DAY = 24 * 60 * 60 * 1000;

// Atomically "claims" the seed for SEED_VERSION. Exactly one caller wins even
// when several backend replicas start at the same time:
//   * no SeedInfo doc yet       -> upsert inserts it        -> we win
//   * doc with an older version -> filter matches, updated -> we win
//   * doc already at version    -> upsert tries to insert _id 'seed' again ->
//                                  duplicate key (11000)   -> someone else did it
async function claimSeed() {
  try {
    await SeedInfo.findOneAndUpdate(
      { _id: 'seed', version: { $ne: SEED_VERSION } },
      { $set: { version: SEED_VERSION } },
      { upsert: true }
    );
    return true;
  } catch (err) {
    if (err.code === 11000) return false;
    throw err;
  }
}

async function insertSampleData(now) {
  await Promise.all([Manga.deleteMany({}), Chapter.deleteMany({})]);

  let chapterTotal = 0;
  for (const [index, item] of sampleManga.entries()) {
    const { chapters, ...fields } = item;
    // Spread publish dates so "recently updated" ordering is meaningful.
    const latest = new Date(now - index * 1.5 * DAY);
    const manga = await Manga.create({
      ...fields,
      coverUrl:
        item.origin === 'catalog'
          ? `/api/assets/remote-covers/${item.slug}`
          : `/api/assets/covers/${item.slug}.svg`,
      chapterCount: chapters.length,
      latestChapterAt: latest,
    });

    const docs = chapters.map((title, i) => {
      const number = i + 1;
      return {
        manga: manga._id,
        number,
        title,
        publishedAt: new Date(latest.getTime() - (chapters.length - number) * 7 * DAY),
        pages: Array.from(
          { length: PAGES_PER_CHAPTER },
          (_, p) => `/api/assets/pages/${item.slug}/${number}/${p + 1}.svg`
        ),
      };
    });
    await Chapter.insertMany(docs);
    chapterTotal += docs.length;
  }
  return chapterTotal;
}

// reset=true always reloads (CLI "npm run seed:reset"); otherwise the data is
// only (re)loaded when the database is not yet at SEED_VERSION.
async function seedDatabase({ reset = false, now = Date.now() } = {}) {
  if (reset) {
    await SeedInfo.updateOne({ _id: 'seed' }, { $set: { version: SEED_VERSION } }, { upsert: true });
  } else if (!(await claimSeed())) {
    return { seeded: false, message: `sample data already at version ${SEED_VERSION}, skipping seed` };
  }

  const chapterTotal = await insertSampleData(now);
  return {
    seeded: true,
    message: `seeded version ${SEED_VERSION}: ${sampleManga.length} manga and ${chapterTotal} chapters`,
  };
}

module.exports = { seedDatabase, SEED_VERSION };

// CLI usage: npm run seed  /  npm run seed:reset
if (require.main === module) {
  const config = require('../config');
  const { connectDB, disconnectDB } = require('../db');
  const reset = process.argv.includes('--reset');
  (async () => {
    await connectDB(config.mongoUri);
    const result = await seedDatabase({ reset });
    console.log(`[seed] ${result.message}`);
    await disconnectDB();
  })().catch((err) => {
    console.error('[seed] failed:', err.message);
    process.exit(1);
  });
}
