// Prometheus metrics for the Express API (scraped from GET /metrics).
// All metric names are prefixed with "mangaverse_" so they never clash with
// metrics from other components (Grafana, Prometheus, Kubernetes, ...).
const client = require('prom-client');

const register = new client.Registry();
register.setDefaultLabels({ app: 'mangaverse-backend' });

// CPU, memory, event-loop lag, GC, open handles, ...
client.collectDefaultMetrics({ register, prefix: 'mangaverse_' });

const httpRequestsTotal = new client.Counter({
  name: 'mangaverse_http_requests_total',
  help: 'Total number of HTTP requests',
  labelNames: ['method', 'route', 'status_code'],
  registers: [register],
});

const httpRequestDuration = new client.Histogram({
  name: 'mangaverse_http_request_duration_seconds',
  help: 'HTTP request latency in seconds',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
  registers: [register],
});

// Express middleware: time every request and record it when the response ends.
// The "route" label uses the route *pattern* (e.g. /api/manga/:id), not the raw
// URL, to keep label cardinality low.
function metricsMiddleware(req, res, next) {
  const end = httpRequestDuration.startTimer();
  res.on('finish', () => {
    const route = req.route ? `${req.baseUrl}${req.route.path}` : 'unmatched';
    const labels = { method: req.method, route, status_code: String(res.statusCode) };
    httpRequestsTotal.inc(labels);
    end(labels);
  });
  next();
}

module.exports = { register, metricsMiddleware };
