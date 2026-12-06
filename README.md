# Yuktara

Yuktara is an enterprise workforce intelligence and resource-allocation
platform for project delivery organizations. It connects workforce data,
project demand, resource requests, candidate matching, allocation decisions,
Resource-Manager-reviewed automatic allocation,
certification-cost reimbursement, private employee resume management, and
L&D skill-gap analysis, learning recommendations, and compliance history in
one role-aware application.

The current repository contains a working frontend and backend, committed
database migrations, automated tests, and GitHub Actions workflows. Deployment
infrastructure is not yet implemented; the AWS staging topology described in
[the deployment plan](docs/DEPLOYMENT.md) is a target architecture, not current
production infrastructure.

> **Portfolio / enterprise review status**
>
> - Application implementation: available
> - CI workflow definitions: available
> - Database migration history: committed
> - Staging deployment implementation: pending
> - Production deployment: not yet available

## Value proposition

Yuktara helps delivery teams answer four operational questions with a single
auditable workflow:

1. What workforce capacity is available?
2. Which employees are eligible for an approved resource request?
3. Who is authorized to initiate, approve, or confirm an allocation?
4. What decisions and state changes occurred for later review?

The platform separates request, approval, matching, shortlisting, allocation,
notification, and audit concerns while keeping backend authorization as the
security boundary.

## Implemented features

| Module | Implemented capability |
|---|---|
| Authentication | Email/password login, short-lived JWT access tokens, rotating HTTP-only refresh cookie, logout, current-principal lookup |
| Authorization | Database-backed roles and permissions, global JWT guard, global permission guard, role-aware frontend navigation and route guards |
| Employee directory | Searchable/paginated directory, employee profiles, self-service profile updates, skills, certifications, domain experience, matching preferences, activation/deactivation |
| Bulk import | CSV/XLSX template, preview/validation, duplicate handling, processing, and downloadable reports |
| Projects | Project creation, listing, retrieval, and update |
| Resource requests | Request creation, lifecycle/status transitions, mandatory/preferred skills, customer-interview workflow, idempotent overdue expiry, approval history, fulfillment tracking |
| Matching | Explainable 100-point scoring with mandatory skills, proficiency, availability, experience, domain, location/work mode, certification, and employee-preference bonuses |
| Shortlisting | Persistent resource-request candidate shortlist with role-protected add/update/remove operations |
| Allocations | Manual initiation, explainable ranked auto-allocation recommendations, Resource-Manager confirmation, partial fulfillment, release, completion, cancellation, capacity/date validation, decision history, and allocation history |
| Certification reimbursements | Employee draft/submit/cancel workflow, L&D approval/rejection/payment tracking, notifications, and audit history |
| Employee documents | Private PDF/DOCX resume upload, listing, authenticated download, replacement, deletion, ownership/RBAC checks, and audit history |
| Learning and development | Explainable employee skill-gap analysis against active resource-request demand, severity ranking, learning-recommendation assignment, employee progress tracking, notifications, and audit history |
| Analytics | Monthly utilization, workforce dashboard, and employee dashboard |
| Notifications | User-scoped notifications, unread count, read/read-all operations, request and allocation lifecycle events |
| Audit | Immutable audit records, audit queries, and per-entity retention-policy configuration |
| User administration | User listing, role assignment, role/permission management, and account activation/deactivation |
| OpenAPI | Runtime-generated OpenAPI document and Swagger UI outside production by default |

## BRD compliance status

The final audit against `Internal_Talent_Marketplace_React_BRD1.pdf` converts
the BRD into 73 equally weighted implementation checks:

| Status | Checks |
|---|---:|
| Complete | 45 |
| Partial | 23 |
| Pending | 5 |

Using Complete = 1.0, Partial = 0.5, and Pending = 0.0, the weighted overall
compliance is **77.4%**. The functional-module subset is **86.8% complete by
the same method**. The remaining partial and pending checks are primarily
non-functional production evidence, Redis/BullMQ/Socket.io/SSO, formal
end-to-end/accessibility/performance testing, and the dedicated user-story
input interface.

The requirement-by-requirement evidence is in
[docs/BRD_COMPLIANCE_MATRIX.md](docs/BRD_COMPLIANCE_MATRIX.md). The academic
summary and manual work list are in
[SUBMISSION_README.md](SUBMISSION_README.md) and
[SUBMISSION_CHECKLIST.md](SUBMISSION_CHECKLIST.md).

