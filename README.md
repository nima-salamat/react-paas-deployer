# React PaaS Deployer

Web dashboard for the self-hosted **PaaS Deployer** platform.  
Manage services, deploys, volumes, networks, plans, and curated Ready Apps against the Django control plane.

Backend:  
[django-paas-deployer](https://github.com/nima-salamat/django-paas-deployer)

Architecture proposal (not implemented yet):  
[Git Hosting and PaaS source deployment feasibility](https://github.com/nima-salamat/django-paas-deployer/blob/master/documentation/proposals/git-hosting-paas-feasibility.md)
Implementation review (not implemented yet):  
[Git Hosting implementation gap analysis](https://github.com/nima-salamat/django-paas-deployer/blob/master/documentation/proposals/git-hosting-implementation-gap-analysis.md)

---

## Purpose

This app is the operator UI for a Docker-based PaaS:

- Sign in (JWT, optional OTP / invite flows from the API)
- Browse **plans** and create **services**
- Upload **deploys** (ZIP), select a version, start / stop / rebuild
- Watch **live logs** and deployment progress over WebSockets
- Manage **private networks** and **exclusive volumes** with plan storage quotas
- Deploy curated **Ready Apps** through a schema-driven wizard
- Profile and theme (light / dark / system)

It is built as a responsive SPA so the same workflows work on desktop and mobile.

---

## How it works

```
Browser (this app)
    │  REST (axios + JWT refresh)
    │  WebSocket (service logs, deploy events)
    ▼
Django API  →  Celery  →  Docker
```

1. User authenticates; session-bound access/refresh tokens are stored in `localStorage`, and legacy sessionless credentials are cleared.
2. API helper refreshes access tokens through the backend session endpoint and retries the original request once after `401`.
3. Service list and detail pages poll status and open WS streams when needed.
4. The plan wizard creates the Service first; it then attaches selected existing volumes and creates new volume drafts with the returned Service id, so the backend can enforce plan storage quota.
5. Ready Apps use the existing catalog/deployment pipeline; the browser never becomes a Docker/Compose execution layer.
6. Settings UI enforces the same volume rules as the API.

---

## Features

- **Home** – product overview and entry points
- **Services** – card/list views, filters (app vs database), start/stop, edit dialog
- **Service detail** – overview, create/select deploys, live logs, settings (network, volumes, plan)
- **Ready Apps** – curated application catalog, schema-driven configuration wizard, resource review and installation workspace
- **Volumes & networks** – dedicated management pages
- **Plans** – choose resource plans before creating a service
- **Auth** – sign-in / sign-up flow aligned with backend login settings
- **Floating navigation** – quick links; mobile service FAB for section switching
- **Theming** – light, dark, or system preference

---

## Stack

- React 19
- Vite 7
- React Router 7
- MUI 7 (+ icons, date pickers)
- Axios
- Framer Motion
- Emotion

---

## Requirements

- Node.js 20.19+
- A running [django-paas-deployer](https://github.com/nima-salamat/django-paas-deployer) API

---

## Quick start

```bash
git clone https://github.com/nima-salamat/react-paas-deployer.git
cd react-paas-deployer

cp .env.example .env
# Set VITE_API_BASE to your API host (no protocol), e.g. api.example.com

npm install
npm run dev
```

Build for production:

```bash
npm run build
npm run preview
```

Docker (optional):

```bash
cp .env.example .env
# Set VITE_API_BASE to the public Django API hostname before building.
docker compose -f docker-compose.yaml up --build
```

The Vite client embeds its `VITE_*` configuration during image build. Docker Compose passes the public settings as build arguments and to the Node server; a missing `VITE_API_BASE` stops Compose instead of producing an image that calls `https://undefined`. Changing the API host or other Vite settings requires rebuilding the image:

```bash
docker compose -f docker-compose.yaml up --build
```

The local `.env` file is excluded from the Docker build context. Pass configuration only through the explicit Compose build/runtime settings below. Never put secrets in `VITE_*` variables: Vite embeds them in browser-visible assets.

---

## Environment

From `.env.example`:

| Variable | Description |
|----------|-------------|
| `VITE_API_BASE` | **Required.** Public API hostname without a scheme, e.g. `api.example.com`. Embedded in the React bundle at build time. |
| `VITE_API_ORIGIN` | Optional full API origin; used by the Vite development WebSocket proxy and Node-side public documentation rendering. Defaults to `https://` plus `VITE_API_BASE`. |
| `VITE_DEPLOY_BASE` | Public deployment domain base (optional UI display) |
| `VITE_APP_NAME` | Product name shown in the UI |
| `VITE_APP_DESCRIPTION` | Short marketing description |
| `VITE_APP_URL` | Canonical frontend URL |
| `VITE_APP_PREVIEW` | Open Graph / preview image URL |
| `DOCKERFILE_NPM_MIRROR` | npm registry used during Docker image build |
| `NODE_MAX_OLD_SPACE_SIZE` | Node heap size in MiB for the production Vite build |

The client talks to the backend over HTTPS using `VITE_API_BASE` (auth, services, volumes, networks, plans, WebSockets and Ready Apps). These values are public deployment configuration, not credentials.

---

## Main routes

| Path | Screen |
|------|--------|
| `/` | Home |
| `/services` | Service list |
| `/service/:id` | Service detail (overview, deploys, logs, settings) |
| `/volumes` | Volumes |
| `/networks` | Networks |
| `/plans` | Plans |
| `/signin_or_signup` | Authentication |
| `/profile` | User profile |
| `/aboutUs` | About |

Dashboard routes include:

| Path | Screen |
|------|--------|
| `/dashboard` | Dashboard overview |
| `/dashboard/ready-apps` | Ready Apps catalog |
| `/dashboard/ready-apps/:id` | Ready App detail |
| `/dashboard/ready-apps/installations/:id` | Ready App installation workspace |
| `/dashboard/services` | Services workspace |
| `/dashboard/networks` | Networks workspace |
| `/dashboard/volumes` | Volumes workspace |
| `/dashboard/plans` | Plans |
| `/dashboard/tickets` | Tickets |
| `/dashboard/profile` | Profile |

---

## Ready Apps

Ready Apps are curated, platform-approved application recipes backed by the Django `app_catalog` subsystem.

The frontend flow is:

```
Ready Apps
  → Product detail
  → Configure
  → Resources
  → Review
  → Deploy
  → Installation workspace
```

The wizard is generic and schema-driven. Backend field types map to reusable controls, while resource calculations, database plan selection, public hostname policy, validation and installation lifecycle remain server-authoritative.

The frontend does not accept arbitrary Compose files through this workflow and does not contain per-application wizard implementations.

See the full frontend guide in [documentation/ready-apps.md](documentation/ready-apps.md).  
The backend contract is documented in [django-paas-deployer/documentation/apps/app_catalog/ready-apps.md](https://github.com/nima-salamat/django-paas-deployer/blob/master/documentation/apps/app_catalog/ready-apps.md).

---

## UX notes

- **Desktop:** sidebar / full panels for service sections.
- **Mobile:** compact header + bottom sheet via a service FAB (mirrored to the global floating nav).
- **Volumes:** create, attach, detach, delete; metadata edit only when the backend allows (Docker volume not provisioned / container not running).
- **Logs:** service stream + deploy event history with mobile-friendly layout.
- **Ready Apps:** installation progress belongs to the application workspace; detailed service operations continue in the normal Service Detail screen.

---

## Documentation

Engineering documentation is maintained under [documentation/](documentation/README.md).

The frontend documentation covers routes, component responsibilities, API integration and UI extension rules.

The Django repository is authoritative for backend Ready Apps semantics, including catalog publication, secrets, resources, hostnames, installation state and runtime behavior.

---

## Related repository

Control plane and orchestrator:

**https://github.com/nima-salamat/django-paas-deployer**

---

## License

No license file is published in the repository yet. Add one if you intend to open the project for reuse.

---

## SEO architecture

SEO is treated as a build/runtime contract rather than a collection of page-level meta tags.

- `src/seo-config.js` is the route metadata and indexability source of truth.
- `vite-prerender-plugin` generates real HTML for the indexable public marketing routes at build time.
- The prerendered HTML contains the actual React page structure, canonical metadata, Open Graph/Twitter metadata, and JSON-LD.
- `server.js` serves a prerendered route directly when the build produced and marked it; otherwise it falls back to dynamic rendering.
- Historical `/amp` URLs permanently redirect to the canonical home URL. AMP is no longer published.
- Private application routes are explicitly `noindex` and are excluded from the XML sitemap.
- Public documentation pages remain dynamic because their content is managed by the Django API. A successful document response is cached in-process; a transient API failure returns HTTP 503 instead of falsely turning an existing document into a 404.
- `scripts/seo-audit.mjs` verifies the generated public HTML after every build.

Build and validate:

```bash
npm ci
npm run test:auth
npm run test:service-detail
npm run lint
npm run build
npm run seo:check
npm run start   # node server.js → port 3000
```

The service-detail regression suite includes source-level contracts for the centralized API/error layer and critical callback/state declarations; ESLint remains the parser/build gate for JSX syntax.

For production, the edge proxy should canonicalize the public host (HTTPS and the preferred hostname) before requests reach Node. Keep application routing and SEO redirects at the same canonical URL policy.

Do not add hidden keyword blocks or crawler-only content. The prerendered HTML is the same React UI that users receive, followed by normal client-side bootstrapping.
