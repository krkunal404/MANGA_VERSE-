# Failure & recovery demonstrations

Run these after the app is deployed to Kubernetes, Jenkins is configured and
monitoring is installed. Take a screenshot at each **Show:** step for the
report.

## 1. Self-healing: delete a backend pod

```powershell
kubectl -n mangaverse get pods -l app=backend
kubectl -n mangaverse delete pod <one-backend-pod-name>
kubectl -n mangaverse get pods -l app=backend -w
```

**Show:** the deleted pod goes to `Terminating`, and a new pod with a new
name appears and becomes `1/1 Running` within seconds. The website keeps
working throughout, because the second replica serves traffic. The
Deployment's ReplicaSet always restores the desired count of 2.

## 2. Data persistence: recreate the MongoDB pod

```powershell
kubectl -n mangaverse delete pod mongo-0
kubectl -n mangaverse get pods -w                    # mongo-0 comes back (same name)
kubectl -n mangaverse get pvc                        # data-mongo-0 still Bound
```

**Show:** after it restarts, the site still lists all 12 manga, and view
counts you increased by reading chapters are kept. The backend logs say
`database already has data, skipping seed`.

## 3. A failing test blocks deployment

1. Break a test on purpose, for example in [backend/tests/api.test.js](../backend/tests/api.test.js) change `expect(res.status).toBe(200);` in the first health test to `toBe(201)`.
2. `git commit -am "demo: failing test"` (Jenkins picks up the commit within 2 minutes, or click **Build Now**)
3. **Show:** Jenkins turns red at **Test, lint & build**. *Build Docker images*, *Push* and *Deploy* are skipped (grey). `kubectl -n mangaverse get deploy -o wide` still shows the previous image tag. No broken code reached the cluster.
4. Revert: `git revert HEAD --no-edit`. The next build is green again.

## 4. Deploy a new version

1. Make a visible change, for example the hero heading in [frontend/src/pages/Home.jsx](../frontend/src/pages/Home.jsx).
2. `git commit -am "feat: new hero text"`
3. **Show:** the Jenkins stages go green, including **Smoke test**, with new image tag `N-<sha>`, and:

```powershell
kubectl -n mangaverse rollout history deployment/frontend   # CHANGE-CAUSE "Jenkins build N, image tag …"
kubectl -n mangaverse get pods -w                           # old pods replaced one at a time (rolling update)
```

Refresh the site and the new text is visible. `/api/health` reports
`"version": "N-<sha>"`.

## 5. Roll back

```powershell
kubectl -n mangaverse rollout undo deployment/frontend
kubectl -n mangaverse rollout status deployment/frontend
kubectl -n mangaverse rollout history deployment/frontend
```

**Show:** the old text is back. To demonstrate the **automatic** rollback,
deploy a tag that doesn't exist:
`kubectl -n mangaverse set image deployment/backend backend=<user>/mangaverse-backend:does-not-exist`.
The new pod is stuck in `ImagePullBackOff`, the old pods keep serving
(`maxUnavailable: 0`), and `rollout undo` restores it. In Jenkins, the
*Verify rollout* stage does this automatically when `rollout status` times
out.

## 6. Generate traffic and watch Grafana

```powershell
kubectl -n mangaverse port-forward svc/frontend 8090:80        # terminal 1
kubectl -n monitoring port-forward svc/monitoring-grafana 3001:80   # terminal 2
node scripts/load-test.mjs --url http://localhost:8090 --duration 120 --concurrency 20   # terminal 3
```

**Show:** *MangaVerse Overview*, where requests/second rises, 4xx responses
appear, and latency and CPU climb then settle. Run demo 1 during the load
test to see the instance count drop and recover, and *Container restarts*
or *Ready pods* react.

---

# Final end-to-end acceptance checklist

| # | Check | How to verify | ✓ |
|---|---|---|---|
| 1 | Homepage loads | open the site | |
| 2 | Search and genre filters work | Browse → type "dragon"; click "Mystery" | |
| 3 | Details + chapter list from backend | open any manga | |
| 4 | Reader shows pages, prev/next works | Start reading → Next → | |
| 5 | MongoDB data persists after pod recreation | demo 2 | |
| 6 | Both Docker images build | `docker compose build` | |
| 7 | Docker Compose starts the stack | `docker compose ps` all healthy | |
| 8 | Jenkins runs tests and builds images | Jenkins stage view | |
| 9 | Jenkins builds versioned images | `docker images mangaverse-backend` shows tags `N-sha` (or Docker Hub with REGISTRY=dockerhub) | |
| 10 | K8s runs frontend, backend, DB | `kubectl -n mangaverse get pods` | |
| 11 | K8s recreates a deleted pod | demo 1 | |
| 12 | Jenkins deploys a new version | demo 4 | |
| 13 | Prometheus scrapes app metrics | Targets page: backend UP | |
| 14 | Grafana shows live metrics | demo 6 | |
| 15 | Rollback tested | demo 5 | |
| 16 | Failing test blocks deploy | demo 3 | |
| 17 | README, diagrams, viva notes complete | this repo | |
