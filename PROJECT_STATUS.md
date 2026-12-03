# Project status

_Last updated: 2026-12-02_

## Current phase

**Phases 1, 2 and 4 verified; phase 5 verified under Compose.** The app is
running on Docker Desktop Kubernetes and Jenkins deploys it with zero setup.
Optional next: cluster monitoring with Helm, demos in docs/DEMOS.md.

## Next action

1. Create a GitHub repository and push (CMD-040)
2. Create a Docker Hub access token, then follow [docs/JENKINS.md](docs/JENKINS.md)
3. [docs/MONITORING.md](docs/MONITORING.md) (Helm install in the cluster)
4. [docs/DEMOS.md](docs/DEMOS.md)

## Phase checklist

| ID | Task | Status | Evidence |
|---|---|---|---|
| P0-01/02 | OS & tool check | DONE | Windows 11; Git, Node 24, npm 11, Docker 29.9 + Compose 5.7, kubectl, Helm present |
| P0-03 | Install missing prerequisites | DONE | Docker Desktop Kubernetes used instead of Minikube (user decision) |
| P0-04 | GitHub repository | NOT STARTED | needs your account |
| P1-01 to P1-04 | Frontend, backend, MongoDB, all pages | DONE | screenshots of Home, Browse, Details, Reader checked |
| P1-05 | Seed data + API tests | DONE | 25 manga (13 real + 12 originals) / 89 chapters; 39/39 tests pass |
| P1-07 | UI redesign + real manga catalog | DONE | "Ink & Spine" design; details page with synopsis/info; covers proxied from MangaDex; deployed to Compose and K8s (`ui-v3`) |
| P1-06 | Verify app locally | DONE | via Docker Compose |
| P2-01 to P2-05 | Dockerfiles, .dockerignore, Compose, run, end-to-end flow | DONE | all containers healthy; browser → Nginx → API → Mongo works |
| P3-01 to P3-05 | Jenkins, credentials, Jenkinsfile, webhook, push | DONE | zero-setup Jenkins (compose profile `cicd`, JCasC); build #1 SUCCESS in 92 s, deployed `1-3b1eccc`, smoke test passed |
| P4-01 to P4-05 | K8s deploy (Docker Desktop) | DONE | 5 pods Ready, PVC Bound, site + API via port-forward |
| P4-06 | Probes, replicas, rollout | DONE | probe bug found and fixed; rollout to `fix1` succeeded; 0 restarts |
| P5-01 | Backend Prometheus metrics | DONE | `/metrics` verified, test covers it |
| P5-02 to P5-05 | Prometheus, Grafana, dashboard, alerts, load test | DONE (Compose) / CODE READY (K8s) | Compose: target UP, dashboard provisioned, load test moved metrics |
| P6-01 | Self-healing | DONE | deleted backend pod under traffic: 8/8 requests OK |
| P6-02, P6-03 | Failed CI, update/rollback demos | NOT STARTED | need Jenkins; scripts in docs/DEMOS.md |
| P6-04 | README + architecture diagram | DONE | README.md, docs/ARCHITECTURE.md |
| P6-05 | Screenshots + viva prep | PARTIAL | docs/VIVA.md written; screenshots are yours to capture |

## Decisions made

- **Real manga as metadata + proxied covers only** (user request 2026-12-03): no real chapters; covers fetched from MangaDex at runtime, credited, not in git; Jikan/MAL API was down, so MangaDex was used.
- **Versioned seeding** (`SEED_VERSION`, currently 3) with an atomic claim so one replica reseeds.
- **Plain CSS** instead of Tailwind: zero extra tooling, and the theme is easy to explain from one file.
- **Generated SVG artwork** instead of image files: copyright-safe, no binaries in git.
- **Relative `/api` + Nginx reverse proxy**: one frontend image for every environment, no CORS.
- **Dockerfiles live beside their code** (`backend/`, `frontend/`) instead of a `docker/` folder.
- **mongodb-memory-server** for tests: real DB behaviour, no DB service in CI.
- **Seed on startup if empty** (`SEED_ON_START=true`).
- **Image tags `BUILD_NUMBER-shortSHA`** plus `latest`; deployments always use the unique tag.
- **Docker Desktop Kubernetes instead of Minikube** (user decision 2026-12-02): already installed, uses local images directly.
- **Jenkins in Docker with the host Docker socket**, reaching the cluster API at `host.docker.internal` with `tls-server-name: kubernetes`. This is a documented, educational-only trade-off.
- **Backend listens before connecting to MongoDB**: liveness stays green while the DB starts, and readiness keeps traffic away until connected.
- **kube-prometheus-stack via Helm** for the cluster; a lightweight Prometheus + Grafana Compose profile for local use.
- Metrics prefixed `mangaverse_` to avoid name clashes.

## Pre-deployment audit (2026-12-03)

Secrets: gitleaks clean, `.env`/kubeconfig ignored, images, bundle and logs clean. Dependencies: 0 vulnerabilities after the React Router 7 upgrade. Resilience: nginx runtime DNS fix. Layout: overflow fix. See COMMAND_LOG CMD-100 to CMD-106.

## Known issues / notes

- NodePort 30080 is not reachable on Docker Desktop: use `kubectl -n mangaverse port-forward svc/frontend 8090:80`.
- Docker Desktop may change the Kubernetes API port after a restart. Jenkins regenerates its kubeconfig on every start, so `docker compose --profile cicd restart jenkins` fixes it.
- The cluster currently runs images `mangaverse-backend:ui-v4` and `mangaverse-frontend:ui-v7`. Running `kubectl apply -k kubernetes/` switches it to `:local` (rebuilt with the same fix).
- npm 11 prints an `allowScripts` warning for esbuild and mongodb-memory-server install scripts. Build and tests work regardless.
- The kube-prometheus-stack (Helm) install in Kubernetes was **not** run by the agent. Jenkins was run and verified.