## Roles and access model

Authorization is enforced by the backend on every protected request.
Permissions are stored in PostgreSQL and resolved for the authenticated user,
so role or permission changes take effect without waiting for a new access
token. Frontend guards provide navigation and usability controls, not the
security boundary.

| Role | Effective permissions | Primary responsibilities |
|---|---|---|
| `ADMIN` | All 24 platform permissions | Manage users, roles, permissions, accounts, audit configuration, and all operational modules |
| `PROJECT_MANAGER` | `employees.read.all`, `skills.read`, `requests.read`, `requests.manage`, `allocations.read`, `allocations.initiate`, `projects.read`, `projects.manage` | Manage projects and requests, review matches, shortlist candidates, and initiate allocations |
| `RESOURCE_MANAGER` | `employees.read.all`, `employees.manage`, `skills.read`, `requests.read`, `requests.approve`, `allocations.read`, `allocations.initiate`, `allocations.manage`, `projects.read`, `projects.manage`, `analytics.read` | Approve requests, manage workforce records, control allocations, and access workforce analytics |
| `LEARNING_AND_DEVELOPMENT` | `employees.read.all`, `skills.read`, `skills.manage`, `reimbursements.read`, `reimbursements.review`, `reimbursements.mark-paid`, `learning.recommendations.read`, `learning.recommendations.manage` | Maintain the skill catalogue, review certification reimbursements, analyze employee skill gaps, and assign learning recommendations |
| `EMPLOYEE` | `employees.read.own`, `employees.update.own`, `skills.read`, `requests.read`, `allocations.read`, `reimbursements.create`, `reimbursements.read`, `learning.recommendations.update-own` | Maintain permitted personal-profile data, submit reimbursement requests, view relevant requests/allocations, and progress assigned learning |

The legacy role name `LEARNING_DEVELOPMENT` remains in the committed RBAC seed
with the same eight grants as `LEARNING_AND_DEVELOPMENT` for backward
compatibility. Retiring it requires a separately reviewed data migration.

## Technology stack

| Layer | Technology |
|---|---|
| Frontend | React 19, React Router 7, TypeScript 6, Vite 8 |
| Frontend UI and state | Material UI 9, Redux Toolkit, TanStack Query |
| Frontend forms and charts | React Hook Form, Zod, Recharts |
| Backend | NestJS 12, Express, TypeScript |
| Database access | Prisma 7, `@prisma/adapter-pg`, `pg` |
| Database | PostgreSQL |
| Authentication | JWT bearer access tokens, rotating HTTP-only refresh cookie, bcrypt |
| Validation | `class-validator`, `class-transformer` |
| Security | Helmet, credential-aware CORS, global throttling guards |
| API documentation | `@nestjs/swagger` / OpenAPI |
| Tests | Jest, ts-jest, Nest HTTP authorization tests, Vitest, Testing Library |
| CI | GitHub Actions |

Node.js `22.22.3` is the repository baseline. Both package manifests require
Node `>=22.22.3 <23`, and CI uses `22.22.3`.

## Architecture overview

```mermaid
flowchart LR
    Browser[Browser] --> Edge[Trusted HTTPS edge]
    Edge --> SPA[React SPA / Vite static assets]
    SPA -->|REST /api| API[NestJS REST API]
    API --> Guards[JWT + permission guards]
    Guards --> Domain[Domain services]
    Domain --> Prisma[Prisma ORM]
    Prisma --> DB[(PostgreSQL)]
```

The frontend and backend are independently built workspaces. The API uses the
global `/api` prefix. The default frontend API base URL is `/api`, which is
designed for same-origin hosting behind an HTTPS edge.

See [ARCHITECTURE.md](ARCHITECTURE.md) for component responsibilities,
authentication flow, business workflows, data relationships, and current
architectural boundaries.

## Screenshots

> **Screenshot placeholder:** Login and role-based dashboard.
>
> Add a sanitized screenshot after the staging environment is available.

> **Screenshot placeholder:** Employee directory and profile workspace.
>
> Add a sanitized screenshot after the staging environment is available.

