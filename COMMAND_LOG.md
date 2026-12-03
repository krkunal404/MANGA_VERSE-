# Command log

Status key: `NOT STARTED` · `RUNNING` · `DONE` · `BLOCKED`.
No secret values are recorded here.

Commands marked **DONE (agent)** were run by the coding agent on this machine
on 2026-12-02 (Windows 11, Git Bash/PowerShell), and the actual output is
summarised. Everything else is for you to run. Update the status and result
columns as you go.

## Phase 0: Environment

| ID | Command | Run from | Purpose | Expected | Status | Actual result / notes |
|---|---|---|---|---|---|---|
| CMD-001 | `git --version` | any | Check Git | version printed | DONE (agent) | git 2.50.0.windows.2 |
| CMD-002 | `node --version` | any | Check Node | ≥ v20.12 | DONE (agent) | v24.21.0 |
| CMD-003 | `npm --version` | any | Check npm | version printed | DONE (agent) | 11.19.0 |
| CMD-004 | `docker --version` | any | Check Docker CLI | version printed | DONE (agent) | 29.9.3, daemon running |
| CMD-005 | `docker compose version` | any | Check Compose | version printed | DONE (agent) | v5.7.1 |
| CMD-006 | `java -version` | any | Check Java | version printed | DONE (agent) | Java 27 (not needed: Jenkins runs in Docker) |
| CMD-007 | `kubectl version --client` | any | Check kubectl | client version | DONE (agent) | installed |
| CMD-008 | `minikube version` | any | Check Minikube | version printed | DONE (agent) | not installed. **Decision (user): use Docker Desktop Kubernetes instead** |
| CMD-009 | `kubectl config current-context; kubectl get nodes` | any | Check Docker Desktop cluster | `docker-desktop`, node Ready | DONE (agent) | `desktop-control-plane` Ready, v1.36.4, default StorageClass `standard` |
| CMD-010 | `helm version` | any | Check Helm | v3.x | DONE (agent) | installed |

## Phase 1: Application

| ID | Command | Run from | Purpose | Expected | Status | Actual result / notes |
|---|---|---|---|---|---|---|
| CMD-020 | `npm install` | `backend/` | Install API deps | 0 vulnerabilities | DONE (agent) | found 0 vulnerabilities |
| CMD-021 | `npm test` | `backend/` | Run API tests | 28 passed | DONE (agent) | First run: 26/28, two SVG tests read `res.text` (undefined for images). Fixed the tests to read `res.body`. Re-run: **28 passed, 28 total** |
| CMD-022 | `npm install` | `frontend/` | Install SPA deps | no errors | DONE (agent) | ok (npm warns esbuild install script not in allowScripts; build still works) |
| CMD-023 | `npm run lint` | `frontend/` | ESLint | no output | DONE (agent) | clean |
| CMD-024 | `npm run build` | `frontend/` | Production build | `dist/` created | DONE (agent) | built in 0.7 s, JS 182 kB (59 kB gzip) |

## Phase 2: Docker

| ID | Command | Run from | Purpose | Expected | Status | Actual result / notes |
|---|---|---|---|---|---|---|
| CMD-030 | `Copy-Item .env.example .env` (then edit) | repo root | Local secrets | `.env` exists | DONE (agent) | agent generated `.env` with random passwords (git-ignored). Read the Grafana password from it |
| CMD-031 | `docker compose --profile monitoring up -d --build` | repo root | Build & start stack | 5 containers up, mongo/backend/frontend healthy | DONE (agent) | all started; backend log `seeded 12 manga and 50 chapters` |
| CMD-032 | `curl http://localhost:8080/api/health` | any | API via Nginx | `{"status":"ok","db":"connected"…}` | DONE (agent) | ok |
| CMD-033 | `docker compose exec backend id` / `exec frontend id` | repo root | Verify non-root | uid 1000 / 101 | DONE (agent) | node(1000), nginx(101) |
| CMD-034 | `node scripts/load-test.mjs --duration 20 --concurrency 8` | repo root | Load + metrics | requests succeed | DONE (agent) | 10,060 req (503 req/s), p95 25 ms, 0 network errors; Prometheus showed 200/400/404 rates; Grafana dashboard provisioned |

