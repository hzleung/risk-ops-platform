# Risk Ops Platform

A large-company-style Angular monorepo: a risk operations workbench
(Risk-Compliance / CIB domain) built to practice production-grade Angular —
domain-driven libraries, a single signal store, RBAC with an audit trail,
remote config with feature flags, a real HTTP API, SSR with server-side
data fetching, a test pyramid with enforced performance budgets, and a
**micro-frontend split** (Native Federation) with independent deployment.

Live demo:

- Host (shell + dashboard + API): https://risk-ops-platform.onrender.com
- Cases remote (loaded by the host at runtime):
  https://risk-ops-platform-cases-remote-latest.onrender.com/remoteEntry.json

> Status: the app talks to a **real HTTP API** (Express, in this repo).
> Data lives in the API process's memory (8 seed cases) and resets when
> the API restarts — no database or domain needed for local development.
> The frontend only ever calls relative `/api` URLs; how those reach the
> API depends on the environment (see below). Both live services run on
> a free tier that sleeps after ~15 minutes idle, so the first request
> can take about a minute to wake up.

## Tech stack

| Layer | Choice |
| --- | --- |
| Framework | Angular 21 (standalone, zoneless, OnPush) |
| Monorepo | Nx 22 |
| Micro-frontend | Native Federation (`@angular-architects/native-federation`) — ESM + import maps on top of the esbuild application builder |
| State | NgRx Signals Store (`@ngrx/signals`) — single source of truth |
| Async | RxJS 7 (retry, `switchMap`, debounced search) |
| Backend | Express 4 API (`libs/server/cases-api`), in-memory seed data |
| Tests | Vitest (unit) + Playwright (E2E, Chromium) |
| Rendering | SSR for the dashboard, client rendering for the federated cases/audit routes, prerendered static pages |
| Runtime | Node 20.19 / 22.12 / 24, Express SSR server; nginx for the remote |

## Architecture

```
apps/risk-ops/            Host (shell): top bar, role switcher (demo),
                          dashboard, SSR server, federation manifest
apps/cases-remote/        Cases remote: thin shell that exposes
                          ./routes and ./audit (port 4201 in dev)
apps/risk-ops-api/        Standalone API server for local dev (port 3333)
apps/risk-ops-e2e/        Playwright E2E (8 cases, Chromium only)
libs/core/                Auth, RBAC, interceptors, logger, remote config
libs/shared/ui/           Shared directives (*appHasPermission, *appFeatureFlag)
libs/shared/data-access/  CasesStore, CaseService (HttpClient), audit log
libs/features/cases/      Case list / detail / create form / audit page
libs/features/dashboard/  Dashboard (same store shape as the list)
libs/server/cases-api/    Express router: the Cases API itself
```

Module boundaries follow three rules:

1. **Split by reason to change, not by file type.** Risk cases, evidence
   checks and pending items are separate domains, each with its own
   ui / hooks / api / state.
2. **Dependencies point one way** (ui → hooks/api). The boundary is
   enforced by lint, not by code review.
3. **Nothing moves into the shared layer** until at least two modules use
   it and its shape is stable.

Domain logic lives in pure TypeScript (`case.model.ts`,
`app-config.model.ts`, `roles.ts`) with no Angular imports, so it can move
to another framework or a micro-frontend without rewriting. Features only
talk to each other through routing or the shared layer, never by direct
import. The backend deliberately does **not** import frontend code either:
both sides keep their own copy of the case model and the state machine,
aligned by the JSON contract.

### Micro-frontend (Native Federation)

The cases domain was split out of the host into its own deployable,
without touching the business library (`libs/features/cases` is imported
by the remote's thin shell, so rolling back is just pointing the host
routes at the local lazy-loaded library again):

- **Host** (`apps/risk-ops`) owns the shell, dashboard, SSR and the
  route table. `/cases/**` and `/audit` are loaded at runtime with
  `loadRemoteModule`; URLs are identical to the pre-split app.
- **Remote** (`apps/cases-remote`) exposes `./routes` (list / create /
  detail) and `./audit`. It builds, ships and rolls back on its own
  image and its own service.
- **Discovery** — the host fetches `federation.manifest.json` at
  startup. In production the SSR server generates that manifest from
  the `CASES_REMOTE_URL` environment variable, so repointing the remote
  never requires rebuilding the host. In dev it points at
  `http://localhost:4201/remoteEntry.json`.
