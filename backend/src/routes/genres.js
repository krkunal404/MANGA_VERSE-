const express = require('express');
const Manga = require('../models/Manga');
const { asyncHandler } = require('../middleware/errors');

const router = express.Router();

// GET /api/genres -> [{ name, count }] sorted by name
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const genres = await Manga.aggregate([
      { $unwind: '$genres' },
      { $group: { _id: '$genres', count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
      { $project: { _id: 0, name: '$_id', count: 1 } },
    ]);
    res.json({ data: genres });
  })
);

module.exports = router;
