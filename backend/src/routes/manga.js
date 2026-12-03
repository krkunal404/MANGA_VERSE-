const express = require('express');
const Manga = require('../models/Manga');
const Chapter = require('../models/Chapter');
const { asyncHandler, HttpError } = require('../middleware/errors');
const { parseMangaListQuery, mangaLookup } = require('../validation');

const router = express.Router();

// GET /api/manga?search=&genre=&status=&featured=&sort=popular|rating|updated|title&page=1&limit=12
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { page, limit, sort, filter } = parseMangaListQuery(req.query);
    const [data, total] = await Promise.all([
      Manga.find(filter)
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Manga.countDocuments(filter),
    ]);
    res.json({
      data,
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    });
  })
);

// GET /api/manga/:id  (id = slug or Mongo ObjectId)
router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const manga = await Manga.findOne(mangaLookup(req.params.id)).lean();
    if (!manga) throw new HttpError(404, 'Manga not found');
    res.json({ data: manga });
  })
);

// GET /api/manga/:id/chapters  (chapter list without page images)
router.get(
  '/:id/chapters',
  asyncHandler(async (req, res) => {
    const manga = await Manga.findOne(mangaLookup(req.params.id)).select('_id').lean();
    if (!manga) throw new HttpError(404, 'Manga not found');
    const chapters = await Chapter.aggregate([
      { $match: { manga: manga._id } },
      { $sort: { number: 1 } },
      {
        $project: {
          number: 1,
          title: 1,
          publishedAt: 1,
          pageCount: { $size: '$pages' },
        },
      },
    ]);
    res.json({ data: chapters });
  })
);

module.exports = router;
