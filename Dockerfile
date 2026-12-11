# Risk Ops Platform — multi-stage image.
#
# Stage 1 (build): install all dependencies (including devDependencies,
# which the Angular CLI and Nx need) and produce the SSR production bundle.
# Stage 2 (runtime): ship only production dependencies + the built output,
# and run the Angular SSR server (Express) on $PORT (default 4000).
#
# Build:   docker build -t risk-ops:latest .
# Run:     docker run --rm -p 4000:4000 risk-ops:latest
#          then open http://localhost:4000
#
# If the build stage ever fails on Alpine-specific native modules,
# switch both stages to node:24-slim (Debian-based) instead.

FROM node:24-alpine AS build
WORKDIR /app

# Install dependencies first so this layer is cached until
# package.json / package-lock.json change.
COPY package.json package-lock.json ./
RUN npm ci

# Only the files the Nx build actually reads.
COPY nx.json tsconfig.base.json ./
COPY libs ./libs
COPY apps ./apps

RUN npx nx build risk-ops --configuration=production

FROM node:24-alpine AS runtime
ENV NODE_ENV=production
ENV PORT=4000
# Angular SSR validates the Host header against an allowlist (SSRF
# protection) and rejects everything not listed — including localhost
# and 127.0.0.1. Allow local access by default; override at deploy time
# with: docker run -e NG_ALLOWED_HOSTS=your.domain ...
ENV NG_ALLOWED_HOSTS=localhost,127.0.0.1
# Mount the Cases API on the SSR server (same origin /api).
# In local dev this stays off: the API runs as its own process
# on port 3333 and the dev server proxies /api to it.
ENV SERVE_API=true
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

# The production bundle: browser output + SSR server entry
# (dist/apps/risk-ops/server/server.mjs).
COPY --from=build /app/dist/apps/risk-ops ./dist/apps/risk-ops

USER node
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s \
  CMD wget -q -O /dev/null http://127.0.0.1:4000/ || exit 1
CMD ["node", "dist/apps/risk-ops/server/server.mjs"]
