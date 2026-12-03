const express = require('express');
const Chapter = require('../models/Chapter');
const Manga = require('../models/Manga');
const { asyncHandler, HttpError } = require('../middleware/errors');
const { assertObjectId } = require('../validation');

const router = express.Router();

// GET /api/chapters/:id  -> chapter with pages, parent manga, and prev/next ids
router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    assertObjectId(req.params.id, 'chapter id');
    const chapter = await Chapter.findById(req.params.id).lean();
    if (!chapter) throw new HttpError(404, 'Chapter not found');

    const [manga, prev, next] = await Promise.all([
      Manga.findById(chapter.manga).select('slug title origin').lean(),
      Chapter.findOne({ manga: chapter.manga, number: { $lt: chapter.number } })
        .sort({ number: -1 })
        .select('_id number')
        .lean(),
      Chapter.findOne({ manga: chapter.manga, number: { $gt: chapter.number } })
        .sort({ number: 1 })
        .select('_id number')
        .lean(),
    ]);

    // Count a "view" for popularity. Fire-and-forget: a failure here should
    // never break reading.
    Manga.updateOne({ _id: chapter.manga }, { $inc: { views: 1 } }).catch(() => {});

    res.json({
      data: {
        ...chapter,
        manga,
        prevChapterId: prev ? prev._id : null,
        nextChapterId: next ? next._id : null,
      },
    });
  })
);

module.exports = router;
