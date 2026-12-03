#!/usr/bin/env node
// Simple, dependency-free load generator for MangaVerse (Node 18+).
//
//   node scripts/load-test.mjs                                   # http://localhost:8080, 60s, 10 workers
//   node scripts/load-test.mjs --url http://127.0.0.1:30080 --duration 120 --concurrency 20
//
// It mixes normal API traffic with a few intentional 4xx requests so the
// Grafana "status code" and "error rate" panels have something to show.

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, cur, i, arr) => {
    if (cur.startsWith('--')) acc.push([cur.slice(2), arr[i + 1]]);
    return acc;
  }, [])
);
const BASE = (args.url || process.env.TARGET_URL || 'http://localhost:8080').replace(/\/$/, '');
const DURATION_S = Number(args.duration || 60);
const CONCURRENCY = Number(args.concurrency || 10);

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

async function main() {
  const health = await fetch(`${BASE}/api/health`).catch((e) => ({ ok: false, statusText: e.message }));
  if (!health.ok) {
    console.error(`Cannot reach ${BASE}/api/health (${health.status || ''} ${health.statusText}). Is the app running?`);
    process.exit(1);
  }
  const list = await (await fetch(`${BASE}/api/manga?limit=50`)).json();
  const slugs = list.data.map((m) => m.slug);
  const chapterIds = [];
  for (const slug of slugs.slice(0, 5)) {
    const ch = await (await fetch(`${BASE}/api/manga/${slug}/chapters`)).json();
    chapterIds.push(...ch.data.map((c) => c._id));
  }

  const paths = [
    () => '/api/manga',
    () => '/api/manga?sort=updated&limit=6',
    () => `/api/manga?search=${pick(['the', 'dragon', 'ghost', 'iron', 'star'])}`,
    () => `/api/manga?genre=${pick(['Fantasy', 'Mystery', 'Comedy', 'Action'])}`,
    () => '/api/genres',
    () => `/api/manga/${pick(slugs)}`,
    () => `/api/manga/${pick(slugs)}/chapters`,
    () => `/api/chapters/${pick(chapterIds)}`,
    () => `/api/assets/covers/${pick(slugs)}.svg`,
    // ~10% deliberately bad requests (404 / 400)
    () => pick(['/api/manga/no-such-manga', '/api/manga?limit=999', '/api/chapters/bad-id']),
  ];

  const stats = { total: 0, byStatus: {}, errors: 0, latencies: [] };
  const deadline = Date.now() + DURATION_S * 1000;

  async function worker() {
    while (Date.now() < deadline) {
      const path = pick(paths)();
      const t0 = performance.now();
      try {
        const res = await fetch(BASE + path);
        await res.arrayBuffer();
        stats.byStatus[res.status] = (stats.byStatus[res.status] || 0) + 1;
      } catch {
        stats.errors++;
      }
      stats.latencies.push(performance.now() - t0);
      stats.total++;
    }
  }

  console.log(`Load test: ${BASE} for ${DURATION_S}s with ${CONCURRENCY} concurrent workers...`);
  const progress = setInterval(() => process.stdout.write(`\r  requests sent: ${stats.total}`), 1000);
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  clearInterval(progress);

  const sorted = stats.latencies.sort((a, b) => a - b);
  const q = (p) => (sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))] || 0).toFixed(1);
  console.log(`\n\nTotal requests : ${stats.total} (${(stats.total / DURATION_S).toFixed(1)} req/s)`);
  console.log(`Status codes   : ${JSON.stringify(stats.byStatus)}`);
  console.log(`Network errors : ${stats.errors}`);
  console.log(`Latency ms     : p50=${q(0.5)} p95=${q(0.95)} p99=${q(0.99)}`);
  console.log('\nNow open Grafana -> "MangaVerse Overview" and watch request rate and latency move.');
}

main();
