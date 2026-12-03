const express = require('express');
const cors = require('cors');
const config = require('./config');
const { register, metricsMiddleware } = require('./metrics');
const { notFound, errorHandler } = require('./middleware/errors');

function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '100kb' }));
  if (config.corsOrigins.length) {
    app.use(cors({ origin: config.corsOrigins }));
  }
  app.use(metricsMiddleware);

  // Basic security headers (kept dependency-free).
  app.use((req, res, next) => {
    res.set('X-Content-Type-Options', 'nosniff');
    res.set('X-Frame-Options', 'DENY');
    res.set('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.get('/', (req, res) => res.json({ name: 'MangaVerse API', docs: '/api/health' }));

  app.use('/api/health', require('./routes/health'));
  app.use('/api/manga', require('./routes/manga'));
  app.use('/api/chapters', require('./routes/chapters'));
  app.use('/api/genres', require('./routes/genres'));
  app.use('/api/assets', require('./routes/assets'));

  // Prometheus scrape endpoint
  app.get('/metrics', async (req, res, next) => {
    try {
      res.set('Content-Type', register.contentType);
      res.end(await register.metrics());
    } catch (err) {
      next(err);
    }
  });

  app.use(notFound);
  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
