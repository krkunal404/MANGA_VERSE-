const mongoose = require('mongoose');
const { HttpError } = require('./middleware/errors');

const SORTS = {
  popular: { views: -1, _id: 1 },
  rating: { rating: -1, _id: 1 },
  updated: { latestChapterAt: -1, _id: 1 },
  title: { title: 1, _id: 1 },
};
const STATUSES = ['ongoing', 'completed', 'hiatus'];

function parsePositiveInt(value, name, { min = 1, max = Infinity, fallback }) {
  if (value === undefined || value === '') return fallback;
  if (!/^\d+$/.test(String(value))) throw new HttpError(400, `"${name}" must be a whole number`);
  const n = Number(value);
  if (n < min || n > max) throw new HttpError(400, `"${name}" must be between ${min} and ${max}`);
  return n;
}

function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Validates and normalises the query string for GET /api/manga.
function parseMangaListQuery(query) {
  const page = parsePositiveInt(query.page, 'page', { min: 1, max: 10000, fallback: 1 });
  const limit = parsePositiveInt(query.limit, 'limit', { min: 1, max: 50, fallback: 12 });

  const sort = query.sort || 'popular';
  if (!SORTS[sort]) throw new HttpError(400, `"sort" must be one of: ${Object.keys(SORTS).join(', ')}`);

  const filter = {};

  if (query.search !== undefined && query.search !== '') {
    if (typeof query.search !== 'string') throw new HttpError(400, '"search" must be text');
    const search = query.search.trim();
    if (search.length > 100) throw new HttpError(400, '"search" must be at most 100 characters');
    if (search) {
      const re = new RegExp(escapeRegex(search), 'i');
      filter.$or = [{ title: re }, { author: re }];
    }
  }

  if (query.genre) {
    if (typeof query.genre !== 'string' || query.genre.length > 40) {
      throw new HttpError(400, '"genre" is invalid');
    }
    filter.genres = query.genre;
  }

  if (query.status) {
    if (!STATUSES.includes(query.status)) {
      throw new HttpError(400, `"status" must be one of: ${STATUSES.join(', ')}`);
    }
    filter.status = query.status;
  }

  if (query.origin) {
    if (!['catalog', 'original'].includes(query.origin)) {
      throw new HttpError(400, '"origin" must be catalog or original');
    }
    filter.origin = query.origin;
  }

  if (query.featured !== undefined) {
    if (!['true', 'false'].includes(query.featured)) throw new HttpError(400, '"featured" must be true or false');
    filter.featured = query.featured === 'true';
  }

  return { page, limit, sort: SORTS[sort], filter };
}

function assertObjectId(id, what = 'id') {
  if (!mongoose.isValidObjectId(id)) throw new HttpError(400, `Invalid ${what}`);
}

// A manga can be looked up by its slug ("tidebound") or by its Mongo _id.
function mangaLookup(idOrSlug) {
  if (mongoose.isValidObjectId(idOrSlug) && /^[a-f0-9]{24}$/i.test(idOrSlug)) {
    return { _id: idOrSlug };
  }
  if (!/^[a-z0-9-]{1,100}$/.test(idOrSlug)) throw new HttpError(400, 'Invalid manga id');
  return { slug: idOrSlug };
}

module.exports = { parseMangaListQuery, assertObjectId, mangaLookup };
