#!/usr/bin/env node
// End-to-end monitoring test: proves Prometheus is really collecting
// MangaVerse metrics, not just that /metrics exists.
//
//   Docker Compose (defaults):  node scripts/test-prometheus.mjs
//   Kubernetes (with port-forwards for the app and Prometheus):
//     node scripts/test-prometheus.mjs --app http://localhost:8090 --prom http://localhost:9091
//
// Exit code 0 = all checks passed, 1 = at least one failed (usable in CI).

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, cur, i, arr) => {
    if (cur.startsWith('--')) acc.push([cur.slice(2), arr[i + 1]]);
    return acc;
  }, [])
);
const APP = (args.app || 'http://localhost:8080').replace(/\/$/, '');
const PROM = (args.prom || 'http://localhost:9090').replace(/\/$/, '');
const REQUESTS = Number(args.requests || 200);
const WAIT_S = Number(args.wait || 60); // scrape interval is 15s; allow a few

const results = [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function record(name, ok, detail) {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
}

async function promQuery(expr) {
  const res = await fetch(`${PROM}/api/v1/query?query=${encodeURIComponent(expr)}`);
  const body = await res.json();
  if (body.status !== 'success') throw new Error(body.error || 'query failed');
  return body.data.result; // [{ metric, value: [ts, "number"] }]
}
const scalar = (result) => (result.length ? Number(result[0].value[1]) : NaN);

async function check(name, fn) {
  try {
    const { ok, detail } = await fn();
    record(name, ok, detail);
  } catch (err) {
    record(name, false, err.message);
  }
}

console.log(`MangaVerse monitoring test\n  app:        ${APP}\n  prometheus: ${PROM}\n`);

// 1. Prometheus itself
await check('Prometheus is ready', async () => {
  const res = await fetch(`${PROM}/-/ready`);
  return { ok: res.ok, detail: `HTTP ${res.status}` };
});

// 2. Scrape target health
await check('Backend scrape target is UP', async () => {
  const body = await (await fetch(`${PROM}/api/v1/targets?state=active`)).json();
  const backends = body.data.activeTargets.filter((t) => /backend/.test(t.labels.job || t.labels.service || ''));
  const up = backends.filter((t) => t.health === 'up');
  return {
    ok: backends.length > 0 && up.length === backends.length,
    detail: `${up.length}/${backends.length} up${backends[0]?.lastError ? `, error: ${backends[0].lastError}` : ''}`,
  };
});

// 3. Alert rules loaded
await check('MangaVerse alert rules are loaded', async () => {
  const body = await (await fetch(`${PROM}/api/v1/rules`)).json();
  const names = body.data.groups.flatMap((g) => g.rules.map((r) => r.name)).filter((n) => n.startsWith('MangaVerse'));
  return { ok: names.length >= 3, detail: names.join(', ') || 'none found' };
});

// 4. Default process metrics are being collected
await check('Process metrics (CPU / memory) are collected', async () => {
  const mem = scalar(await promQuery('max(mangaverse_process_resident_memory_bytes)'));
  const cpu = await promQuery('mangaverse_process_cpu_seconds_total');
  return { ok: mem > 0 && cpu.length > 0, detail: `memory ${(mem / 1048576).toFixed(1)} MiB, ${cpu.length} instance(s)` };
});

// 5. Generate known traffic and watch the counters move
const NOT_FOUND = Math.max(1, Math.round(REQUESTS / 10));
const before200 = scalar(await promQuery('sum(mangaverse_http_requests_total{status_code="200"})').catch(() => [])) || 0;
const before404 = scalar(await promQuery('sum(mangaverse_http_requests_total{status_code="404"})').catch(() => [])) || 0;

console.log(`\n...sending ${REQUESTS} requests (${NOT_FOUND} deliberate 404s) through ${APP}`);
let sent200 = 0;
for (let i = 0; i < REQUESTS - NOT_FOUND; i += 10) {
  const batch = Array.from({ length: Math.min(10, REQUESTS - NOT_FOUND - i) }, (_, j) =>
    fetch(`${APP}/api/manga?limit=5&page=${((i + j) % 3) + 1}`).then((r) => r.ok && sent200++)
  );
  await Promise.all(batch);
}
await Promise.all(Array.from({ length: NOT_FOUND }, () => fetch(`${APP}/api/manga/prometheus-test-missing`)));
console.log(`...waiting up to ${WAIT_S}s for Prometheus to scrape the new numbers\n`);

let after200 = before200;
let after404 = before404;
const deadline = Date.now() + WAIT_S * 1000;
while (Date.now() < deadline) {
  after200 = scalar(await promQuery('sum(mangaverse_http_requests_total{status_code="200"})')) || 0;
  after404 = scalar(await promQuery('sum(mangaverse_http_requests_total{status_code="404"})')) || 0;
  if (after200 - before200 >= sent200 && after404 - before404 >= NOT_FOUND) break;
  await sleep(3000);
}

record(
  'Request counter recorded the 200 responses',
  sent200 > 0 && after200 - before200 >= sent200, // sent200 > 0: never pass vacuously when the app is down
  `+${after200 - before200} seen, ${sent200} sent`
);
record(
  'Request counter recorded the 404 responses (error tracking works)',
  after404 - before404 >= NOT_FOUND,
  `+${after404 - before404} seen, ${NOT_FOUND} sent`
);

await check('Route label uses the route pattern (low cardinality)', async () => {
  const r = await promQuery('sum by (route) (mangaverse_http_requests_total{route="/api/manga/:id"})');
  const raw = await promQuery('count(mangaverse_http_requests_total{route=~".*prometheus-test-missing.*"})');
  return { ok: r.length === 1 && raw.length === 0, detail: 'route="/api/manga/:id", raw ids never used as labels' };
});

await check('p95 latency can be computed from the histogram', async () => {
  const p95 = scalar(
    await promQuery('histogram_quantile(0.95, sum by (le) (rate(mangaverse_http_request_duration_seconds_bucket[5m])))')
  );
  return { ok: Number.isFinite(p95) && p95 > 0, detail: `${(p95 * 1000).toFixed(1)} ms` };
});

await check('Request rate is visible (rate over 1m)', async () => {
  const rps = scalar(await promQuery('sum(rate(mangaverse_http_requests_total[1m]))'));
  return { ok: rps > 0, detail: `${rps.toFixed(2)} req/s` };
});

const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} checks passed`);
if (!failed) {
  console.log(`\nOpen these for screenshots:
  ${PROM}/targets                      (backend target UP)
  ${PROM}/alerts                       (alert rules loaded)
  ${PROM}/graph?g0.expr=${encodeURIComponent('sum by (status_code) (rate(mangaverse_http_requests_total[1m]))')}&g0.tab=0&g0.range_input=15m`);
}
process.exit(failed ? 1 : 0);
