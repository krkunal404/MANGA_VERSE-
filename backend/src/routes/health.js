const express = require('express');
const { isDBConnected } = require('../db');
const config = require('../config');

const router = express.Router();

// Liveness: "is the Node process alive?" Never depends on the DB, otherwise a
// DB outage would make Kubernetes restart every healthy backend pod.
router.get('/live', (req, res) => {
  res.json({ status: 'ok' });
});

// Readiness: "can this pod serve traffic?" Requires a DB connection.
router.get('/ready', (req, res) => {
  const ready = isDBConnected();
  res.status(ready ? 200 : 503).json({ status: ready ? 'ready' : 'not ready' });
});

// Human-friendly summary.
router.get('/', (req, res) => {
  const db = isDBConnected() ? 'connected' : 'disconnected';
  res.status(db === 'connected' ? 200 : 503).json({
    status: db === 'connected' ? 'ok' : 'degraded',
    db,
    version: config.appVersion,
    uptimeSeconds: Math.round(process.uptime()),
  });
});

module.exports = router;
