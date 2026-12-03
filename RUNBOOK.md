# MangaVerse — Complete Runbook (All Components)

This runbook covers how to run every component of **MangaVerse**: the application stack, local development servers, automated tests, Prometheus + Grafana monitoring, Kubernetes deployment, Jenkins CI/CD, and load testing.

---

## 1. Prerequisites (Windows)

Verify the required tools are installed:

```powershell
git --version
node --version          # Node.js 20.12+ (22 LTS recommended)
docker --version
docker compose version
kubectl version --client
helm version            # Helm 3
```

Install missing Kubernetes/Helm tools if needed:

```powershell
winget install -e --id Helm.Helm
winget install -e --id Kubernetes.kubectl
```

> **Recommended Docker Desktop resources:** 4 CPUs, 8 GB RAM (especially when running Kubernetes, monitoring, and Jenkins together).

---

## 2. Environment Configuration

Ensure `.env` exists in the repository root (copy from `.env.example` if not already present) and replace any `"change-me"` values:

```powershell
Copy-Item .env.example .env
```

---

## 3. Run the Application + Monitoring (Docker Compose)

### App Only (MongoDB + Backend + Frontend)

```powershell
docker compose up -d --build
docker compose ps
```

### App + Monitoring (MongoDB + Backend + Frontend + Prometheus + Grafana)

```powershell
docker compose --profile monitoring up -d --build
docker compose ps
```

### Service URLs

| Service | URL |
|---|---|
| MangaVerse Website (Nginx) | http://localhost:8080 |
| Backend API Health | http://localhost:5000/api/health |
| Backend Prometheus Metrics | http://localhost:5000/metrics |
| Prometheus (monitoring profile) | http://localhost:9090 |
| Grafana (monitoring profile) | http://localhost:3000 |

### Stop Services

```powershell
# Stop containers (preserves mongo-data volume)
docker compose --profile monitoring down

# Stop and remove volumes (deletes database data)
docker compose --profile monitoring down -v
```

---

## 4. Run Locally for Development (Without App Containers)

Run only MongoDB in Docker, then run the backend and frontend natively:

```powershell
# Terminal 1: Start MongoDB
docker compose up -d mongo

# Configure backend env (match the password in root .env)
Copy-Item backend\.env.example backend\.env

# Start Backend (API on http://localhost:5000)
cd backend
npm install
npm run dev
```

```powershell
# Terminal 2: Start Frontend (Vite on http://localhost:5173)
cd frontend
npm install
npm run dev
```

To reseed the database at any time:

```powershell
cd backend
npm run seed:reset
```

---

## 5. Run Tests & Builds

```powershell
# Backend: 39 Jest/Supertest tests (uses in-memory MongoDB)
cd backend
npm test

# Frontend: Lint and production build
cd frontend
npm run lint
npm run build
```

---

## 6. Load Testing

Generate traffic against the running application (useful for observing Prometheus/Grafana metrics):

```powershell
node scripts/load-test.mjs
```

---

## 7. Kubernetes Deployment (Docker Desktop)

1. Enable Kubernetes in **Docker Desktop → Settings → Kubernetes → Enable Kubernetes**.
2. Follow [docs/KUBERNETES.md](docs/KUBERNETES.md) for applying the manifests in `kubernetes/`, deploying, updating, and rolling back.

---

## 8. Jenkins CI/CD Pipeline

1. Start Jenkins: `docker compose --profile cicd up -d --build`. It configures itself (no wizard, no credentials to add).
2. Open http://localhost:8081 and log in as `admin` with `JENKINS_ADMIN_PASSWORD` from `.env`.
3. Click **mangaverse → Build Now**, or commit a change (`git commit`). Jenkins checks for new commits every 2 minutes.
4. Details, parameters and the optional Docker Hub/GitHub setup: [docs/JENKINS.md](docs/JENKINS.md).

---

## 9. Additional Documentation

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — Architecture diagrams and request flow
- [docs/MONITORING.md](docs/MONITORING.md) — Prometheus, Grafana, and Kubernetes monitoring (`kube-prometheus-stack`)
- [docs/DEMOS.md](docs/DEMOS.md) — Failure/recovery demos and acceptance checklist
- [docs/VIVA.md](docs/VIVA.md) — Presentation script and viva Q&A
