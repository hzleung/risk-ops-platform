# Risk Ops Platform

A large-company-style Angular monorepo: a risk operations workbench
(Risk-Compliance / CIB domain) built to practice production-grade Angular —
domain-driven libraries, a single signal store, RBAC with an audit trail,
remote config with feature flags, a real HTTP API, SSR with server-side
data fetching, and a test pyramid with enforced performance budgets.

> Status: the app talks to a **real HTTP API** (Express, in this repo).
> Data lives in the API process's memory (8 seed cases) and resets when
> the API restarts — no database or domain needed for local development.
> The frontend only ever calls relative `/api` URLs; how those reach the
> API depends on the environment (see below).

## Tech stack

| Layer     | Choice                                                                                    |
| --------- | ----------------------------------------------------------------------------------------- |
| Framework | Angular 21 (standalone, zoneless, OnPush)                                                 |
| Monorepo  | Nx 22                                                                                     |
| State     | NgRx Signals Store (`@ngrx/signals`) — single source of truth                             |
| Async     | RxJS 7 (retry, `switchMap`, debounced search)                                             |
| Backend   | Express 4 API (`libs/server/cases-api`), in-memory seed data                              |
| Tests     | Vitest (unit) + Playwright (E2E, Chromium)                                                |
| Rendering | SSR (server-rendered data pages) + prerendered static pages, hydration with TransferState |
| Runtime   | Node 20.19 / 22.12 / 24, Express SSR server                                               |

## Architecture

```
apps/risk-ops/            App shell: routes, top bar, role switcher (demo), SSR server
apps/risk-ops-api/        Standalone API server for local dev (port 3333)
apps/risk-ops-e2e/        Playwright E2E (8 cases, Chromium only)
libs/core/                Auth, RBAC, interceptors, logger, remote config
libs/shared/ui/           Shared directives (*appHasPermission, *appFeatureFlag)
libs/shared/data-access/  CasesStore, CaseService (HttpClient), audit log
libs/features/cases/      Case list / detail / create form / audit page
libs/features/dashboard/  Dashboard (same store as the list)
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
import — the project is micro-frontend-ready, but not split yet (that is
a deliberate later step). The backend deliberately does **not** import
frontend code either: both sides keep their own copy of the case model
and the state machine, aligned by the JSON contract.

### API

| Endpoint                      | Notes                                                |
| ----------------------------- | ---------------------------------------------------- |
| `GET /api/health`             | `{ ok, total }`                                      |
| `GET /api/cases`              | List                                                 |
| `GET /api/cases/:id`          | Detail, 404 if missing                               |
| `POST /api/cases`             | Create; server assigns the id, validates (400)       |
| `PATCH /api/cases/:id/status` | Transition; state machine enforced server-side (409) |
| `POST /api/__reset`           | Dev/E2E only: restore seed data                      |

Writes require an `x-user-role` header of `reviewer` or `admin`
(otherwise 403) — the frontend auth interceptor attaches the current
role to every request. Every request has an artificial 400 ms delay so
loading states are visible (`API_DELAY_MS=0` disables it).

How `/api` reaches the API:

- **Local dev** — the API runs as its own process on port 3333
  (`npm run dev:api`); the frontend dev server proxies `/api` to it
  (`proxy.conf.json`). Because dev-server middleware order is not
  guaranteed across environments, the SSR Express app _also_ forwards
  `/api` to 3333 when it sees the request first. Either way there is
  exactly one API instance.
- **Docker** — `SERVE_API=true` mounts the same router on the SSR
  server, same origin, single container.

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

### SSR data flow

Data pages (`/dashboard`, `/cases`, `/cases/:id`) are server-rendered:
the store fetches from the API during SSR (an interceptor rewrites
relative `/api` URLs to the request origin), the HTML ships with real
data, and the fetched cases ride along in TransferState so hydration
reuses them without a second request. Static pages (create form, audit)
are prerendered. If the API is down, the server renders the error state
with a retry button instead of wrong numbers.

## Getting started

Prerequisites: Node `^20.19.0 || ^22.12.0 || ^24.0.0`, npm 10+.

```bash
npm install

npm run dev:all      # frontend (4200) + API (3333) together
npm run dev          # frontend only
npm run dev:api      # API only
npm run build        # development build
npm run build:prod   # production build (budgets enforced)
npm run test         # unit tests (Vitest, 48 tests)
npm run test:e2e     # Playwright E2E, Chromium only (8 tests)
npm run lint         # lint
```

Open http://localhost:4200. Note: proxy configuration is only read when
the dev server starts — restart `npm run dev:all` after changing
`proxy.conf.json` or `project.json`.

First E2E run needs the Playwright browser once:

```bash
npx playwright install chromium
```

Then `npm run test:e2e` starts both servers itself (Playwright
`webServer`); each test resets the API data via `POST /api/__reset`
first, so tests are independent of run order and leftover state.

## Performance budgets

Production build enforces `initial` 350 kB (warning) / 500 kB (error).

## Docker

Multi-stage image: build the SSR production bundle, then ship only
production dependencies + the built output. The SSR server listens on
`$PORT` (default 4000) and mounts the API same-origin
(`SERVE_API=true` is baked into the image).

```bash
docker build -t risk-ops:latest .
docker run --rm -p 4000:4000 risk-ops:latest
# open http://localhost:4000
```

Environment variables:

| Variable           | Default                       | Purpose                                                                        |
| ------------------ | ----------------------------- | ------------------------------------------------------------------------------ |
| `PORT`             | `4000`                        | SSR server port                                                                |
| `SERVE_API`        | unset (dev) / `true` (Docker) | Mount the API on the SSR server                                                |
| `NG_ALLOWED_HOSTS` | `localhost,127.0.0.1`         | SSR Host-header allowlist (SSRF protection); set to your domain when deploying |
| `API_TARGET`       | `http://localhost:3333`       | Where the dev SSR server forwards `/api`                                       |
| `API_DELAY_MS`     | `400`                         | Artificial API latency; `0` disables                                           |

## Deploying for real

1. **Persistence** — swap the API's in-memory array for a database.
   The router's endpoints and contract stay the same; the frontend
   does not change.
2. **Auth** — replace the demo role switcher and `x-user-role` header
   with real login/SSO and a verified token; keep the server-side
   permission checks.
3. **Config** — serve `app-config.json` from your config centre, or
   inject it at deploy time; the app already reads it at startup.
4. **Reverse proxy / TLS** — put the container behind Nginx / your cloud
   load balancer, terminate TLS there, and set
   `NG_ALLOWED_HOSTS=your.domain`.

## Known limitations

- API data is in memory; restarting the API resets to the 8 seed cases.
- Audit log is client-side only (per browser session).
- Demo auth (role switcher, role header instead of a verified token).
- No CI pipeline yet, no error tracking / metrics.
- Shared UI is thin; no design system, no i18n pass yet.
