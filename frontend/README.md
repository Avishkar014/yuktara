# Yuktara Frontend

The Yuktara frontend is a React 19, React Router 7, TypeScript 6, and Vite 8
single-page application. It provides role-aware workspaces for workforce,
projects, resource requests, matching, allocations, analytics, notifications,
audit history, and user administration.

## Requirements

- Node.js `22.22.3` or newer within major version 22
- npm
- A running Yuktara backend for API-backed development

## Local development

```powershell
cd D:\tcsxploreproject\yuktara\frontend
npm ci
npm run dev
```

The frontend runs at `http://localhost:5173` by default. The Vite development
server proxies `/api` to `http://127.0.0.1:4000`; set
`VITE_API_PROXY_TARGET` only when the backend uses another local address.

## Package scripts

| Script | Purpose |
|---|---|
| `npm run dev` | Start the Vite development server |
| `npm run build` | Run `tsc -b && vite build` |
| `npm run preview` | Serve the local production build for preview |
| `npm test` | Run the Vitest suite |
| `npm run lint` | Run ESLint |

## API communication

The Axios API and authentication clients use:

```text
baseURL = VITE_API_BASE_URL || "/api"
withCredentials = true
```

`VITE_API_BASE_URL` is embedded when the frontend is built:

- leave it unset or set it to `/api` for same-origin hosting;
- set it to an explicit public HTTPS API origin for an approved cross-origin
  deployment.

The access token is held in memory. The refresh token is stored only in the
backend's HTTP-only cookie, so API clients must continue to send credentials.

## Production hosting requirements

The repository does not contain a production web-server or hosting
configuration. The selected platform must:

- serve `frontend/dist`;
- terminate HTTPS;
- provide SPA fallback to `index.html` for application routes;
- route `/api/*` to the backend when using the default same-origin base URL;
- protect deployment credentials and build-time variables.

The planned staging topology uses CloudFront and S3 for the frontend and an
Application Load Balancer for `/api/*`. It is described in
[docs/DEPLOYMENT.md](../docs/DEPLOYMENT.md).

## Verification

```powershell
npm test
npm run lint
npm run build
```

The production build performs TypeScript project compilation before the Vite
build and writes deployable assets to `frontend/dist`.

## Architecture and security

- Backend authorization is the security boundary. Frontend route and
  permission guards provide navigation and usability controls.
- The browser stores the short-lived access token in memory, not in local
  storage or session storage.
- The refresh cookie is HTTP-only and rotates through the backend.
- Production cross-origin deployments require HTTPS, secure cookies, and
  exact backend CORS origins.

See:

- [Architecture](../ARCHITECTURE.md)
- [Security guide](../docs/SECURITY.md)
- [Project README](../README.md)
- [Design system](../design-system.md)

## Deployment status

The frontend build and runtime configuration are implemented. Hosting,
edge-routing, artifact publication, and deployment automation remain pending
implementation.