## Phase 3: Jenkins (you)

| ID | Command | Run from | Purpose | Expected | Status | Actual result / notes |
|---|---|---|---|---|---|---|
| CMD-040 | `git init` … `git push -u origin main` (see docs/JENKINS.md §1) | repo root | Publish code | repo on GitHub, no `.env` | NOT STARTED | |
| CMD-041 | `docker compose -f jenkins/docker-compose.jenkins.yml up -d --build` | repo root | Start Jenkins | container up, UI on :8081 | NOT STARTED | |
| CMD-042 | `…exec jenkins cat /var/jenkins_home/secrets/initialAdminPassword` | repo root | Unlock Jenkins | password printed | NOT STARTED | |
| CMD-043 | `powershell -ExecutionPolicy Bypass -File jenkins\make-kubeconfig.ps1` | repo root | Kubeconfig for Jenkins | file written to %USERPROFILE% | DONE (agent, test only) | verified `kubectl get deploy` works from inside a Linux container with it; file deleted. You: run again, upload as `kubeconfig-k8s`, delete |
| CMD-044 | Jenkins → Build Now | Jenkins UI | First pipeline run | all stages green | NOT STARTED | |

## Phase 4: Kubernetes (Docker Desktop)

| ID | Command | Run from | Purpose | Expected | Status | Actual result / notes |
|---|---|---|---|---|---|---|
| CMD-050 | `kubectl apply -f kubernetes/00-namespace.yaml` + `kubectl create secret …` (docs/KUBERNETES.md §3) | repo root | Namespace + Secret | `secret/mangaverse-secrets created` | DONE (agent) | random password generated in-shell, not stored anywhere |
| CMD-051 | `kubectl apply -k kubernetes/` | repo root | Deploy app | resources created | DONE (agent) | cluster used the local `:local` images directly |
| CMD-052 | `kubectl -n mangaverse get pods` | any | Check pods | 5 pods 1/1, 0 restarts | DONE (agent) | **1st attempt: both backend pods restarted once** (exit 137). The API only started listening after MongoDB connected, so the liveness probe failed during Mongo's ~30 s startup. Fixed in `backend/src/server.js` (listen first, connect in background; readiness gates traffic). Also fixed a race where 2 replicas seed an empty DB at once (`seed.js` + new test, 29/29 pass). **2nd attempt (fresh namespace, image `mangaverse-backend:fix1`): 0 restarts**; log shows the seed race handled |
| CMD-053 | `kubectl -n mangaverse port-forward svc/frontend 8090:80` | any | Open site | http://localhost:8090 works | DONE (agent) | `/api/health` ok, 12 manga / 50 chapters in Mongo. NodePort 30080 is not reachable on Docker Desktop, so port-forward is used. 1st try returned 502 for a few seconds right after pods became ready, then fine |
| CMD-054 | `node scripts/load-test.mjs --url http://localhost:8090 --duration 10 --concurrency 5` | repo root | Traffic through K8s | no network errors | DONE (agent) | 1,058 req, 0 network errors, p95 109 ms |
| CMD-055 | `kubectl -n mangaverse delete pod <backend-pod>` while sending requests | any | Self-healing | replacement pod, no failed requests | DONE (agent) | new pod Ready in seconds; 8/8 requests during deletion returned 200 |

## UI redesign + real catalog (2026-12-03)

| ID | Command | Purpose | Status | Actual result / notes |
|---|---|---|---|---|
| CMD-080 | `curl https://api.jikan.moe/v4/manga/2` | Real manga metadata | BLOCKED | Jikan timed out (15 s and 40 s). Switched to MangaDex API |
| CMD-081 | MangaDex `/manga?title=…` lookups matched by MAL id | Metadata + cover filenames | DONE (agent) | 13 titles matched (Monster skipped: no reliable match). Covers reviewed visually |
| CMD-082 | `npm test` (backend) | Tests | DONE (agent) | 37/37 pass (new: origin filter, cover proxy + cache + SSRF allow-list, seed versioning) |
| CMD-083 | `npm run lint && npm run build` (frontend) | Lint/build | DONE (agent) | clean; fonts self-hosted (~33 kB woff2) |
| CMD-084 | `docker compose --profile monitoring up -d --build` | Deploy to Compose | DONE (agent) | `seeded version 3: 25 manga and 89 chapters`; screenshots at 1440px and 500px reviewed |
| CMD-085 | `kubectl -n mangaverse set image … :ui-v3` | Deploy to K8s | DONE (agent) | rollout OK, 0 restarts; one pod reseeded and the other skipped; covers load in-cluster (200 image/jpeg) |

