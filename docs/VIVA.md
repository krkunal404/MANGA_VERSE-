# Viva notes: MangaVerse

## 60-second pitch

> MangaVerse is a manga discovery and reading website: a React frontend, a
> Node/Express REST API and MongoDB. The focus of the project is the DevOps
> lifecycle around it. Every commit triggers a Jenkins pipeline (itself running in Docker and configured as code) that
> runs 39 automated API tests, lints and builds the frontend, builds two Docker
> images tagged with the build number and commit hash, pushes them to Docker
> Hub, and rolls them out to a Kubernetes cluster (Docker Desktop's built-in Kubernetes). If the new pods
> don't become healthy, the pipeline rolls back automatically. In the cluster,
> MongoDB runs as a StatefulSet with a persistent volume, and the app runs as
> two replicas each of frontend and backend with health probes and resource
> limits. Prometheus scrapes custom metrics from the API, and Grafana shows
> request rate, error rate, latency, CPU, memory and pod health. I'll
> demonstrate self-healing, a failed pipeline blocking a bad deploy, a new
> release, and a rollback.

## Demo order (about 8 minutes)

1. Website tour: home, browse with search and genre, details, reader (1 min)
2. Architecture diagram from `docs/ARCHITECTURE.md` (1 min)
3. Jenkins: show the stage view of a green build and explain each stage (1 min)
4. `kubectl -n mangaverse get all,pvc`, then delete a backend pod and watch it heal (1 min)
5. Push a change and watch Jenkins deploy it; show `rollout history` (2 min)
6. Rollback with `kubectl rollout undo` (30 s)
7. Run the load test and watch the Grafana dashboard move (1.5 min)

## Likely questions

**Why Docker?** Same environment everywhere: the image built and tested in
CI is exactly what runs in the cluster. "Works on my machine" goes away.

**Why two stages in the frontend Dockerfile?** The first stage needs Node to
build the site. The final image only needs Nginx and the static files, so it
is about 50 MB instead of more than 500 MB, with a smaller attack surface.

**Difference between a Deployment and a StatefulSet?** Deployment pods are
interchangeable, with random names and shared config, which suits a
stateless API. StatefulSet pods have stable identities (`mongo-0`) and each
gets its own PersistentVolumeClaim, which suits databases.

**Liveness vs readiness probe?** Readiness asks "should this pod receive
traffic?" Our check needs the DB connection; failing it removes the pod from
the Service. Liveness asks "is the process stuck?" Failing it restarts the
container. We deliberately don't check the DB in liveness: a DB outage would
otherwise cause every API pod to restart pointlessly.

**What happens during a rolling update?** With `maxSurge: 1,
maxUnavailable: 0`, Kubernetes starts one new pod, waits until it is Ready,
then removes one old pod, and repeats. There is always full capacity, so
there is no downtime.

**Why not just use the `latest` tag?** `latest` is mutable. You can't tell
what is running, Kubernetes may not pull the new image, and you can't roll
back to a specific build. `BUILD-SHA` tags are traceable and immutable.

**How are secrets handled?** They are never in git. Locally they live in a
git-ignored `.env`. In Kubernetes they are in a Secret created from the
command line and injected as environment variables. In Jenkins they are in
the credentials store, used through `withCredentials` and masked in logs.
Docker login uses `--password-stdin` with an access token, not the account
password. Limitation: K8s Secrets are only base64-encoded. In production you
would use Sealed Secrets, SOPS or a vault.

**How does the frontend find the backend?** The browser only talks to Nginx
on the same origin and calls `/api/...`. Nginx proxies to `BACKEND_URL`,
which is an environment variable: `backend:5000` in Compose and the
Service's cluster DNS name in Kubernetes. One image works in every
environment, without CORS.

**What metrics did you add and why a histogram?** A request counter labelled
by method, route pattern and status code gives the request rate and error
rate. A duration histogram gives latency percentiles. Averages hide slow
outliers, while p95/p99 show what the slowest users experience. The route
*pattern* (`/api/manga/:id`) is used instead of the raw URL to keep label
cardinality low.

**What does a healthy system look like?** All targets up, 0% 5xx, p95 in the
tens of milliseconds, flat memory, CPU under the limits, no pod restarts.

**How do tests run in CI without a database?** `mongodb-memory-server` starts
a real, temporary MongoDB inside the test process. The queries really run,
and Jenkins needs no external DB.

**How do you handle copyright for real manga like Berserk?** Only facts
(author, years, magazine) are stored, and the summaries were written for
this project. Covers are fetched from MangaDex's public image server by the
backend, cached and credited, and never committed to git. The proxy only
contacts an allow-listed host, which prevents SSRF. No real chapters are
hosted: the reader shows labelled placeholder art. This keeps the demo
honest and within the brief's "no copyrighted scans" rule.

**How does new sample data reach an existing database?** A `SeedInfo`
document stores the data version. On startup, each backend atomically
claims the new version with an upsert, and only the winner reloads the data.
I watched this work live in the cluster: one pod reseeded and the other
skipped.

**Why are the original covers SVG?** To avoid copyright issues. The artwork is
generated deterministically from the title, so it is original, small, needs
no stored files, and is cacheable.

**Security measures?** Non-root containers, dropped Linux capabilities, a
read-only root filesystem for the API, input validation, regex-escaped
search (prevents ReDoS and injection), no stack traces in error responses,
security headers, and resource limits (to contain runaway pods). Known
trade-off: Jenkins uses the host Docker socket, which is acceptable for a
local lab but not for production.

**What would you improve next?** HTTPS via cert-manager, MongoDB replica set
for high availability, HorizontalPodAutoscaler on CPU, an image
vulnerability scan stage (Trivy), Alertmanager notifications, GitOps with
Argo CD, an admin UI for adding manga.
