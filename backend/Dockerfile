# ---- MangaVerse backend (production image) ----
# Small Alpine-based Node image; only production dependencies are installed.
FROM node:22-alpine

ENV NODE_ENV=production \
    PORT=5000

WORKDIR /app

# Install dependencies first so Docker can cache this layer between builds.
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY src ./src

# APP_VERSION is shown by /api/health; Jenkins passes the image tag here.
ARG APP_VERSION=dev
ENV APP_VERSION=${APP_VERSION}

# Run as the unprivileged "node" user that ships with the image.
USER node

EXPOSE 5000

HEALTHCHECK --interval=15s --timeout=3s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:5000/api/health/live || exit 1

CMD ["node", "src/server.js"]
