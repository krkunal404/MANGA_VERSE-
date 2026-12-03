# MangaVerse

A dark-themed manga discovery and reading website, built as an end-to-end
DevOps mini project: **React + Express + MongoDB**, containerised with
**Docker**, shipped by a **Jenkins** CI/CD pipeline (zero-setup, runs in Docker Compose) to a
**Kubernetes** cluster (Docker Desktop), and observed with **Prometheus + Grafana**.

The library mixes **13 real, published manga** (Berserk, One Piece, Vagabond,
Vinland Saga and more) with **12 MangaVerse Originals**:

- **Real titles:** facts come from the public MangaDex API, and the summaries
  were written for this project. Their official covers are fetched from
  MangaDex by the backend at runtime, cached and credited. They are not stored
  in git.
- **No real chapters are hosted.** Reader pages for real titles are clearly
  labelled placeholder art.
- **Originals:** stories and artwork (generated SVG) were made for this demo.

| Doc | What it covers |
|---|---|
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Diagrams, request flow, design decisions |
| [docs/JENKINS.md](docs/JENKINS.md) | Zero-setup Jenkins: start, log in, run the pipeline, optional Docker Hub/GitHub |
| [docs/KUBERNETES.md](docs/KUBERNETES.md) | Docker Desktop Kubernetes, manifests, deploy, update, rollback |
| [docs/MONITORING.md](docs/MONITORING.md) | Prometheus, Grafana, dashboard, load test |
| [docs/DEMOS.md](docs/DEMOS.md) | Failure/recovery demos + final acceptance checklist |
| [docs/VIVA.md](docs/VIVA.md) | Short presentation script and likely viva questions |
| [COMMAND_LOG.md](COMMAND_LOG.md) | Every command run, with results |
| [PROJECT_STATUS.md](PROJECT_STATUS.md) | What is done, what is next, decisions |

---

## Features

- **Home**: switchable spotlight hero, bookshelf rows (Trending, Recently updated, Originals), Top 5 ranking, genre strip
- **Browse** – search (title/author), genre chips, status filter, sorting, pagination (all kept in the URL)
- **Manga details**: "What it's about" synopsis, themes, information panel (author, artist, years, magazine, volumes), chapter list, "More like this" shelf
- **Reader** – vertical page strip, previous/next chapter, chapter jump menu, ← / → keyboard shortcuts
- Loading skeletons, empty states, error states with retry, 404 page
- REST API with input validation, JSON errors, health probes and Prometheus metrics

## Tech stack

| Layer | Choice | Why |
|---|---|---|
| Frontend | React 18 + Vite 6, React Router | Fast dev server, simple static production build |
| Styling | Plain CSS with custom properties ("Ink & Spine" design: 3D CSS books, halftone texture, hanko-seal accent) | No extra tooling; whole theme readable in one file ([styles.css](frontend/src/styles.css)) |
| Fonts | Bebas Neue + Zen Kaku Gothic New (OFL, self-hosted via @fontsource) | No external font requests |
| Backend | Node.js 22 + Express 4 + Mongoose 8 | Small, well-known REST stack |
| Database | MongoDB 7 | Document model fits manga/chapter data |
| Metrics | prom-client | Standard Prometheus client for Node |
| Web server | Nginx (unprivileged) | Serves the SPA and proxies `/api` to the backend |
| Containers | Docker, Docker Compose | One-command local stack |
| CI/CD | Jenkins (Jenkinsfile) | Required by the brief; pipeline-as-code |
| Registry | Docker Hub | Free public image hosting |
| Orchestration | Kubernetes in Docker Desktop | Local single-node cluster, no extra install, uses local images |
| Monitoring | Prometheus + Grafana (kube-prometheus-stack via Helm) | Industry-standard metrics + dashboards |

## Repository layout

```
manga_verse/
├── backend/                 Express API
│   ├── src/
│   │   ├── app.js           Express app (routes, metrics, errors)
│   │   ├── server.js        Startup: DB connect + retry, seed, graceful shutdown
│   │   ├── config.js        All env-based settings
│   │   ├── metrics.js       prom-client counters/histograms + middleware
│   │   ├── validation.js    Query/ID validation
│   │   ├── models/          Manga, Chapter (Mongoose)
│   │   ├── routes/          manga, chapters, genres, health, assets
│   │   ├── assets/svg.js    Generates original cover/page artwork
│   │   └── seed/            Sample data + seed script
│   ├── tests/api.test.js    39 API tests (Jest + Supertest + in-memory MongoDB)
│   └── Dockerfile
├── frontend/                React + Vite SPA
│   ├── src/{pages,components,hooks}
│   ├── nginx/default.conf.template
│   └── Dockerfile           multi-stage: node build -> nginx-unprivileged
├── kubernetes/              Namespace, ConfigMap, Secret example, Mongo StatefulSet,
│                            backend/frontend Deployments+Services, Ingress, kustomization
├── monitoring/
│   ├── prometheus/          Compose Prometheus config + alert rules
│   ├── grafana/             Provisioning + "MangaVerse Overview" dashboard JSON
│   └── k8s/                 Helm values, ServiceMonitor, PrometheusRule
├── jenkins/                 Self-configuring Jenkins: image, plugins, casc.yaml (job + admin), entrypoint
├── scripts/load-test.mjs    Dependency-free load generator
├── docs/                    Guides (see table above)
├── Jenkinsfile
├── docker-compose.yml
└── .env.example
```

> **Change from the suggested structure:** Each Dockerfile lives next to the
> code it builds (`backend/Dockerfile`, `frontend/Dockerfile`), not in a
> separate `docker/` folder. Each build context then holds everything it
> needs, and its `.dockerignore` sits beside it.

---

## 1. Prerequisites (Windows)

