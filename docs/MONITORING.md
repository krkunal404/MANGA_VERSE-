# Monitoring guide (Prometheus + Grafana)

## What the backend exposes

`GET /metrics` (prom-client) on every backend pod:

| Metric | Type | Meaning |
|---|---|---|
| `mangaverse_http_requests_total{method,route,status_code}` | counter | Requests served. `route` is the pattern, e.g. `/api/manga/:id` |
| `mangaverse_http_request_duration_seconds_bucket{…}` | histogram | Latency distribution, used for p50/p95/p99 |
| `mangaverse_process_cpu_seconds_total` | counter | CPU time used by the Node process |
| `mangaverse_process_resident_memory_bytes` | gauge | RAM used |
| `mangaverse_nodejs_eventloop_lag_p99_seconds` | gauge | How long callbacks wait; high values mean the process is overloaded |
| `up` (added by Prometheus) | gauge | 1 if the scrape succeeded |

## Option 1: Docker Compose (fastest)

```powershell
docker compose --profile monitoring up -d --build
```

- Prometheus: http://localhost:9090 → *Status → Targets* shows `mangaverse-backend` **UP**
- Grafana: http://localhost:3000 (login from `.env`) → *Dashboards → MangaVerse → MangaVerse Overview*

The data source and dashboard are provisioned automatically from
`monitoring/grafana/`.

## Option 2: Kubernetes with Helm (kube-prometheus-stack)

The chart installs Prometheus, Grafana, Alertmanager, node-exporter
(node CPU/memory) and kube-state-metrics (pod status and restarts).

```powershell
helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
helm repo update

kubectl create namespace monitoring
$gpw = -join ((48..57)+(65..90)+(97..122) | Get-Random -Count 20 | ForEach-Object {[char]$_})
kubectl -n monitoring create secret generic grafana-admin `
  --from-literal=admin-user=admin --from-literal=admin-password=$gpw
Write-Host "Grafana password: $gpw"      # save it in your password manager
Remove-Variable gpw

helm upgrade --install monitoring prometheus-community/kube-prometheus-stack `
  -n monitoring -f monitoring/k8s/kube-prometheus-stack-values.yaml
kubectl -n monitoring get pods -w          # wait until all Running (2-4 minutes)
```

Tell Prometheus to scrape MangaVerse, add alerts, and load the dashboard:

```powershell
kubectl apply -f monitoring/k8s/servicemonitor.yaml
kubectl apply -f monitoring/k8s/prometheus-rules.yaml
kubectl -n monitoring create configmap mangaverse-dashboard `
  --from-file=mangaverse.json=monitoring/grafana/dashboards/mangaverse.json
kubectl -n monitoring label configmap mangaverse-dashboard grafana_dashboard=1
```

Open the UIs (keep each command running in its own terminal):

```powershell
kubectl -n monitoring port-forward svc/monitoring-grafana 3001:80                 # http://localhost:3001
kubectl -n monitoring port-forward svc/monitoring-kube-prometheus-prometheus 9091:9090   # http://localhost:9091
```

Check:
- Prometheus → *Status → Targets*: `serviceMonitor/mangaverse/mangaverse-backend/0` shows **2/2 up**
- Prometheus → *Alerts*: the `mangaverse` rules are loaded
- Grafana → *Dashboards → MangaVerse Overview*. The Prometheus data source is already configured by the chart. To add one by hand elsewhere: *Connections → Data sources → Prometheus*, URL `http://monitoring-kube-prometheus-prometheus.monitoring:9090`.

## Dashboard plan ("MangaVerse Overview")

| Panel | PromQL (simplified) | Healthy looks like |
|---|---|---|
| Healthy backend instances | `count(up{job=~"mangaverse-backend\|backend"} == 1)` | 2 in K8s (1 in Compose), green |
| Requests / second | `sum(rate(mangaverse_http_requests_total[1m]))` | Follows traffic; near 0 when idle |
| 5xx error rate | `sum(rate(…{status_code=~"5.."}[5m])) / sum(rate(…[5m]))` | 0%. Above 1% investigate; above 5% the alert fires |
| p95 latency | `histogram_quantile(0.95, sum by (le)(rate(…_bucket[5m])))` | Well under 100 ms locally; above 500 ms the alert fires |
| Request rate by route | `sum by (route)(rate(…[1m]))` | Shows which endpoints are busiest |
| Responses by status code | `sum by (status_code)(rate(…[1m]))` | Mostly 200; some 4xx are normal (bad input) |
| Latency p50/p95/p99 | three `histogram_quantile` queries | Lines close together; a rising p99 indicates spikes |
| Event loop lag | `mangaverse_nodejs_eventloop_lag_p99_seconds` | Under about 50 ms |
| CPU | `rate(mangaverse_process_cpu_seconds_total[1m])` | Below the 0.5-core limit |
| Memory | `mangaverse_process_resident_memory_bytes` | Flat; steady growth means a leak (limit 256 Mi) |
| Ready pods (K8s) | `kube_pod_status_ready{namespace="mangaverse",condition="true"}` | All READY |
| Container restarts (K8s) | `kube_pod_container_status_restarts_total` | Flat. Steps up after the self-healing demo |

