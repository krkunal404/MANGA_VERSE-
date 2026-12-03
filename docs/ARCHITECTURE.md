# Architecture

## Runtime (Kubernetes)

```mermaid
flowchart LR
    user([Browser]) -->|":30080 NodePort<br/>or Ingress mangaverse.local"| fesvc

    subgraph ns["namespace: mangaverse"]
        fesvc[Service frontend<br/>NodePort 80→8080] --> fe1[frontend pod<br/>Nginx + React build]
        fesvc --> fe2[frontend pod]
        fe1 -->|/api/* proxy| besvc
        fe2 -->|/api/* proxy| besvc
        besvc[Service backend<br/>ClusterIP :5000] --> be1[backend pod<br/>Express]
        besvc --> be2[backend pod]
        be1 --> mongosvc
        be2 --> mongosvc
        mongosvc[Headless Service mongo] --> mongo[(mongo-0<br/>StatefulSet)]
        mongo --- pvc[(PVC data-mongo-0<br/>1Gi)]
        cm[[ConfigMap<br/>mangaverse-config]] -.-> be1 & fe1
        sec[[Secret<br/>mangaverse-secrets]] -.-> be1 & mongo
    end

    subgraph mon["namespace: monitoring"]
        prom[Prometheus] -->|scrape /metrics<br/>via ServiceMonitor| besvc
        prom --> ksm[kube-state-metrics<br/>node-exporter]
        graf[Grafana :30300] --> prom
    end
```

## CI/CD flow

```mermaid
flowchart LR
    dev([Developer]) -->|git push| gh[GitHub]
    gh -->|webhook| j[Jenkins]
    subgraph pipeline[Jenkinsfile]
        direction LR
        c[Checkout] --> i[npm ci] --> t[Tests + lint + build]
        t -->|pass| b[docker build<br/>tag BUILD-SHA]
        t -->|fail| stop([Stop: nothing deployed])
        b --> p[docker push] --> d[kubectl set image] --> v[rollout status]
        v -->|unhealthy| rb[rollout undo]
    end
    j --> c
    p --> hub[(Docker Hub)]
    d --> k8s[Kubernetes<br/>Docker Desktop]
    hub -->|image pull| k8s
```

## Local Docker Compose

```mermaid
flowchart LR
    b([Browser]) -->|:8080| fe[frontend<br/>nginx]
    fe -->|/api → backend:5000| be[backend]
    be --> m[(mongo<br/>volume mongo-data)]
    p[prometheus :9090] -->|scrape| be
    g[grafana :3000] --> p
```

## Request flow (reading a chapter)

1. The browser loads `/read/<chapterId>`. Nginx serves `index.html`, the SPA fallback.
2. React calls `GET /api/chapters/<id>` on the **same origin**. Nginx proxies it to the `backend` Service.
3. Express validates the id, loads the chapter, the parent manga and the previous/next chapter ids from MongoDB, and increments the view count.
4. The page images are `<img src="/api/assets/pages/...svg">`. They go through the same proxy and are SVG generated on the fly with a 24-hour cache header.
5. Every request is timed by the metrics middleware and shows up in `mangaverse_http_requests_total` and `mangaverse_http_request_duration_seconds`.

## Key design decisions

| Decision | Reason |
|---|---|
| Frontend calls a **relative `/api`**, proxied by Nginx | One image works everywhere: only `BACKEND_URL` changes per environment, with no rebuild and no CORS |
| Separate **liveness** (`/api/health/live`) and **readiness** (`/api/health/ready`) | A DB outage removes pods from traffic but does not restart-loop them |
| **StatefulSet** + `volumeClaimTemplates` for MongoDB | Stable name `mongo-0` and its own PVC that outlives the pod |
| `maxUnavailable: 0` rolling updates, 2 replicas | Zero-downtime deploys; self-healing demo still serves traffic |
| Image tag `BUILD_NUMBER-gitSHA` | Every running image traces back to a build and a commit, and rollback targets are explicit |
| Seed on startup only if DB empty | Fresh environments work immediately; restarts never duplicate or overwrite data |
| Generated SVG art | No copyright issues, no binary assets in git, deterministic and cacheable |
| Metrics prefixed `mangaverse_` | No collisions with the many other exporters in kube-prometheus-stack |
| Tests use **mongodb-memory-server** | Real queries are tested, and CI needs no database service |
| Non-root containers, dropped capabilities, read-only root FS (backend) | Least privilege |