- **Sharing** — `@angular/*` and RxJS are shared as singletons with
  `strictVersion`, so exactly one copy of Angular core loads (from the
  host). Workspace libraries are *not* shared (`sharedMappings: []`):
  each side bundles its own copy, which keeps the split decoupled.
  The trade-off is one `CasesStore` / `AuthService` / audit-log instance
  per side; data stays consistent because the API is the source of
  truth, but the client-side audit log is per-side for now.
- **Fault tolerance** — if the remote is down or unreachable, `/cases`
  and `/audit` render a "module temporarily unavailable" page with a
  reload button instead of breaking the shell; the dashboard keeps
  working. (The route table is cached in memory after first load, so
  verify degradation with a full page refresh.)
- **SSR** — the dashboard is server-rendered with real data
  (TransferState, no duplicate request after hydration). Federated
  routes render on the client (`RenderMode.Client`); the server never
  executes `loadRemoteModule`. Client hydration is disabled during the
  federation pilot — SSR output and TransferState are unaffected.

Why Native Federation and not Module Federation / qiankun / single-spa:
Angular's default builder is esbuild-based (the Webpack builder is
deprecated), and Nx has deprecated its Angular Module Federation
generators in favour of Native Federation. The mental model is the same
as Module Federation (host/remote, shared singletons, runtime loading),
but it follows the current Angular toolchain. A future React remote
could join the same shell via Vite + Module Federation 2.

### API

| Endpoint | Notes |
| --- | --- |
| `GET /api/health` | `{ ok, total }` |
| `GET /api/cases` | List |
| `GET /api/cases/:id` | Detail, 404 if missing |
| `POST /api/cases` | Create; server assigns the id, validates (400) |
| `PATCH /api/cases/:id/status` | Transition; state machine enforced server-side (409) |
| `POST /api/__reset` | Dev/E2E only: restore seed data |

Writes require an `x-user-role` header of `reviewer` or `admin`
(otherwise 403) — the frontend auth interceptor attaches the current
role to every request. Every request has an artificial 400 ms delay so
loading states are visible (`API_DELAY_MS=0` disables it).

How `/api` reaches the API:

- **Local dev** — the API runs as its own process on port 3333
  (`npm run dev:api`); the dev servers proxy `/api` to it
  (`proxy.conf.json` in both apps). Because dev-server middleware order
  is not guaranteed across environments, the SSR Express app *also*
  forwards `/api` to 3333 when it sees the request first. Either way
  there is exactly one API instance. When the remote is loaded by the
  host, its `/api` calls go to the host origin and follow the same path.
- **Docker** — `SERVE_API=true` mounts the same router on the host's
  SSR server, same origin, single container for host + API. The remote
  container serves only static files.

### State machine

```
pending <--> reviewing
pending / reviewing --> closed   (closed is terminal, no reopening)
```

The frontend uses it to decide which buttons to show; the API uses its
own copy to make the final call (illegal transitions get 409 and are
written to the audit log as `case.status_rejected`).

### RBAC

Roles: `analyst` (read-only), `reviewer` (create + transition),
`admin` (also `audit.view`). Three lines of defence: the permission
guard blocks direct URL entry, `*appHasPermission` hides the buttons,
and the API rejects writes from read-only roles with 403. Every create /
transition / rejected transition is written to the audit log (`/audit`,
admin only). The top-bar role switcher is a demo stand-in for real
login/SSO.

### Config & feature flags

`ConfigService` serves defaults synchronously and overlays the remote
`public/app-config.json` in the browser (SSR render uses defaults only).
Flags: `caseCreate`, `auditLog`. Title length rules are config-driven
(high-risk titles ≥ 8 chars + note required, others ≥ 4). The API
enforces the same validation rules server-side.

## Getting started

Prerequisites: Node `^20.19.0 || ^22.12.0 || ^24.0.0`, npm 10+.

```bash
npm install

npm run dev:all      # host (4200) + cases remote (4201) + API (3333)
npm run dev          # host only (cases routes show the fallback page)
npm run dev:api      # API only
npm run build        # development build (host)
npm run build:prod   # production build, host (budgets enforced)
npx nx build cases-remote --configuration=production   # remote build
npm run test         # unit tests (Vitest, 48 tests)
npm run test:e2e     # Playwright E2E, Chromium only (8 tests)
npm run lint:all     # lint all 10 projects
```

Open http://localhost:4200. The remote also runs standalone at
http://localhost:4201 (its own shell, same pages) for isolated
development. Note: proxy and federation configuration is only read when
the dev servers start — restart `npm run dev:all` after changing
`proxy.conf.json`, `federation.config.js` or `project.json`.

First E2E run needs the Playwright browser once:

```bash
npx playwright install chromium
```

