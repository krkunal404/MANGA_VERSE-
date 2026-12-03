const config = require('./config');
const { createApp } = require('./app');
const { connectDB, disconnectDB } = require('./db');
const { seedDatabase } = require('./seed/seed');

// Keeps retrying until MongoDB is reachable. The HTTP server is already
// listening meanwhile, so the liveness probe passes (process is healthy) while
// the readiness probe fails (no DB yet) and Kubernetes sends it no traffic.
async function connectWithRetry(delayMs = 3000) {
  for (let attempt = 1; ; attempt++) {
    try {
      await connectDB(config.mongoUri);
      console.log('[db] connected to MongoDB');
      return;
    } catch (err) {
      console.error(`[db] connection attempt ${attempt} failed: ${err.message} (retrying in ${delayMs / 1000}s)`);
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }
}

async function start() {
  const app = createApp();
  const server = app.listen(config.port, () => {
    console.log(`[api] MangaVerse API (version ${config.appVersion}) listening on port ${config.port}`);
  });

  await connectWithRetry();

  if (config.seedOnStart) {
    const result = await seedDatabase({ reset: false });
    console.log(`[seed] ${result.message}`);
  }

  // Pre-load official covers in the background; never blocks startup.
  require('./routes/assets')
    .warmCoverCache()
    .then((r) => console.log(`[covers] warmed ${r.ok}/${r.total} catalog covers in ${r.ms}ms`))
    .catch((err) => console.warn(`[covers] warm-up failed: ${err.message}`));

  // Graceful shutdown: Kubernetes sends SIGTERM before killing a pod.
  const shutdown = (signal) => {
    console.log(`[api] ${signal} received, shutting down gracefully`);
    server.close(async () => {
      await disconnectDB().catch(() => {});
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

start().catch((err) => {
  console.error('[api] failed to start:', err.message);
  process.exit(1);
});
