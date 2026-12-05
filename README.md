# Yuktara

Yuktara is an enterprise workforce and resource-allocation platform. It supports
project and resource-request management, employee matching, allocation
lifecycle management, employee self-service, skills and certifications,
analytics, notifications, and immutable audit history.

The application is split into two independently installed workspaces:

- `backend/` — NestJS REST API, Prisma ORM, PostgreSQL, Jest
- `frontend/` — React and TypeScript SPA, Vite, Material UI, TanStack Query,
  Vitest

There is no root-level npm workspace or root `package.json`. Run npm commands
from `backend/` or `frontend/`.

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, TypeScript 6, Vite 8, Material UI 9 |
| Frontend data/testing | TanStack Query, React Hook Form, Vitest, Testing Library |
| Backend | NestJS 12, TypeScript, Express |
| Database | PostgreSQL, Prisma ORM 7 |
| Authentication | JWT access tokens, rotating HTTP-only refresh cookie, bcrypt |
| Validation | `class-validator`, `class-transformer` |
| Testing | Jest, ts-jest, Nest HTTP authorization tests, Vitest |

Node.js 22.22.3 is required. The root `.nvmrc` and both package manifests pin the
 supported range to `>=22.22.3 <23`; CI uses Node.js `22.22.3`.

## Core Workflows

### Project Manager

- Create, view, and edit projects.
- Create and submit resource requests.
- Review request status and approval history.
- View matching results for eligible approved requests.
- Shortlist eligible candidates and initiate allocations when authorized.
- Shortlisting requires `allocations.initiate` or `allocations.manage`.

### Resource Manager

- Review submitted resource requests.
- Approve or reject requests with comments and rejection reasons.
- Review employee matches and explanations.
- Shortlist and recommend eligible candidates.
- Manage allocations, confirmations, and conflicts.
- Access workforce analytics.

### Employee

- View and update permitted fields on their own profile.
- Manage their own skills and certifications.
- View only their own allocations and permitted resource requests.
- Cannot access another employee's private records.

### Learning and Development

- Read the employee directory.
- Read and manage the skill catalogue.
- Cannot administer users or allocation management.

### Administrator

- Manage users, account status, roles, and role permissions.
- Access audit history and all operational modules.
- The `ADMIN` role permission set is intentionally immutable.

## RBAC Model

Authorization is enforced by the backend independently of frontend visibility.
The API applies global JWT and permission guards. Frontend route guards,
permission-aware navigation, and disabled/hidden actions provide a matching
user experience but are not the security boundary.

### Roles

| Role | Effective permissions |
|---|---|
| `ADMIN` | All platform permissions |
| `PROJECT_MANAGER` | `employees.read.all`, `skills.read`, `requests.read`, `requests.manage`, `allocations.read`, `allocations.initiate`, `projects.read`, `projects.manage` |
| `RESOURCE_MANAGER` | `employees.read.all`, `employees.manage`, `skills.read`, `requests.read`, `requests.approve`, `allocations.read`, `allocations.initiate`, `allocations.manage`, `projects.read`, `projects.manage`, `analytics.read` |
| `LEARNING_AND_DEVELOPMENT` | `employees.read.all`, `skills.read`, `skills.manage` |
| `EMPLOYEE` | `employees.read.own`, `employees.update.own`, `skills.read`, `requests.read`, `allocations.read` |

The legacy role name `LEARNING_DEVELOPMENT` is normalized to
`LEARNING_AND_DEVELOPMENT` by the frontend. Bootstrap data currently contains
both names with equivalent permissions for backward compatibility.

Permissions are read from PostgreSQL for every authenticated request. Backend
authorization therefore reflects permission changes without requiring a new
access token. The frontend navigation reflects those changes after the
session is refreshed.

### Protected Frontend Routes

| Route | Required access |
|---|---|
| `/resource-requests` | `requests.read` |
| `/employee-directory` | `employees.read.all` |
| `/skills-repository` | `skills.read` |
| `/allocations` | `allocations.read` |
| `/projects` | `projects.read` |
| `/analytics` | `analytics.read` |
| `/audit-logs` | `audit.read` |
| `/employees/bulk-upload` | `employees.manage` |
| `/employees/new` | `employees.manage` |
| `/employees/:id` | `employees.read.all`; edits still require `employees.manage` |
| `/my-profile` | `employees.read.own` and a linked employee profile |
| `/admin/users` | `users.manage` and the `ADMIN` role |

## Allocation Business Rules

Backend services own matching and allocation validation; the frontend does not
duplicate those algorithms.