> **Screenshot placeholder:** Resource request approval and candidate matching.
>
> Add a sanitized screenshot after the staging environment is available.

> **Screenshot placeholder:** Allocation and workforce analytics views.
>
> Add a sanitized screenshot after the staging environment is available.

## Prerequisites

- Node.js `22.22.3` (or newer within major version 22)
- npm
- PostgreSQL
- A configured backend `.env` file
- Docker Engine and Docker Compose v2 for the containerized staging rehearsal

Docker is optional for direct local application development. It is required
for the Compose staging rehearsal described in
[docs/DOCKER.md](docs/DOCKER.md). Redis and Kubernetes are not required by the
current implementation.

## Local development setup

The repository has no root npm workspace. Run npm commands from `backend/`
or `frontend/`.

### 1. Configure the backend

```powershell
cd D:\tcsxploreproject\yuktara\backend
Copy-Item .env.example .env
```

Minimum local configuration:

```dotenv
DATABASE_URL="postgresql://user:password@localhost:5432/yuktara?schema=public"
JWT_ACCESS_SECRET="replace-with-at-least-32-random-characters"
JWT_ACCESS_TTL_SECONDS=900
JWT_REFRESH_TTL_DAYS=7
REFRESH_COOKIE_NAME=yuktara_refresh
CORS_ORIGINS="http://localhost:5173"
COOKIE_SECURE=false
TRUST_PROXY_HOPS=0
DOCUMENT_STORAGE_PATH="./storage/employee-documents"
RESOURCE_REQUEST_EXPIRY_DAYS=30
RESOURCE_REQUEST_EXPIRY_SWEEP_ENABLED=true
RESOURCE_REQUEST_EXPIRY_SWEEP_INTERVAL_MS=3600000
```

Never commit `.env` files or place credentials in documentation, logs, build
arguments, or container images.

### Resource-request lifecycle

Resource requests support a customer interview requirement with the states
`NOT_REQUIRED`, `PENDING`, `SCHEDULED`, `PASSED`, and `FAILED`. Authorized
request managers update the workflow through
`PATCH /api/resource-requests/:id/interview`; invalid backward or terminal
transitions are rejected and changes are audited.

Submitted and approved requests automatically expire after a configurable
30-day grace period beyond `expectedFulfillmentDate`, or beyond
`dateRangeEnd` when no expected fulfilment date exists. The in-process sweep
is safe to repeat and can be replaced by an external scheduler through
`RESOURCE_REQUEST_EXPIRY_SWEEP_ENABLED=false`. Authorized Resource Managers
can also run `POST /api/resource-requests/expire-overdue` manually.

### 2. Install dependencies

```powershell
cd D:\tcsxploreproject\yuktara\backend
npm ci

cd D:\tcsxploreproject\yuktara\frontend
npm ci
```

Use `npm install` only when intentionally updating dependency resolution.

### 3. Prepare PostgreSQL

Create a local PostgreSQL database and role that can connect using the
`DATABASE_URL` configured in `backend/.env`. The application role needs normal
read/write access to the application schema. A separate migration identity is
recommended for non-local environments.

For a clean database, review and apply the committed migration history:

```powershell
cd D:\tcsxploreproject\yuktara\backend
npx prisma migrate status
npx prisma migrate deploy
npx prisma generate
```

For a database that existed before Prisma Migrate history was introduced,
do not run `migrate deploy` until the baseline/history reconciliation described
in [docs/DATABASE.md](docs/DATABASE.md) has been reviewed.

Application startup never applies migrations. Never use
`prisma migrate reset`, truncate tables, or delete data as a normal deployment
or rollback procedure.

### 4. Start the applications

Backend, in the first terminal:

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

| Purpose | URL |
|---|---|
| Frontend | `http://localhost:5173` |
| Backend API | `http://localhost:4000/api` |
| Health probe | `http://localhost:4000/api/health` |

The Vite development server proxies `/api` to `http://127.0.0.1:4000`.
`VITE_API_PROXY_TARGET` overrides that development target only.

## Environment configuration

### Backend runtime variables