## Slow / blank manga page investigation (2026-12-03)

| ID | Command | Purpose | Status | Actual result / notes |
|---|---|---|---|---|
| CMD-090 | `docker compose logs frontend` | Find user's failed requests | DONE (agent) | `/api/manga/berserk` returned **499** (browser gave up) at 18:49:20 and 18:50:22, the moments the agent was recreating the frontend container. Root cause: requests caught during a redeploy |
| CMD-091 | cold cover timing (13 covers, 6 parallel) | Rule out covers | DONE (agent) | 1.2 s total, API 24 ms during cold covers, so covers were not the cause |
| CMD-092 | fixes: 10 s API timeout + retry, ErrorBoundary, `Cache-Control: no-cache` for index.html, cover failure cache (5 min) + startup warm-up | Hardening | DONE (agent) | tests 39/39; `warmed 13/13 catalog covers in 849ms`; with backend stopped the page shows an error + "Try again" instead of blank |
| CMD-093 | `kubectl -n mangaverse set image … :ui-v4` | Deploy to K8s | DONE (agent) | rollout OK, 0 restarts |

## Blank page when clicking between pages (2026-12-03)

| ID | Command | Purpose | Status | Actual result / notes |
|---|---|---|---|---|
| CMD-094 | nginx log of the user's browser | Find pattern | DONE (agent) | every in-app click: API request 499 (cancelled by the browser); reload worked |
| CMD-095 | `node cdp.mjs` (drives Edge via DevTools Protocol and clicks like a user) | Reproduce | DONE (agent) | `TypeError: n is not a function` on first click; whole React tree unmounted |
| CMD-096 | probe `window.scrollTo(0,0)` in Edge 158 | Root cause | DONE (agent) | returns a **Promise**. `useEffect(() => window.scrollTo(0,0))` handed React a Promise as its cleanup function, and React crashed calling it on the next navigation. Earlier checks only loaded pages by URL, so they never navigated |
| CMD-097 | fix effect bodies in `App.jsx` and `Browse.jsx`, rebuild, rerun click-through | Verify | DONE (agent) | 10-step click-through with 0 exceptions; deployed to Compose and K8s (`frontend:ui-v5`) |

## Pre-deployment audit (2026-12-03)