The chart also ships many ready-made dashboards, for example
*Kubernetes / Compute Resources / Namespace (Pods)*. Select namespace
`mangaverse` to see container CPU and memory against requests and limits.

## Automated monitoring test

[scripts/test-prometheus.mjs](../scripts/test-prometheus.mjs) checks that
Prometheus really collects MangaVerse metrics, not just that `/metrics`
exists. It sends known traffic (including deliberate 404s) and waits for
Prometheus to record exactly that traffic.

```powershell
node scripts/test-prometheus.mjs                       # Docker Compose
node scripts/test-prometheus.mjs --app http://localhost:8090 --prom http://localhost:9091   # Kubernetes (port-forwards)
```

| # | Check | Proves |
|---|---|---|
| 1 | Prometheus is ready | the server is up |
| 2 | Backend scrape target is UP | Prometheus can reach `/metrics` |
| 3 | Alert rules are loaded | `alert-rules.yml` / PrometheusRule was picked up |
| 4 | Process metrics collected | CPU and memory graphs will have data |
| 5–6 | 200 and 404 counters increase by what was sent | request and error tracking work end to end |
| 7 | `route` label is the pattern `/api/manga/:id` | no label-cardinality explosion |
| 8 | p95 latency computable | the histogram buckets work |
| 9 | request rate > 0 | the dashboard's rate panels will move |

Exit code `0` means everything passed and `1` means something failed, so it
can run in CI. Verified result (2026-12-03): **9/9 passed**. With the backend
stopped it correctly failed: 4/9, exit code 1, target error `no such host`.

### Screenshots for the report

1. `node scripts/load-test.mjs --duration 120` (so the graphs have a curve)
2. `node scripts/test-prometheus.mjs`: the terminal showing **9/9 checks passed**
3. http://localhost:9090/targets: `mangaverse-backend` **UP**
4. http://localhost:9090/alerts: three MangaVerse rules (green = inactive = healthy)
5. http://localhost:9090/graph with `sum by (status_code) (rate(mangaverse_http_requests_total[1m]))`, *Graph* tab, range 15m
6. Same with `histogram_quantile(0.95, sum by (le) (rate(mangaverse_http_request_duration_seconds_bucket[1m])))` (p95 latency)
7. Grafana http://localhost:3000 → *MangaVerse Overview*
8. Optional failure demo: `docker compose stop backend`, wait about 1–2 minutes, then */alerts* shows **MangaVerseBackendDown** turning *pending* then *firing* (red). Run `docker compose start backend` afterwards.

## Load test: see the metrics move

```powershell
# Compose:
node scripts/load-test.mjs --duration 120 --concurrency 20
# Kubernetes (with "kubectl -n mangaverse port-forward svc/frontend 8090:80" running):
node scripts/load-test.mjs --url http://localhost:8090 --duration 120 --concurrency 20
```

About 10% of the requests are deliberate 400s and 404s. In Grafana (time
range: last 15 minutes) you should see requests/second jump from about 0 to
hundreds, 4xx appear in *Responses by status code*, latency and CPU rise,
and everything settle once the test ends. Sample result from this project's
Compose run: 10,060 requests in 20 s (503 req/s), p95 25 ms, 0 network
errors.

## Alerts

Defined in `monitoring/prometheus/alert-rules.yml` (Compose) and
`monitoring/k8s/prometheus-rules.yaml` (Kubernetes):

- **MangaVerseBackendDown**: no backend scraped for 1 minute
- **MangaVerseHighErrorRate**: more than 5% 5xx responses for 5 minutes
- **MangaVerseSlowResponses**: p95 above 500 ms for 5 minutes
- **MangaVersePodRestarting** (K8s): more than 3 restarts in 15 minutes

View them under Prometheus → *Alerts*. Routing alerts to email or Slack is
configured in Alertmanager and is out of scope for this project.