| Variable | Required | Purpose |
|---|---:|---|
| `NODE_ENV` | Production | Set to `production` to activate production validation and disable Swagger UI by default |
| `DATABASE_URL` | Yes | PostgreSQL connection URL used by Prisma; use a restricted role and TLS where available |
| `JWT_ACCESS_SECRET` | Yes | Access-token signing secret; must contain at least 32 characters |
| `JWT_ACCESS_TTL_SECONDS` | No | Access-token lifetime; defaults to `900` |
| `JWT_REFRESH_TTL_DAYS` | No | Refresh-session and cookie lifetime; defaults to `7` |
| `REFRESH_COOKIE_NAME` | No | Refresh-cookie name; defaults to `yuktara_refresh` |
| `COOKIE_SECURE` | Production | Must be `true` in production |
| `CORS_ORIGINS` | Cross-origin only | Comma-separated exact frontend origins; wildcards are rejected |
| `TRUST_PROXY_HOPS` | Proxy deployments | Exact number of trusted reverse-proxy hops; defaults to `0` |
| `PORT` | No | API port; defaults to `4000` |
| `SWAGGER_ENABLED` | No | Explicitly enables/disables Swagger UI; disabled by default in production |
| `SWAGGER_PATH` | No | Swagger route; defaults to `api/docs` |
| `DOCUMENT_STORAGE_PATH` | No | Private local directory for employee documents; defaults to the backend storage path |

### Frontend build-time variables

| Variable | Required | Purpose |
|---|---:|---|
| `VITE_API_BASE_URL` | No | API base URL embedded at build time; defaults to `/api` |
| `VITE_API_PROXY_TARGET` | No | Vite development-server proxy target; not a production setting |

### Local Compose variables

The root [`.env.example`](.env.example) also defines names used by
`compose.staging.yaml`:

- `POSTGRES_USER`
- `POSTGRES_PASSWORD`
- `POSTGRES_DB`
- `DATABASE_URL`
- `FRONTEND_PORT`

The remaining names listed above are backend runtime configuration. Variable
names are documented here only; secret values must never be committed,
printed, embedded in images, or included in submission screenshots.

The one-time administrator bootstrap command has separate operator variables:
`ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `ADMIN_DISPLAY_NAME`. They are not API
runtime requirements.

## Testing and builds

### Backend

```powershell
cd D:\tcsxploreproject\yuktara\backend
npm run test:unit -- --runInBand
npm run test:openapi
npm run test:rbac
npm run test:security
npm run build
```

`npm test` runs the standard Jest suite followed by the OpenAPI integration
suite. `npm run test:rbac` runs the dedicated HTTP authorization suite using
the real JWT and permission guards. `npm run test:security` builds the backend
and runs the authentication/security checks.

Two database integration suites are opt-in:

- `src/audit/audit.integration.spec.ts`
- `src/employees/bulk-import/bulk-import.integration.spec.ts`

They require `RUN_DB_INTEGRATION=1` and a disposable `DATABASE_URL`. They
create persistent test data and must not be run against a shared or
production database.

### Frontend

```powershell
cd D:\tcsxploreproject\yuktara\frontend
npm test
npm run lint
npm run build
```

The production build runs `tsc -b && vite build` and writes static assets to
`frontend/dist`.

### Verification evidence

Phase 30 was validated locally on December 6, 2026 with successful backend
unit, RBAC, security, OpenAPI, Prisma validation/generation, frontend test,
frontend lint, backend build, and frontend production build checks. The
backend unit suite completed with 46 passing suites and 255 passing tests;
the frontend suite completed with 24 passing files and 131 passing tests.
The frontend build retains the existing non-blocking bundle-size warning.
The Phase 30 Prisma migration was authored but not executed. Re-run the
commands above before each release because this evidence is not a substitute
for CI, database migration verification, or deployment verification.

## CI status and workflows

Three GitHub Actions workflows are committed under `.github/workflows/`:

| Workflow | Jobs |
|---|---|
| `test.yml` | `backend-unit`, `backend-rbac`, `backend-security`, `prisma-validate`, `dependency-audit`, `frontend` |
| `build.yml` | Backend and frontend production builds |
| `lint.yml` | Backend production-source typecheck; frontend lint and typecheck |

All workflows run on pull requests and pushes to `main`, use Node `22.22.3`,
and use `npm ci`. Backend jobs execute `npx prisma generate` with a
non-secret placeholder `DATABASE_URL`; schema generation and validation do
not connect to a database.

There is no deployment workflow, artifact publication, container build, or
staging smoke-test workflow. CI success therefore proves that the checked-in
code passes the configured checks, not that an environment has been deployed.

## API documentation

Start the backend locally and open:

- Swagger UI: `http://localhost:4000/api/docs`
- Raw OpenAPI JSON: `http://localhost:4000/api/docs-json`

