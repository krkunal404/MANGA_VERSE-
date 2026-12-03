const mongoose = require('mongoose');

const mangaSchema = new mongoose.Schema(
  {
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    title: { type: String, required: true, trim: true },
    author: { type: String, required: true, trim: true },
    artist: { type: String, trim: true },
    // One-line hook shown on cards and the hero
    description: { type: String, required: true },
    // "What it's about": longer summary, one string per paragraph
    synopsis: { type: [String], default: [] },
    genres: { type: [String], default: [], index: true },
    themes: { type: [String], default: [] },
    status: { type: String, enum: ['ongoing', 'completed', 'hiatus'], default: 'ongoing' },
    // catalog = real, published manga (metadata only); original = made for this demo
    origin: { type: String, enum: ['catalog', 'original'], default: 'original', index: true },
    demographic: { type: String, trim: true },
    magazine: { type: String, trim: true },
    startYear: { type: Number },
    endYear: { type: Number },
    volumes: { type: Number },
    totalChapters: { type: Number },
    coverUrl: { type: String, required: true },
    // Upstream image the backend proxies for coverUrl (catalog titles only)
    coverSource: { type: String },
    coverCredit: { type: String },
    rating: { type: Number, min: 0, max: 10, default: 0 },
    views: { type: Number, min: 0, default: 0 },
    featured: { type: Boolean, default: false },
    chapterCount: { type: Number, default: 0 },
    latestChapterAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

mangaSchema.index({ title: 'text', author: 'text', description: 'text' });

module.exports = mongoose.model('Manga', mangaSchema);
