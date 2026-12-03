# Kubernetes guide (Docker Desktop)

This project runs on **Docker Desktop's built-in Kubernetes**, a local
single-node cluster. All commands are **PowerShell**, run from the
**repository root** unless stated otherwise.

> **Why Docker Desktop instead of Minikube?** It is already included in Docker
> Desktop, needs no extra install, and the cluster can use images you build
> locally without pushing them anywhere. The manifests are standard
> Kubernetes and work unchanged on Minikube or any other cluster.

## 1. Enable the cluster

Docker Desktop → **Settings → Kubernetes → Enable Kubernetes** → *Apply &
restart*. Wait until the Kubernetes indicator at the bottom left turns green.

```powershell
kubectl config use-context docker-desktop
kubectl get nodes                     # expected: desktop-control-plane   Ready
kubectl get storageclass              # expected: a "(default)" class, used for the MongoDB volume
```

## 2. Build the images

```powershell
docker compose build                  # creates mangaverse-backend:local and mangaverse-frontend:local
```

Docker Desktop's cluster can use these local images directly.
`kubernetes/kustomization.yaml` points to the `:local` tags. After Jenkins is
set up, the cluster pulls uniquely tagged images from Docker Hub instead.

## 3. Create the namespace and the Secret

The Secret is created from the command line, so the password never goes into
a file or into git:

```powershell
kubectl apply -f kubernetes/00-namespace.yaml

$pw = -join ((48..57)+(97..122) | Get-Random -Count 24 | ForEach-Object {[char]$_})
kubectl -n mangaverse create secret generic mangaverse-secrets `
  --from-literal=MONGO_ROOT_USERNAME=mangaverse `
  --from-literal=MONGO_ROOT_PASSWORD=$pw `
  --from-literal=MONGO_URI="mongodb://mangaverse:$pw@mongo-0.mongo.mangaverse.svc.cluster.local:27017/mangaverse?authSource=admin"
Remove-Variable pw

kubectl -n mangaverse get secret mangaverse-secrets   # DATA = 3
```

## 4. Deploy everything

```powershell
kubectl apply -k kubernetes/
kubectl -n mangaverse get pods -w          # wait until all 5 are Running and READY 1/1 (Ctrl+C to stop)
```

Expected pods: `mongo-0`, 2× `backend-…`, 2× `frontend-…`. MongoDB takes
about 30 seconds to start. Until then, the backend pods show `0/1`: they are
alive and retrying the database connection, but receive no traffic. This is
the readiness probe working as designed. The first backend to connect
loads the sample data. Check with `kubectl -n mangaverse logs deploy/backend`.

| Manifest | Contents |
|---|---|
| `00-namespace.yaml` | `mangaverse` namespace |
| `configmap.yaml` | Non-secret settings (`NODE_ENV`, `PORT`, `SEED_ON_START`, `BACKEND_URL`) |
| `secret.example.yaml` | Shape of the Secret (example only; create the real one with the command above) |
| `mongo.yaml` | Headless Service + StatefulSet with a 1Gi PVC, mongosh probes |
| `backend.yaml` | Deployment (2 replicas, rolling update, probes, limits, non-root, read-only FS) + ClusterIP Service |
| `frontend.yaml` | Deployment (2 replicas) + NodePort Service 30080 |
| `ingress.yaml` | Optional host-based access (`mangaverse.local`) |
| `kustomization.yaml` | Bundles the above and rewrites image names/tags |

## 5. Open the site

```powershell
kubectl -n mangaverse port-forward svc/frontend 8090:80     # keep this terminal open
```

Then open **http://localhost:8090**. (Port 8080 is used by the Docker
Compose stack, so the cluster uses 8090.) Docker Desktop's cluster does not
publish NodePort 30080 on `localhost`, so use the port-forward command.

**Optional Ingress** (URL `http://mangaverse.local`):

```powershell
kubectl apply -f https://raw.githubusercontent.com/kubernetes/ingress-nginx/controller-v1.12.0/deploy/static/provider/cloud/deploy.yaml
kubectl -n ingress-nginx wait --for=condition=Ready pod -l app.kubernetes.io/component=controller --timeout=180s
kubectl apply -f kubernetes/ingress.yaml
# As Administrator, add to C:\Windows\System32\drivers\etc\hosts:   127.0.0.1 mangaverse.local
kubectl -n ingress-nginx port-forward svc/ingress-nginx-controller 80:80   # then open http://mangaverse.local
```

## 6. Inspect and debug

```powershell
kubectl -n mangaverse get all
kubectl -n mangaverse get pvc                         # data-mongo-0  Bound  1Gi
kubectl -n mangaverse describe pod <pod-name>         # events: probe failures, image pull errors
kubectl -n mangaverse logs deploy/backend --tail=50
kubectl -n mangaverse logs -l app=backend -f          # follow all backend pods
kubectl -n mangaverse exec -it mongo-0 -- mongosh -u mangaverse -p --authenticationDatabase admin
```

Common problems:

| Symptom | Likely cause / fix |
|---|---|
| `ErrImagePull` with `:local` | Image not built yet: `docker compose build` |
| `ImagePullBackOff` with Docker Hub image | Tag doesn't exist or repo is private |
| `CreateContainerConfigError` | Secret `mangaverse-secrets` missing or misnamed key |
| backend stays `0/1` for minutes | MongoDB not ready, or wrong password in `MONGO_URI`: check `kubectl logs` |
| mongo `Pending` | PVC not bound: `kubectl get pvc`, `kubectl get storageclass` |
| port-forward connection refused | Forward was not started yet or was stopped; rerun it |

## 7. Update and roll back

```powershell
# Deploy a new version (Jenkins does exactly this)
kubectl -n mangaverse set image deployment/backend backend=<user>/mangaverse-backend:<new-tag>
kubectl -n mangaverse rollout status deployment/backend

kubectl -n mangaverse rollout history deployment/backend
kubectl -n mangaverse rollout undo deployment/backend                    # previous revision
kubectl -n mangaverse rollout undo deployment/backend --to-revision=2    # specific revision
```

> Running `kubectl apply -k kubernetes/` again resets the images to the
> `:local` tags in `kustomization.yaml`. After Jenkins takes over, either
> update `newName`/`newTag` there or deploy only through Jenkins and
> `kubectl set image`.

## 8. Clean up

```powershell
kubectl delete namespace mangaverse    # app, Secret and the MongoDB volume
```

Turn the cluster off under Docker Desktop → Settings → Kubernetes.