The route can be changed with `SWAGGER_PATH`. Swagger UI is disabled by
default when `NODE_ENV=production`; enable it only for a controlled
documentation environment by setting `SWAGGER_ENABLED=true`.

The OpenAPI integration test is the source-of-truth check for registered
routes and schemas:

```powershell
cd D:\tcsxploreproject\yuktara\backend
npm run test:openapi
```

## API overview

All endpoints use the `/api` prefix.

| Domain | Controller base path |
|---|---|
| Authentication | `/api/auth` |
| Health | `/api/health` |
| Users and RBAC | `/api/users` |
| Employees | `/api/employees` |
| Employee resume documents | `/api/employees/me/documents` and `/api/employees/:employeeId/documents` |
| Projects | `/api/projects` |
| Resource requests and shortlists | `/api/resource-requests` |
| Matching and allocations | `/api/allocations` |
| Certification reimbursements | `/api/certification-reimbursements` |
| Learning and development | `/api/learning` |
| Skills | `/api/skills` |
| Analytics | `/api/analytics` |
| Notifications | `/api/notifications` |
| Audit | `/api/audit-logs` |

Authentication login, refresh, logout, and the health probe are public. Other
endpoints require a bearer access token and the appropriate permission.
Missing/invalid authentication returns `401`; an authenticated user without
the required permission receives `403`.

## Repository structure

```text
yuktara/
|-- backend/
|   |-- prisma/
|   |   |-- migrations/          # Ordered PostgreSQL migrations
|   |   `-- schema.prisma        # Application data model
|   |-- scripts/
|   |   `-- bootstrap-admin.js   # Explicit administrator bootstrap
|   |-- src/
|   |   |-- allocations/         # Matching, shortlist, and allocation lifecycle
|   |   |-- analytics/           # Workforce dashboards
|   |   |-- audit/               # Immutable audit APIs and services
|   |   |-- auth/                # JWT authentication, guards, and throttling
|   |   |-- certification-reimbursements/ # Employee requests and L&D review workflow
|   |   |-- employee-documents/      # Resume validation, private storage, and APIs
|   |   |-- employees/           # Directory, self-service, and bulk import
|   |   |-- learning/            # Skill-gap analysis and learning recommendations
|   |   |-- notifications/       # User-scoped notifications
|   |   |-- projects/            # Project management
|   |   |-- resource-request/    # Request and approval workflow
|   |   |-- skills/              # Skill catalogue
|   |   `-- users/               # User, role, and permission management
|   |-- .env.example
|   `-- package.json
|-- docs/
|   |-- DATABASE.md              # Schema, migration, backup, and recovery guide
|   |-- DEPLOYMENT.md            # Planned AWS staging architecture and release process
|   `-- SECURITY.md              # Authentication and production security guide
|-- frontend/
|   |-- src/
|   |   |-- admin/               # User and role administration
|   |   |-- allocations/         # Allocation workspace
|   |   |-- api/                 # Axios clients and API contracts
|   |   |-- auth/                # Session and route guards
|   |   |-- certification-reimbursements/ # Employee and L&D reimbursement screens
|   |   |-- employees/           # Directory and profile screens
|   |   |-- learning/            # L&D workspace and employee recommendation views
|   |   |-- pages/               # Role dashboard and forbidden page
|   |   |-- projects/            # Project management
|   |   |-- queries*/            # TanStack Query hooks
|   |   |-- resource-requests/   # Request and approval workflow
|   |   `-- skills-repository/   # Skill catalogue
|   `-- package.json
|-- compose.staging.yaml        # Local Docker staging rehearsal
|-- infra/                      # Reserved infrastructure workspace
|-- docs/                       # Deployment, database, security, and Docker guides
|-- .github/workflows/           # CI workflows
|-- ARCHITECTURE.md
|-- design-system.md
`-- STEP1_BRD_ANALYSIS.md
```

## Known limitations

