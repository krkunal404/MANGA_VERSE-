// Central place for all environment-based configuration.
// Secrets (like MONGO_URI with a password) come ONLY from the environment.

const config = {
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGO_URI || 'mongodb://localhost:27017/mangaverse',
  nodeEnv: process.env.NODE_ENV || 'development',
  // When true, the server seeds sample data on startup if the DB is empty.
  seedOnStart: (process.env.SEED_ON_START || 'true').toLowerCase() === 'true',
  // Comma-separated list of allowed CORS origins. Empty = same-origin only
  // (the frontend normally reaches the API through the Nginx/Vite proxy).
  corsOrigins: (process.env.CORS_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  appVersion: process.env.APP_VERSION || 'dev',
};

module.exports = config;
