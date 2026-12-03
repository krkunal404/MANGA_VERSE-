# ---- Stage 1: build the static React site ----
FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

# ---- Stage 2: serve it with Nginx (non-root) ----
# nginx-unprivileged runs as user 101 and listens on 8080 (no root needed).
FROM nginxinc/nginx-unprivileged:1.27-alpine

# Where Nginx forwards /api requests. Overridden per environment:
#   Docker Compose -> http://backend:5000
#   Kubernetes     -> http://backend.mangaverse.svc.cluster.local:5000
ENV BACKEND_URL=http://backend:5000 \
    NGINX_ENTRYPOINT_LOCAL_RESOLVERS=1

# Files in /etc/nginx/templates are processed with envsubst at startup,
# producing /etc/nginx/conf.d/default.conf with BACKEND_URL filled in.
COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 8080

HEALTHCHECK --interval=15s --timeout=3s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/healthz || exit 1