- The Docker and NGINX foundation is implemented locally, but AWS
  infrastructure-as-code, a deployment workflow, artifact publication, and a
  managed deployment script are not committed.
- The application still has no dedicated database-aware readiness endpoint;
  the Compose backend health check combines `/api/health` with a direct
  PostgreSQL query.
- The two database integration suites are excluded from normal CI because no
  disposable PostgreSQL service is configured.
- Migrations have not been exercised in CI against a clean PostgreSQL
  database.
- Failed-login backoff state is in-memory and therefore instance-local.
- Resume storage currently uses a local filesystem volume. It is suitable for
  a single backend instance and local rehearsal, but not for ephemeral or
  independently scaled production workers. S3-compatible storage remains a
  future implementation option behind the existing storage abstraction.
- Storage cleanup failures after replacement/deletion can leave an unreferenced
  local object; the database metadata remains authoritative and stale objects
  are not downloadable.
- JWTs do not currently declare explicit issuer/audience constraints.
- Refresh-token rotation does not implement token-family reuse detection.
- There is no centralized logging, metrics, tracing, error tracking,
  alerting, or automated backup/restore implementation in the repository.
- The API does not expose a versioned route tree such as `/api/v1`.
- Certification reimbursement records do not yet include invoice/receipt
  uploads or integration with an external payment provider.
- Learning recommendations are manually assigned and tracked; there is no
  automated learning-provider enrolment, certification issuance, or
  recommendation expiry policy.
- The richer workforce and employee dashboard APIs are implemented, but their
  dedicated dashboard component is not currently exposed as the active routed
  frontend workspace.
- Redux Toolkit, DataGrid, React Hook Form, and Zod are declared frontend
  dependencies, but the current implementation does not use them as active
  application-wide state, grid, or form infrastructure.
- No Playwright end-to-end suite, formal WCAG audit, performance benchmark, or
  real multi-connection allocation-concurrency test is committed.
- Screenshots and live staging verification are not yet available.

## Deployment status

The Docker staging foundation is implemented: production-oriented backend and
frontend images, unprivileged NGINX routing, a local PostgreSQL service, and
a separately gated Prisma migration service are available for rehearsal.
Employee resumes are stored in a dedicated named Docker volume rather than
in PostgreSQL or public frontend assets.
See [docs/DOCKER.md](docs/DOCKER.md).

**The AWS staging deployment is not implemented.** The application must not be
exposed through an unreviewed edge, public database, or ad hoc production
process.

The planned first staging deployment uses AWS ECS Fargate, an Application
Load Balancer, CloudFront, Amazon RDS for PostgreSQL, Secrets Manager, and
GitHub Actions with OIDC. The exact architecture, release sequence, rollback
procedure, and verification checklist are documented in
[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

### Unexecuted Phase 25-30 migrations

The following additive migrations were authored but were not executed against
any user, production, or shared database during their implementation or the
Phase 31 audit:

1. `20261206000000_add_employee_matching_data`
2. `20261206120000_add_certification_reimbursements`
3. `20261206130000_add_employee_documents`
4. `20261206140000_add_resource_request_interview_and_expiry`
5. `20261206150000_add_learning_recommendations`
6. `20261206160000_add_auto_allocation_decisions`

The migration files are committed source artifacts, not evidence that a target
database is up to date. Back up and review the target baseline, then run
`npx prisma migrate status` and `npx prisma migrate deploy` only against an
approved disposable or staging database before staging verification.

## Documentation

- [Architecture](ARCHITECTURE.md)
- [Final BRD compliance matrix](docs/BRD_COMPLIANCE_MATRIX.md)
- [Academic submission summary](SUBMISSION_README.md)
- [Academic submission checklist](SUBMISSION_CHECKLIST.md)
- [Deployment plan](docs/DEPLOYMENT.md)
- [Docker staging foundation](docs/DOCKER.md)
- [Database and migrations](docs/DATABASE.md)
- [Security guide](docs/SECURITY.md)
- [Backend guide](backend/README.md)
- [Frontend guide](frontend/README.md)
- [Design system](design-system.md)
- [BRD analysis](STEP1_BRD_ANALYSIS.md)
- [Backend environment template](backend/.env.example)

## License

This project is proprietary and confidential. All rights are reserved. It is
for authorized internal use only, and distribution requires authorization.