Then `npm run test:e2e` starts all three servers itself (Playwright
`webServer`); each test resets the API data via `POST /api/__reset`
first, so tests are independent of run order and leftover state.

## Performance budgets

Production build enforces `initial` 350 kB (warning) / 500 kB (error)
on the host.

## Docker

Two images, built and deployed independently:

- **Host** (`Dockerfile`) — multi-stage: build the SSR production
  bundle, then ship only production dependencies + the built output.
  The container starts through the federation-generated `fstart.mjs`
  entry in the server output directory (it registers the Node import
  map before loading `server.mjs`; running `server.mjs` directly fails
  because the externalised `@angular/*` packages are not linked). The
  SSR server listens on `$PORT` (default 4000) and mounts the API
  same-origin (`SERVE_API=true` is baked into the image).
- **Remote** (`Dockerfile.remote`) — builds the remote bundle and serves
  it with nginx: CORS `*` (the host loads it cross-origin),
  `remoteEntry.json` uncached so new deploys are picked up immediately,
  hashed JS/CSS cached immutably, SPA fallback for deep links.

```bash
docker build -t risk-ops:latest .
docker run --rm -p 4000:4000 \
  -e CASES_REMOTE_URL=http://localhost:8080/remoteEntry.json \
  risk-ops:latest

docker build -f Dockerfile.remote -t risk-ops-cases-remote:latest .
docker run --rm -p 8080:8080 risk-ops-cases-remote:latest
# open http://localhost:4000
```

Environment variables (host):

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `4000` | SSR server port |
| `SERVE_API` | unset (dev) / `true` (Docker) | Mount the API on the SSR server |
| `CASES_REMOTE_URL` | `http://localhost:4201/remoteEntry.json` | Where the production manifest points the host for the cases remote |
| `NG_ALLOWED_HOSTS` | `localhost,127.0.0.1` | SSR Host-header allowlist (SSRF protection); set to your domain when deploying |
| `API_TARGET` | `http://localhost:3333` | Where the dev SSR server forwards `/api` |
| `API_DELAY_MS` | `400` | Artificial API latency; `0` disables |

The remote container takes no configuration besides `PORT`
(default 8080, injected by the platform).

## CI/CD

GitHub Actions (`.github/workflows/ci.yml`), triggered on push to
`main` and on pull requests:

1. **quality** — lint (10 projects), unit tests, production builds of
   both host and remote (performance budgets enforced).
2. **e2e** — Playwright Chromium against host + remote + API.
3. **deploy** (main only, needs quality + e2e) — builds both images,
   pushes them to GHCR tagged with the commit SHA and `latest`, then
   deploys to Render via its API: **remote first**, wait until live,
   then host, so the host never points at a remote that is not up yet.
   Smoke checks afterwards: host `/api/health`, remote
   `/remoteEntry.json`, host `/federation.manifest.json`.

If the Render variables/secrets are not configured, the deploy job only
pushes images and skips deployment — that is how the remote image is
published before its service exists. Rollback is redeploying the
previous SHA image, independently per service.

Required GitHub configuration: secret `RENDER_API_KEY`; variables
`RENDER_SERVICE_ID`, `RENDER_SERVICE_URL`, `RENDER_REMOTE_SERVICE_ID`,
`RENDER_REMOTE_SERVICE_URL`. The host service also needs
`NG_ALLOWED_HOSTS` and `CASES_REMOTE_URL` set in its environment.

## Deploying for real

1. **Persistence** — swap the API's in-memory array for a database.
   The router's endpoints and contract stay the same; the frontend
   does not change.
2. **Auth** — replace the demo role switcher and `x-user-role` header
   with real login/SSO and a verified token; keep the server-side
   permission checks.
3. **Config** — serve `app-config.json` from your config centre, or
   inject it at deploy time; the app already reads it at startup.
4. **Reverse proxy / TLS** — put the containers behind Nginx / your
   cloud load balancer, terminate TLS there, and set
   `NG_ALLOWED_HOSTS=your.domain`.
5. **Shared state contract** — if host and remote must share the store /
   audit log instances, expose them through a versioned shared contract
   (or move the audit log server-side) instead of bundling per side.

## Known limitations

- API data is in memory; restarting the API resets to the 8 seed cases.
- Audit log is client-side only (per browser session) and, since the
  federation split, per side (host and remote each keep their own).
- Cases/audit routes render on the client; only the dashboard is SSR.
  Client hydration is disabled during the federation pilot.
- Demo auth (role switcher, role header instead of a verified token).
- No error tracking / metrics yet.
- Shared UI is thin; no design system, no i18n pass yet.