- Employee allocation cannot exceed 100 percent for overlapping periods.
- An allocation cannot begin before the employee hire date.
- Allocation dates must fall within the approved resource-request dates.
- Employee matching and allocation creation require an approved resource request.
- Project Managers initiate allocations as pending; Resource Managers confirm them.
- Mandatory skills and certification validity are evaluated during matching.
- Duplicate and conflicting allocations are rejected.
- Allocation creation and confirmation use transactional validation and
  locking where required by the service implementation.
- Allocation history and audit history are retained.
- Client-supplied actor identifiers cannot replace the authenticated actor.

Candidate shortlisting and recommendation use persisted shortlist state on the
resource request. The shortlist API authorizes Project Managers through
`allocations.initiate` and Resource Managers through `allocations.manage` (or
their equivalent allocation-initiation permission). Resource Manager
confirmation and allocation modification remain restricted to
`allocations.manage`.

## Repository Structure

```text
yuktara/
├── backend/
│   ├── prisma/
│   │   ├── migrations/          # Ordered PostgreSQL migrations
│   │   └── schema.prisma        # Application data model
│   ├── scripts/
│   │   └── bootstrap-admin.js   # Explicit administrator bootstrap
│   ├── src/
│   │   ├── allocations/         # Matching and allocation lifecycle
│   │   ├── analytics/           # Workforce dashboards
│   │   ├── audit/               # Immutable audit APIs and services
│   │   ├── auth/                # JWT authentication and guards
│   │   ├── employees/           # Directory and employee self-service
│   │   ├── notifications/       # User-scoped notifications
│   │   ├── projects/            # Project management
│   │   ├── resource-request/    # Request and approval workflow
│   │   ├── skills/              # Skill catalogue
│   │   └── users/               # User, role, and permission management
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── admin/               # User and role administration
│   │   ├── allocations/         # Matching and allocation workspace
│   │   ├── api/                 # Axios client and API definitions
│   │   ├── auth/                # Session, roles, and route guards
│   │   ├── employees/           # Directory and profile screens
│   │   ├── pages/               # Role dashboard and forbidden page
│   │   ├── projects/            # Project management
│   │   ├── queries*/            # TanStack Query hooks
│   │   ├── resource-requests/   # Request and approval workflow
│   │   └── skills-repository/   # Skill catalogue
│   └── package.json
├── infra/                       # Empty future-infrastructure scaffold
├── .github/workflows/           # CI workflows
├── ARCHITECTURE.md
├── design-system.md
└── STEP1_BRD_ANALYSIS.md
```

## Prerequisites

- Node.js `22.22.3` or newer within major version 22 (see root `.nvmrc`)
- npm
- PostgreSQL
- A configured backend `.env` file

Docker, Docker Compose, NGINX, Redis, and Kubernetes are not implemented or
required by the current backend or frontend runtime. The empty
`infra/docker/nginx/` directory is only a future-infrastructure scaffold.

## Local Setup

### 1. Configure the backend

```powershell
cd D:\tcsxploreproject\yuktara\backend
Copy-Item .env.example .env
```

Set at least:

```dotenv
DATABASE_URL="postgresql://user:password@localhost:5432/yuktara?schema=public"
JWT_ACCESS_SECRET="replace-with-at-least-32-random-characters"
JWT_ACCESS_TTL_SECONDS=900
JWT_REFRESH_TTL_DAYS=7
REFRESH_COOKIE_NAME=yuktara_refresh
CORS_ORIGINS="http://localhost:5173"
COOKIE_SECURE=false
TRUST_PROXY_HOPS=0
```

Do not commit `.env` files or expose credentials in logs or documentation.

### 2. Install dependencies

```powershell
cd D:\tcsxploreproject\yuktara\backend
npm install

cd D:\tcsxploreproject\yuktara\frontend
npm install
```

### 3. Apply database migrations

Review the migration status before deployment:

```powershell
cd D:\tcsxploreproject\yuktara\backend
npx prisma migrate status
```

Apply committed migrations in a controlled environment:

```powershell
npx prisma migrate deploy
npx prisma generate
```

Do not apply migrations automatically in application startup. Do not reset,
truncate, or delete database data during normal deployment.

### 4. Start the applications

Backend:

```powershell
cd D:\tcsxploreproject\yuktara\backend
npm run dev
```

Frontend, in a second terminal:

```powershell
cd D:\tcsxploreproject\yuktara\frontend
npm run dev
```

Default local URLs:

- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:4000/api`
- Health check: `http://localhost:4000/api/health`

