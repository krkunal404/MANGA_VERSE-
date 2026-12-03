#!/bin/bash
# Runs before Jenkins starts.
#
# Builds a kubeconfig for Docker Desktop's Kubernetes from the host's
# ~/.kube/config (mounted read-only at /kube-host). Inside a container,
# https://127.0.0.1:<port> would mean the container itself, so the server is
# rewritten to host.docker.internal. The API certificate does not list that
# name, so tls-server-name: kubernetes (a name it does list) keeps TLS fully
# verified. Regenerated on every start, because Docker Desktop may pick a new
# API port after a restart.
set -u

SRC=/kube-host/config
DEST="${KUBECONFIG:-/var/jenkins_home/.kube/config}"
CTX="${KUBE_CONTEXT:-docker-desktop}"

if [ -z "${JENKINS_ADMIN_PASSWORD:-}" ]; then
  echo "[mangaverse] ERROR: JENKINS_ADMIN_PASSWORD is empty. Set it in the root .env file." >&2
  exit 1
fi

mkdir -p "$(dirname "$DEST")"
if [ -f "$SRC" ] && kubectl config view --raw --minify --flatten --context "$CTX" --kubeconfig "$SRC" > "$DEST.tmp" 2>/dev/null; then
  sed -i -E 's#server: https://(127\.0\.0\.1|localhost|kubernetes\.docker\.internal):([0-9]+)#server: https://host.docker.internal:\2\n    tls-server-name: kubernetes#' "$DEST.tmp"
  mv "$DEST.tmp" "$DEST"
  chmod 600 "$DEST"
  echo "[mangaverse] kubeconfig for context '$CTX' written to $DEST"
else
  rm -f "$DEST.tmp"
  echo "[mangaverse] WARNING: no '$CTX' context in $SRC. Enable Kubernetes in Docker Desktop, then restart Jenkins; until then the Deploy stage will fail." >&2
fi

exec /usr/bin/tini -- /usr/local/bin/jenkins.sh "$@"
