# Jenkins CI/CD guide

Jenkins is part of `docker-compose.yml` (profile `cicd`) and configures
itself. There is **no setup wizard, no unlock code, no plugin installation,
no credentials to add and no job to create**. It only needs Docker Desktop
with Kubernetes enabled and the app deployed once
([KUBERNETES.md](KUBERNETES.md)).

Pipeline ([Jenkinsfile](../Jenkinsfile)):

**Checkout → Install dependencies → Test, lint & build → Build Docker images →
(Push to Docker Hub) → Deploy to Kubernetes → Verify rollout (auto-rollback) →
Smoke test**

## 1. Start Jenkins

```powershell
docker compose --profile cicd up -d --build      # first build takes a few minutes
```

Open **http://localhost:8081** and log in with:
- **Username:** `admin`
- **Password:** the value after `JENKINS_ADMIN_PASSWORD=` in the root `.env` file (open it in VS Code)

The **mangaverse** pipeline job is already on the dashboard.

## 2. Run the pipeline

Click **mangaverse → Build Now** (from the second run on: **Build with
Parameters → Build**). Open the build to watch each stage turn green. The
first run takes about 1.5 minutes.

Jenkins also **builds automatically when you commit**. It checks the
project's Git repository every 2 minutes:

```powershell
git add -A
git commit -m "describe your change"
# within ~2 minutes a new build starts on its own
```

Jenkins builds only **committed** code. Uncommitted edits are not seen.

Verified result (2026-12-03), build #1: **SUCCESS in 92 s**. 39/39 tests
passed, images `1-3b1eccc` were deployed to Kubernetes, and the smoke test
saw the new version live with the database connected.

## 3. Parameters

| Parameter | Default | Meaning |
|---|---|---|
| `REGISTRY` | `local` | `local`: images stay on this machine and Docker Desktop's Kubernetes uses them directly (no accounts). `dockerhub`: push to Docker Hub first (see §6). |
| `DEPLOY` | ✔ | Untick to only test and build, without deploying |

## 4. How it works (for the viva)

| Piece | Where | What it does |
|---|---|---|
| Image | [jenkins/Dockerfile](../jenkins/Dockerfile) | Jenkins LTS + Node.js 22, Docker CLI, kubectl, plugins |
| Configuration as code | [jenkins/casc.yaml](../jenkins/casc.yaml) | Admin user (from `.env`), security, and the pipeline job (Job DSL) |
| Start-up script | [jenkins/entrypoint.sh](../jenkins/entrypoint.sh) | Builds a kubeconfig for Docker Desktop Kubernetes from `~/.kube/config` on every start (the API port can change after a Docker restart) |
| Source code | `./` mounted read-only at `/project` | The job checks out `file:///project`, branch `main` |
| Docker | `/var/run/docker.sock` | `docker build` runs on Docker Desktop's engine, so Kubernetes can use the images |

**Security trade-offs (local learning setup only):** the Docker socket gives
Jenkins full control of Docker Desktop, and the mounted kubeconfig gives it
admin access to your local cluster. That is fine on your own laptop, but a
shared or production Jenkins would use isolated build agents, registry
credentials and a narrowly scoped Kubernetes service account. Secrets never
appear in the build log, and the admin password lives only in the git-ignored
`.env`.

## 5. Troubleshooting

| Symptom | Fix |
|---|---|
| `set JENKINS_ADMIN_PASSWORD in .env` when starting | Add `JENKINS_ADMIN_USER=admin` and `JENKINS_ADMIN_PASSWORD=<something>` to `.env` (see `.env.example`) |
| Login fails | Copy the password from `.env` exactly (no spaces). Changing `.env` needs `docker compose --profile cicd up -d jenkins` to apply |
| Deploy stage: "Cannot reach Kubernetes" | Enable Kubernetes in Docker Desktop, then `docker compose --profile cicd restart jenkins` |
| Deploy stage: "Namespace mangaverse missing" | Deploy the app once ([KUBERNETES.md](KUBERNETES.md) §3–4) |
| A commit did not start a build | Wait up to 2 minutes, or click **Build Now**. Check it was committed on branch `main`: `git log --oneline -1` |
| Logs | `docker compose --profile cicd logs -f jenkins` |

## 6. Optional: publish images to Docker Hub

Only needed to share images or deploy to a remote cluster.

1. Docker Hub → **Account settings → Personal access tokens** → generate a *Read & Write* token.
2. Jenkins → **Manage Jenkins → Credentials → System → Global → Add Credentials**: *Username with password*, your Docker Hub username, the token as the password, **ID `dockerhub-creds`**.
3. **Manage Jenkins → System → Global properties → Environment variables**: `DOCKERHUB_USER` = your Docker Hub username.
4. **Build with Parameters → REGISTRY = dockerhub**.

The token is used with `docker login --password-stdin` inside
`withCredentials`, so it is masked and never printed.

## 7. Optional: build from GitHub instead of the local folder

Push the repository to GitHub, then in the job: **Configure → Pipeline →
Repository URL** = your GitHub URL. For instant builds, add a GitHub webhook
to `https://<public tunnel to localhost:8081>/github-webhook/`. Otherwise the
2-minute polling also works.