| Tool | Check | Needed for |
|---|---|---|
| Git | `git --version` | everything |
| Node.js 20.12+ (22 LTS recommended) | `node --version` | local dev, tests |
| Docker Desktop | `docker --version`, `docker compose version` | containers, Kubernetes (Settings → Kubernetes → Enable), Jenkins |
| kubectl | `kubectl version --client` | Kubernetes |
| Helm 3 | `helm version` | Prometheus/Grafana install |
| Java | not needed on the host: Jenkins runs in Docker | |

Install the missing ones (PowerShell):

```powershell
winget install -e --id Helm.Helm
winget install -e --id Kubernetes.kubectl
```

Recommended Docker Desktop resources: **4 CPUs, 8 GB RAM** (Kubernetes +
monitoring + Jenkins together are memory-hungry).

## 2. Configuration & secrets

```powershell
Copy-Item .env.example .env      # then edit .env and replace every "change-me"
```

| Variable | Used by | Secret? |
|---|---|---|
| `MONGO_ROOT_USERNAME`, `MONGO_ROOT_PASSWORD` | Compose MongoDB + backend | password: **yes** |
| `GRAFANA_ADMIN_USER`, `GRAFANA_ADMIN_PASSWORD` | Compose Grafana | password: **yes** |
| `JENKINS_ADMIN_USER`, `JENKINS_ADMIN_PASSWORD` | Compose Jenkins (profile `cicd`) | password: **yes** |
| `PORT` (5000) | backend | no |
| `MONGO_URI` | backend | **yes** (contains password) |
| `SEED_ON_START` (true) | backend: seed sample data if DB empty | no |
| `CORS_ORIGINS` | backend: extra allowed origins (normally empty) | no |
| `APP_VERSION` | backend: shown in `/api/health` (set by Jenkins) | no |
| `BACKEND_URL` | frontend Nginx: where to proxy `/api` | no |
| `VITE_DEV_BACKEND_URL` | Vite dev proxy target | no |

`.env`, kubeconfigs and real Secret files are in `.gitignore`. In
Kubernetes, secrets live in the `mangaverse-secrets` Secret and in Jenkins
the Jenkins admin password comes from `.env`.

## 3. Run with Docker Compose (quickest)

```powershell
docker compose up -d --build                      # app only
docker compose --profile monitoring up -d --build # app + Prometheus + Grafana
docker compose ps                                  # all services "healthy"/"Up"
```

| URL | What |
|---|---|
| http://localhost:8080 | MangaVerse website (Nginx) |
| http://localhost:5000/api/health | API directly |
| http://localhost:5000/metrics | Prometheus metrics |
| http://localhost:9090 | Prometheus (monitoring profile) |
| http://localhost:3000 | Grafana, login from `.env` (monitoring profile) |
| http://localhost:8081 | Jenkins, login from `.env` (cicd profile) |

How the pieces connect: all services share the `mangaverse` bridge network
and find each other by service name (`mongo`, `backend`). MongoDB data is
stored in the named volume `mongo-data`, so it survives
`docker compose down`. Only `docker compose down -v` deletes it.

Stop: `docker compose --profile monitoring down`.

## 4. Run locally without containers (development)

```powershell
docker compose up -d mongo                         # just the database
Copy-Item backend\.env.example backend\.env        # set the same password as in .env
cd backend;  npm install; npm run dev              # API on :5000 (auto-restart)
# second terminal
cd frontend; npm install; npm run dev              # site on http://localhost:5173
```

Vite proxies `/api` to `http://localhost:5000`. Reseed the data at any time with `npm run seed:reset`.

## 5. API

| Method & path | Description |
|---|---|
| `GET /api/health` | Summary: `{status, db, version, uptimeSeconds}` (503 if DB down) |
| `GET /api/health/live` | Liveness probe: process alive |
| `GET /api/health/ready` | Readiness probe: DB connected |
| `GET /api/manga` | List. Query: `search`, `genre`, `status`, `origin` (`catalog` or `original`), `featured`, `sort` (`popular`\|`rating`\|`updated`\|`title`), `page`, `limit` (≤50) |
| `GET /api/manga/:id` | One manga by slug or ObjectId |
| `GET /api/manga/:id/chapters` | Chapter list (no page images) |
| `GET /api/chapters/:id` | Chapter with page URLs + `prevChapterId` / `nextChapterId` |
| `GET /api/genres` | `[{name, count}]` |
| `GET /api/assets/covers/:slug.svg` | Generated cover art |
| `GET /api/assets/remote-covers/:slug` | Official cover of a real title, proxied and cached from MangaDex (allow-listed host only; falls back to the SVG) |
| `GET /api/assets/pages/:slug/:chapter/:page.svg` | Generated page art |
| `GET /metrics` | Prometheus metrics |

Invalid input returns `400 {error, message}` and unknown resources return
`404`. Errors returned as 500 never include internal details.

## 6. Tests

```powershell
cd backend;  npm test                  # 39 Jest/Supertest tests, in-memory MongoDB (no setup needed)
cd frontend; npm run lint; npm run build
```

The first backend test run downloads a MongoDB binary (~100 MB) once.

## 7. CI/CD, Kubernetes, Monitoring

Follow these guides in order:

1. [docs/KUBERNETES.md](docs/KUBERNETES.md): enable Kubernetes and deploy manually once
2. [docs/JENKINS.md](docs/JENKINS.md): `docker compose --profile cicd up -d --build`, log in at http://localhost:8081 and click **Build Now**
3. [docs/MONITORING.md](docs/MONITORING.md): Prometheus and Grafana in the cluster
4. [docs/DEMOS.md](docs/DEMOS.md): self-healing, failed pipeline, rollback, metrics demos
