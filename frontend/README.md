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

Phase 25 adds employee-profile management for domain experience and preferred
locations, work modes, domains, and roles. Resource-request create/edit
forms now capture a required domain and preferred domains. Candidate matching
results show the domain and preference contributions in a dedicated
"Matching bonuses" section.

Phase 26 adds the Certification Reimbursement workspace:

- `/my-reimbursements` provides employee draft creation, draft editing,
  submission, cancellation, status filtering, history, and request details;
- `/certification-reimbursements` provides the L&D review queue, status
  filters, approval/rejection remarks, approval, rejection, and mark-paid
  actions.

The views use the existing Material UI design system, Axios client, and
TanStack Query cache. No additional UI library is introduced.

Phase 27 adds private resume/document management to the employee profile:

- employees can upload, replace, download, and delete their own PDF/DOCX
  resume;
- Project Managers can list and download employee resumes where permitted;
- Resource Managers and Administrators can manage another employee's resume;
- the UI displays filename, type, size, and upload date, with client-side
  5 MB/type validation, upload progress, empty states, and error feedback.

Downloads use authenticated blob responses. Resume files are never linked
through public static URLs.

Phase 29 adds the L&D learning workspace:

- `/learning` is available to users with `learning.recommendations.manage`;
- L&D users can select an active employee, inspect missing and
  under-proficient skills, review severity and gap explanations, filter
  recommendations, and assign a learning activity;
- the employee profile contains a "My learning recommendations" section
  with target proficiency, status, progress, explanation, and the permitted
  accept, progress, complete, and dismiss actions.

The learning UI uses the existing Material UI design system, Axios client,
and TanStack Query cache. Recommendation assignment validates the activity,
provider, estimated hours, and optional HTTPS resource URL in the browser;
the backend remains authoritative for permissions, ownership, severity,
duplicate prevention, and status transitions.

Phase 30 adds Resource-Manager auto-allocation to the Allocation Engine:

- the `Auto-allocate` action is visible only with `allocations.manage`;
- the preview shows remaining positions, ranked score, criterion-level
  explanations, capacity, and eligible candidates;
- candidates can be selected/deselected and their allocation percentage can
  be adjusted before confirmation;
- a separate confirmation dialog states that eligibility and capacity are
  revalidated transactionally;
- the result identifies the number of confirmed allocations and unfilled
  positions.

The existing manual match, shortlist, and pending-allocation workflow remains
available and unchanged.

The access token is held in memory. The refresh token is stored only in the
backend's HTTP-only cookie, so API clients must continue to send credentials.

## Production hosting requirements

The local Docker foundation includes an unprivileged NGINX image that serves
the Vite output, provides SPA fallback, and proxies `/api/*` to the backend.
See [docs/DOCKER.md](../docs/DOCKER.md).

The final managed hosting platform must still:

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
- [Docker staging foundation](../docs/DOCKER.md)
- [Project README](../README.md)
- [Design system](../design-system.md)

## Deployment status

The frontend production image and unprivileged NGINX runtime are implemented
for local Compose staging rehearsal. See
[docs/DOCKER.md](../docs/DOCKER.md). AWS hosting, artifact publication, and
deployment automation remain pending implementation.

## Resource-request lifecycle UI

The Resource Requests workspace includes customer-interview status, scheduled
date and outcome controls, an authorized overdue-expiry trigger, and expired
request filtering. The Allocation Engine displays the selected request's
interview requirement beside matching and shortlist workflows.
