const mongoose = require('mongoose');

const chapterSchema = new mongoose.Schema(
  {
    manga: { type: mongoose.Schema.Types.ObjectId, ref: 'Manga', required: true, index: true },
    number: { type: Number, required: true, min: 1 },
    title: { type: String, required: true, trim: true },
    pages: { type: [String], default: [] },
    publishedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

chapterSchema.index({ manga: 1, number: 1 }, { unique: true });

module.exports = mongoose.model('Chapter', chapterSchema);