The Vite development server proxies `/api` to
`http://127.0.0.1:4000` by default. Override it with
`VITE_API_PROXY_TARGET` when required.

## Production Configuration

The production deployment host, process supervisor, reverse proxy, static
asset host, PostgreSQL service, secret manager, and backup schedule are not
implemented in this repository. They must be provided by the selected
platform.

### Required Environment Variables

Backend variables are injected into the API process by the deployment
platform. Do not place production values in this repository.

| Variable | Required | Purpose |
|---|---:|---|
| `NODE_ENV` | Yes | Set to `production` to enable production security validation and disable Swagger UI by default. |
| `DATABASE_URL` | Yes | PostgreSQL connection URL used by Prisma. Use a restricted production database role and TLS where the platform supports it. |
| `JWT_ACCESS_SECRET` | Yes | Secret used to sign access tokens. Must contain at least 32 characters and come from the platform secret manager. |
| `JWT_ACCESS_TTL_SECONDS` | Recommended | Access-token lifetime in seconds. Defaults to `900`. |
| `JWT_REFRESH_TTL_DAYS` | Recommended | Refresh-session and refresh-cookie lifetime in days. Defaults to `7`. |
| `REFRESH_COOKIE_NAME` | Recommended | HTTP-only refresh-cookie name. Defaults to `yuktara_refresh`. |
| `COOKIE_SECURE` | Yes | Must be `true` in production so the refresh cookie is HTTPS-only. |
| `CORS_ORIGINS` | Cross-origin only | Comma-separated exact frontend origins. Wildcards are rejected because credentialed requests are enabled. Production origins must use HTTPS. |
| `TRUST_PROXY_HOPS` | Proxy deployments | Exact number of trusted reverse-proxy hops. Keep `0` when the API is reached directly. |
| `PORT` | No | API port. Defaults to `4000` and must be between `1` and `65535`. |
| `SWAGGER_ENABLED` | No | Set to `false` to disable Swagger UI explicitly. It is disabled by default in production. |
| `SWAGGER_PATH` | No | Swagger UI route when documentation is explicitly enabled. Defaults to `api/docs`. |

Frontend variables are embedded at build time:

| Variable | Required | Purpose |
|---|---:|---|
| `VITE_API_BASE_URL` | No | API base URL. Defaults to `/api`, which is appropriate for same-origin hosting behind a reverse proxy. |
| `VITE_API_PROXY_TARGET` | No | Vite development-server proxy target only; it is not a production frontend setting. |