| ID | Command | Purpose | Status | Actual result / notes |
|---|---|---|---|---|
| CMD-100 | temp git index (`--git-dir` in scratchpad) + `ls-files` | What a commit would contain | DONE (agent) | 89 files; `.env`, kubeconfigs, `node_modules`, `dist` excluded by `.gitignore` |
| CMD-101 | `gitleaks dir` on those 89 files + grep for real `.env` values | Secret scan | DONE (agent) | **no leaks found**; real passwords appear in no committed file |
| CMD-102 | inspect images, image history, JS bundle, API responses, Compose + K8s logs | Runtime leaks | DONE (agent) | clean (backend `.npmrc` is npm's empty built-in file) |
| CMD-103 | `npm audit` | Vulnerabilities | DONE (agent) | **found 2 in react-router 6 (high: open redirect, runs in the browser)**. Upgraded to react-router-dom 7.18.7, now 0 / 0 |
| CMD-104 | K8s pod restart counts after a Docker restart | Resilience | DONE (agent) | **frontend restarted 6x: nginx `host not found in upstream`** (resolved backend DNS only at startup). Fixed with runtime `resolver` + variable `proxy_pass`; verified frontend starts with backend scaled to 0, 0 restarts |
| CMD-105 | CDP width measurement | Layout | DONE (agent) | **home page 2483 px wide in a 1425 px window** (sideways scroll; Top 5 cut off). Fixed with `grid-template-columns: minmax(0,1fr)`; now equals viewport at 1440 and 500 px |
| CMD-106 | final: tests, audits, 10-step click-through on Compose and K8s (`frontend:ui-v7`) | Verify | DONE (agent) | 39/39 tests, 0 vulnerabilities, 0 JS errors, navbar on every page |

## Prometheus test (2026-12-03)

| ID | Command | Purpose | Status | Actual result / notes |
|---|---|---|---|---|
| CMD-110 | `curl localhost:9090/api/v1/targets` / `rules` | Prometheus state | DONE (agent) | backend target up; 3 MangaVerse rules loaded |
| CMD-111 | `node scripts/test-prometheus.mjs` | New end-to-end monitoring test | DONE (agent) | **9/9 passed**: +182 200s and +20 404s recorded, p95 8.4 ms, 4.6 req/s |
| CMD-112 | same, with `docker compose stop backend` | Prove the test can fail | DONE (agent) | 4/9, **exit code 1**, `lookup backend ... no such host`. Found and fixed a vacuous pass (0 sent = 0 seen) |
| CMD-113 | `node scripts/load-test.mjs --duration 120 --concurrency 6` | Traffic for screenshots | DONE (agent) | 0 network errors, p95 18.3 ms. Re-run of test-prometheus afterwards: **9/9 passed** (306.9 req/s visible in Prometheus) |

## Zero-setup Jenkins (2026-12-03)

| ID | Command | Purpose | Status | Actual result / notes |
|---|---|---|---|---|
| CMD-120 | `gitleaks` + pattern search over every file in backend/ and frontend/ | Secret scan (user request) | DONE (agent) | no leaks; only `.env.example` templates with `change-me` |
| CMD-121 | stronger `.gitignore` + `.dockerignore`; `git check-ignore` on 15 test paths | Block future secrets | DONE (agent) | all 15 blocked (env files, keys, .npmrc, k8s secrets, credentials json); 4 templates still tracked |
| CMD-122 | `docker compose --profile cicd up -d --build` | Start self-configuring Jenkins | DONE (agent) | login from `.env` works, anonymous gets 403, job created by JCasC, kubeconfig generated, kubectl works |
| CMD-123 | Build Now (via API) | First pipeline run | DONE (agent) | **SUCCESS in 92 s**: 39/39 tests, images `1-3b1eccc` deployed, smoke test passed, no secrets in the log |

## Phase 5: Monitoring (you)

| ID | Command | Run from | Purpose | Expected | Status | Actual result / notes |
|---|---|---|---|---|---|---|
| CMD-060 | `helm repo add prometheus-community …; helm repo update` | any | Add chart repo | "Update Complete" | NOT STARTED | |
| CMD-061 | `kubectl -n monitoring create secret generic grafana-admin …` | any | Grafana login | secret created | NOT STARTED | |
| CMD-062 | `helm upgrade --install monitoring … -f monitoring/k8s/kube-prometheus-stack-values.yaml` | repo root | Install stack | STATUS: deployed | NOT STARTED | |
| CMD-063 | `kubectl apply -f monitoring/k8s/servicemonitor.yaml` (+ rules, dashboard configmap) | repo root | Scrape app | backend target 2/2 up | NOT STARTED | |
| CMD-064 | `node scripts/load-test.mjs --url http://localhost:8090 …` | repo root | Traffic for Grafana | graphs move | NOT STARTED | |

## Phase 6: Demos (you), see docs/DEMOS.md

| ID | Command | Purpose | Status | Actual result / notes |
|---|---|---|---|---|
| CMD-070 | `kubectl -n mangaverse delete pod <backend-pod>` | Self-healing | NOT STARTED | |
| CMD-071 | push failing test | Pipeline blocks deploy | NOT STARTED | |
| CMD-072 | push visible change | New version deployed | NOT STARTED | |
| CMD-073 | `kubectl -n mangaverse rollout undo deployment/frontend` | Rollback | NOT STARTED | |