The administrator bootstrap command has a separate, one-time operator
configuration (`ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `ADMIN_DISPLAY_NAME`).
Those variables are not API runtime requirements and must not be supplied to
routine application startup.

### HTTPS, Proxy, CORS, and Cookie Requirements

- Terminate public TLS at a trusted reverse proxy, load balancer, or platform
  ingress. The Nest application does not create an HTTPS listener.
- Redirect public HTTP traffic to HTTPS.
- Set `COOKIE_SECURE=true` in production. The refresh cookie is HTTP-only and
  scoped to `/api/auth`.
- For a same-origin deployment, keep the default `VITE_API_BASE_URL=/api`
  and route `/api` to the backend at the HTTPS edge.
- For a cross-origin frontend/API deployment, configure every trusted frontend
  origin in `CORS_ORIGINS`. Do not use `*`; credentialed requests require
  exact origins.
- Set `TRUST_PROXY_HOPS` to the actual number of trusted proxies in front of
  the API. An incorrect value can cause client addresses to be derived from
  untrusted forwarded headers.
- Restrict the API and PostgreSQL to private network paths where possible,
  and use TLS for the PostgreSQL connection when the platform provides it.

### Database Deployment, Backup, and Restore

Application startup never applies migrations. Migration deployment is a
separate controlled release step:

1. Take a platform-managed or verified PostgreSQL backup and confirm that it
   can be restored in a non-production environment.
2. Run `npx prisma migrate status` against the intended production database
   and review pending migrations.
3. Run `npx prisma migrate deploy` as a dedicated deployment identity. Grant
   only the privileges needed to apply the committed migrations.
4. Run `npx prisma generate` when the Prisma schema or client changed, then
   build and deploy the application artifact.
5. Verify migration status, the public health endpoint, login, and a small
   set of read-only critical workflows.

Never use `prisma migrate reset`, truncate tables, or delete production data
as a normal deployment or rollback mechanism. Prefer a reviewed forward-fix
migration. If a restore is required, restore into a separate empty database
first, validate schema and representative workflows, and use an approved
cutover procedure. Because audit records are protected by an immutability
trigger, database restores must be planned explicitly so compliance history
is not accidentally lost or altered.

### Production Deployment Checklist

- [ ] CI passed for the exact commit being released.
- [ ] Node.js `22.22.3` is used for both builds.
- [ ] Backend and frontend production artifacts were built from the release
      commit.
- [ ] Production secrets were injected from the secret manager; no `.env`
      file or secret was copied into an artifact.
- [ ] `NODE_ENV=production`, `COOKIE_SECURE=true`, and a strong
      `JWT_ACCESS_SECRET` are set.
- [ ] `CORS_ORIGINS` contains only the required exact HTTPS origins, or the
      frontend and API are same-origin and no cross-origin origin is needed.
- [ ] `TRUST_PROXY_HOPS` matches the known ingress topology.
- [ ] HTTPS is terminated at the trusted edge and HTTP redirects to HTTPS.
- [ ] The reverse proxy forwards the required host/protocol headers and does
      not allow untrusted clients to spoof them.
- [ ] PostgreSQL connectivity, TLS, database-role privileges, and network
      restrictions were verified without exposing the connection string.
- [ ] A current backup exists and a restore has been tested in staging.
- [ ] `npx prisma migrate status` was reviewed and `npx prisma migrate deploy`
      completed as a separate controlled step.
- [ ] Swagger UI is disabled in production unless explicitly required.
- [ ] Health checks, graceful shutdown, log collection, and alerting were
      verified in the target platform.
- [ ] The frontend was served over HTTPS with SPA fallback routing to
      `index.html` and `/api` routed to the backend when using the default
      same-origin API URL.

## Administrator Bootstrap

The bootstrap script is an explicit administrative operation. It creates or
updates the supplied administrator account and synchronizes role-permission
records.

Required environment variables:

```dotenv
ADMIN_EMAIL="admin@example.com"
# Generate a unique local password; do not reuse or commit it.
# node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
ADMIN_PASSWORD="<paste-the-generated-local-password-here>"
ADMIN_DISPLAY_NAME="Platform Administrator"
```

Run it only when administrator provisioning is intended:

```powershell
cd D:\tcsxploreproject\yuktara\backend
npm run auth:bootstrap-admin
```

The script changes database data. Do not include it in routine application
startup, CI, or deployment health checks.

## API Overview

All application endpoints use the `/api` prefix.

| Area | Main endpoints |
|---|---|
| Authentication | `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `GET /auth/me` |
| Health | `GET /health` |
| Users and roles | `GET /users`, `GET /users/roles`, role/permission and account-status mutations |
| Employees | Employee directory, self-service `/employees/me`, CRUD, skills, certifications, bulk import |
| Projects | `GET/POST /projects`, `GET/PUT /projects/:id` |
| Resource requests | CRUD, request skills, approval history, `PATCH /resource-requests/:id/status` |
| Matching and allocations | `GET /allocations/matches/:resourceRequestId`, allocation CRUD and status changes |
| Skills | `GET/POST /skills`, `PUT /skills/:id` |
| Analytics | Monthly utilization, workforce dashboard, employee dashboard |
| Notifications | User-scoped list, unread count, read/read-all operations |
| Audit | Audit logs, individual records, retention policies |

Except for explicitly public authentication and health routes, API requests
require a valid bearer access token. Missing authentication returns `401`;
insufficient permission returns `403`.

## Testing

### Backend

```powershell
cd D:\tcsxploreproject\yuktara\backend
npm test -- --runInBand
npm run test:rbac
npm run build
```

`npm run test:rbac` starts the Nest HTTP authorization suite using the real
JWT and permission guards with stubbed application services. It verifies
`401`, `403`, authorized access, authenticated-actor handling, and multi-role
permission unions.

Two database integration suites are opt-in:

- `backend/src/audit/audit.integration.spec.ts`
- `backend/src/employees/bulk-import/bulk-import.integration.spec.ts`

They are skipped unless `RUN_DB_INTEGRATION=1` and a database is configured.
Those suites create or modify test data and must not be run against production.

#### Why the database integration suites remain skipped in CI

Both suites gate themselves on `RUN_DB_INTEGRATION=1` **and** a resolvable
`DATABASE_URL`, and they are excluded from the default `npm test` run by the
`testPathIgnorePatterns` entry in `backend/package.json`.

They remain skipped in CI because **no isolated test database is configured**
in this repository. The only `DATABASE_URL` present is the local development
database (`yuktara_db` on `localhost:5432`), and GitHub Actions runners have
no access to it. Unskipping them would require provisioning a throwaway
PostgreSQL instance (for example a `services:` container) and pointing
`DATABASE_URL` at it.

This is not only a convenience constraint. Both suites are **destructive by
design** and cannot be pointed at a shared database:

- `audit.integration.spec.ts` asserts that `AuditLog` rows are immutable, so
  the audit rows it creates can never be deleted — not even by the suite
  itself. They would accumulate permanently in whatever database it runs
  against.
- `bulk-import.integration.spec.ts` deliberately creates employees
  (`IT-BULK-<uuid>`) that are never deleted, and the audit trail it writes is
  likewise append-only.

Running either suite against a shared or development database would therefore
leave permanent, undeletable rows behind and would modify data that other
developers are using. The opt-in gate is the correct mechanism; it should be
removed only alongside the addition of a dedicated, disposable test database
and a CI job that provisions it.

### Frontend

```powershell
cd D:\tcsxploreproject\yuktara\frontend
npm test
npm run build
npm run lint
```

The frontend build runs TypeScript project compilation before the Vite
production build.

## Verification Status

As of December 5, 2026, the latest local verification run completed with:

- Backend: 183 standard tests passed across 36 suites; 9 opt-in database
  integration tests skipped in 2 suites.
- Backend HTTP RBAC suite: 27 tests passed.
- Backend Phase 10 security suite: 7 tests passed.
- Backend OpenAPI integration suite: 5 tests passed.
- Frontend: 112 tests passed (21 files).
- Backend production build (`nest build`): passed.
- Backend typecheck (`tsc --noEmit -p tsconfig.json`): passed.
- Frontend TypeScript and production build (`tsc -b && vite build`): passed.
- Prisma schema validation: passed without a database connection.
- Generated OpenAPI document: 57 paths and 127 schemas; all Phase 16 paths
  and schemas remain present.
- GitHub Actions YAML parsing: all three workflow files are valid.

The local shell exposed Node.js `20.19.5`, while the project and CI pin
Node.js `22.22.3`. The checks above passed on the available local runtime,
but the supported Node.js 22 build should also be confirmed in CI or the
deployment image before release.

These results are automated-test evidence. They are not a substitute for live
browser verification using real non-production accounts.

### CI Workflows

The repository has three GitHub Actions workflows under `.github/workflows/`,
each triggered on pull requests and pushes to `main`, using Node.js `22.22.3` with npm
caching and separate jobs:

| Workflow | Jobs |
|---|---|
| `test.yml` | `backend-unit`, `backend-rbac`, `backend-security`, `prisma-validate`, `dependency-audit`, `frontend` |
| `build.yml` | `backend`, `frontend` |
| `lint.yml` | `backend-typecheck`, `frontend` |

The backend jobs run `npx prisma generate` with a non-secret placeholder
`DATABASE_URL`. `backend/prisma.config.ts` resolves `DATABASE_URL` with
`env()` at config-load time and throws when it is missing, even though
generation never opens a database connection. The placeholder satisfies that
lookup only; no real credential is involved and no database is contacted.

`test.yml` additionally runs `npm run test:security` (Phase 10 rate-limit,
throttling, refresh-rotation, and security-header tests), `npx prisma
validate`, and `npm audit --audit-level=high` for both `backend` and
`frontend` (the audit job reads the lockfiles only and needs no install).

**These workflows have been validated locally against a simulated CI
environment (no `.env` present, placeholder `DATABASE_URL`), but they have not
yet been executed on GitHub Actions. Treat CI as unproven until the first
successful run appears on a pull request or on `main`.**

## Security Notes

- Never commit `.env`, database credentials, JWT secrets, tokens, or API keys.
- Use a random `JWT_ACCESS_SECRET` of at least 32 characters.
- Keep `COOKIE_SECURE=true` when the application is served over HTTPS.
- Restrict `CORS_ORIGINS` to trusted frontend origins.
- Set `TRUST_PROXY_HOPS` only for known reverse-proxy topologies.
- Keep audit records immutable and retain the database immutability trigger.
- Review role and permission changes through the administrator workflow.
- Do not use production credentials or accounts for automated tests.
- Do not commit or push changes without the repository's normal review process.

## Additional Documentation

- [Architecture](ARCHITECTURE.md)
- [Design system](design-system.md)
- [BRD analysis](STEP1_BRD_ANALYSIS.md)
- [Backend environment template](backend/.env.example)

## License

This project is proprietary and confidential. All rights are reserved. It is
for authorized internal use only, and distribution requires authorization.
