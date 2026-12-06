# Yuktara Backend

The Yuktara backend is a NestJS 12 REST API built with Express, TypeScript,
Prisma 7, and PostgreSQL. It owns domain validation, authentication,
authorization, transactional writes, matching, allocation, notifications, and
audit behavior.

## Requirements

- Node.js `22.22.3` or newer within major version 22
- npm
- PostgreSQL
- A configured `backend/.env` file

## Local setup

```powershell
cd D:\tcsxploreproject\yuktara\backend
Copy-Item .env.example .env
npm ci
npx prisma migrate status
npx prisma migrate deploy
npx prisma generate
npm run dev
```

The API listens on `0.0.0.0`, uses the global `/api` prefix, and defaults to
port `4000`. The public health probe is `GET /api/health`.

The Vite frontend development server proxies `/api` to
`http://127.0.0.1:4000` by default.

## Package scripts

| Script | Purpose |
|---|---|
| `npm run dev` | Start NestJS in watch mode |
| `npm run build` | Compile the production backend to `dist/` |
| `npm start` | Run the compiled backend with `node dist/main.js` |
| `npm test` | Run standard Jest tests and the OpenAPI integration suite |
| `npm run test:unit` | Run standard Jest tests only |
| `npm run test:openapi` | Run the OpenAPI integration suite |
| `npm run test:rbac` | Run the dedicated HTTP RBAC authorization suite |
| `npm run test:security` | Build and run the authentication/security suite |
| `npm run auth:bootstrap-admin` | Explicitly create/update the administrator account |

## Environment variables

The supported template is `backend/.env.example`. Runtime configuration is
validated before the Nest application starts.

| Variable | Requirement |
|---|---|
| `DATABASE_URL` | Required PostgreSQL connection URL |
| `JWT_ACCESS_SECRET` | Required; minimum 32 characters |
| `JWT_ACCESS_TTL_SECONDS` | Optional; defaults to `900` |
| `JWT_REFRESH_TTL_DAYS` | Optional; defaults to `7` |
| `REFRESH_COOKIE_NAME` | Optional; defaults to `yuktara_refresh` |
| `CORS_ORIGINS` | Required only for cross-origin browser access |
| `COOKIE_SECURE` | Must be `true` in production |
| `TRUST_PROXY_HOPS` | Exact trusted proxy-hop count; defaults to `0` |
| `PORT` | Optional; defaults to `4000` |
| `NODE_ENV` | Set to `production` in a production deployment |
| `SWAGGER_ENABLED` | Swagger UI control; disabled by default in production |
| `SWAGGER_PATH` | Swagger route; defaults to `api/docs` |
| `DOCUMENT_STORAGE_PATH` | Optional private resume-storage directory; defaults to `storage/employee-documents` under the backend working directory |
| `RESOURCE_REQUEST_EXPIRY_DAYS` | Optional grace period in days; defaults to `30` |
| `RESOURCE_REQUEST_EXPIRY_SWEEP_ENABLED` | Enables the in-process expiry sweep; defaults to `true` outside tests |
| `RESOURCE_REQUEST_EXPIRY_SWEEP_INTERVAL_MS` | Sweep interval; defaults to `3600000` and must be at least 60000 |

Do not commit `.env` files or expose secret values.

## Database

- Prisma schema: `prisma/schema.prisma`
- Prisma configuration: `prisma.config.ts`
- Migration history: `prisma/migrations/`
- Runtime client: `src/prisma/prisma.service.ts`

Application startup never applies migrations. See the
[database guide](../docs/DATABASE.md) for baseline handling, migration
deployment, data-dependent risks, and recovery.

## API and security

The API is REST/JSON under `/api`. Authentication login, refresh, logout, and
the health probe are public. Other endpoints require a JWT bearer token and
the declared permission.

The runtime OpenAPI document is available through Swagger UI outside
production. Its default local route is `/api/docs`, with the raw document at
`/api/docs-json`.

See:

- [Architecture](../ARCHITECTURE.md)
- [Security guide](../docs/SECURITY.md)
- [Deployment plan](../docs/DEPLOYMENT.md)
- [Docker staging foundation](../docs/DOCKER.md)
- [Database guide](../docs/DATABASE.md)
- [Project README](../README.md)

### Employee matching-data endpoints

Employees can manage their own matching data with `employees.update.own`:

- `POST /api/employees/me/domain-experience`
- `PUT /api/employees/me/domain-experience/:experienceId`
- `DELETE /api/employees/me/domain-experience/:experienceId`
- `PUT /api/employees/me/preferences`

Users with `employees.manage` can manage the same data for another employee
through `POST`, `PUT`, and `DELETE` routes under `/api/employees/:id`.
Domain experience accepts 0–80 years and an optional evidence/project
reference. Preferences validate locations, domains, roles, and work-mode
enum values. Writes are transactional and audited.

Resource requests now accept `requiredDomain` and `preferredDomains`. The
matching engine awards the 5-point domain and preference factors as
explainable bonuses; neither factor can override mandatory skill,
certification-validity, experience, or capacity rules.

### Certification reimbursement endpoints

Employees with `reimbursements.create` can manage their own requests:

- `POST /api/certification-reimbursements`
- `PUT /api/certification-reimbursements/:id`
- `POST /api/certification-reimbursements/:id/submit`
- `POST /api/certification-reimbursements/:id/cancel`
- `GET /api/certification-reimbursements/my`
- `GET /api/certification-reimbursements/:id`

Learning & Development users with `reimbursements.review` can list and decide
submitted requests. Users with `reimbursements.mark-paid` can mark an approved
request as paid:

- `GET /api/certification-reimbursements`
- `POST /api/certification-reimbursements/:id/approve`
- `POST /api/certification-reimbursements/:id/reject`
- `POST /api/certification-reimbursements/:id/mark-paid`

The request lifecycle is `DRAFT -> SUBMITTED -> APPROVED -> PAID`, with
`REJECTED` and `CANCELLED` terminal branches. All writes are transactional and
audited. Approval, rejection, and payment completion create employee
notifications. Reviewers cannot decide their own employee request.

### Employee resume/document endpoints

Employees with `employees.update.own` can upload and manage their own
resume. Employees with `employees.read.own` can list and download it:

- `POST /api/employees/me/documents`
- `GET /api/employees/me/documents`
- `GET /api/employees/me/documents/:documentId/download`
- `PUT /api/employees/me/documents/:documentId`
- `DELETE /api/employees/me/documents/:documentId`

Project Managers can list/download an employee resume with
`employees.read.all`. Resource Managers and Administrators can additionally
upload, replace, and delete another employee's resume with
`employees.manage`. Learning & Development access is intentionally denied.

Only PDF and DOCX files up to 5 MB are accepted. The server validates the
filename extension, declared MIME type, and actual file signature. File
contents are stored through the `DocumentStorage` abstraction outside
PostgreSQL; API responses and audit values exclude raw storage paths/keys.

### Resource-request interview and expiry endpoints

- `PATCH /api/resource-requests/:id/interview` (`requests.manage`) advances
  the customer-interview workflow and records an audit event.
- `POST /api/resource-requests/expire-overdue` (`requests.approve`) runs the
  idempotent expiry sweep and returns the expired request IDs.

The scheduler uses `setInterval` without introducing Redis or BullMQ. It
prevents overlapping sweeps, clears its timer on shutdown, and relies on
conditional status updates so multiple API instances remain safe. Automatic
history uses a nullable system actor; manual expiry records the authenticated
actor.

### Learning and skill-gap endpoints

Users with `learning.recommendations.read` can analyze an employee against
active resource-request skill requirements and list recommendations:

- `GET /api/learning/skill-gaps/:employeeId`
- `GET /api/learning/recommendations`
- `GET /api/learning/recommendations/:id`

The optional `resourceRequestId` query parameter narrows the analysis to one
request. The service compares the highest requested minimum proficiency with
the employee's current `EmployeeSkill` proficiency. Missing skills use level
`0`; rejected, cancelled, and expired requests are excluded. The response
contains a source request, target/current proficiency, severity, suggested
priority, and an explanation that may include career-interest and
domain-experience context. Analysis never changes employee proficiency.

Users with `learning.recommendations.manage` can assign a recommendation:

- `POST /api/learning/recommendations`

The server recalculates the current proficiency and severity, rejects stale
or mismatched client values, and prevents duplicate active recommendations
for the same employee and skill. Active means `RECOMMENDED`, `ACCEPTED`, or
`IN_PROGRESS`; a completed or dismissed recommendation permits a later
assignment.

Employees with `learning.recommendations.update-own` can manage only their
own assigned recommendations:

- `GET /api/learning/recommendations/my`
- `GET /api/learning/recommendations/:id`
- `PATCH /api/learning/recommendations/:id/status`

The status lifecycle is `RECOMMENDED -> ACCEPTED -> IN_PROGRESS ->
COMPLETED`, with `DISMISSED` available before completion. Completion sets
progress to 100 percent. An `IN_PROGRESS` recommendation may also be saved
with a new progress value without changing its status. Ownership, transitions, audit records, and
notifications are enforced transactionally. Assignment creates an employee
notification; status changes notify the employee and, when different, the
assigning L&D user.

### Auto-allocation endpoints

Users with `allocations.manage` can generate and confirm automatic
allocation recommendations for an approved resource request:

- `POST /api/allocations/auto-recommendations/:resourceRequestId`
- `POST /api/allocations/auto-recommendations/:resourceRequestId/confirm`
- `GET /api/allocations/auto-recommendations/:resourceRequestId/decisions`

Recommendation generation reuses the existing 100-point matching engine and
returns the remaining headcount, eligible candidates, score breakdown,
eligibility explanations, and available capacity. Confirmation accepts unique
employee IDs with optional allocation-percentage adjustments. The server
revalidates mandatory skills, certification validity, employment dates,
duplicate allocations, request status, and overlapping capacity inside one
transaction. Confirmed allocations, allocation history, audit records, and
the immutable auto-allocation decision are committed atomically. Selecting
fewer candidates than remaining headcount creates a partial fulfillment and
returns the unfilled position count.

## Tests

```powershell
npm run test:unit -- --runInBand
npm run test:openapi
npm run test:rbac
npm run test:security
```

The database integration suites require `RUN_DB_INTEGRATION=1` and a
disposable PostgreSQL database. They create persistent data and must not run
against a shared or production database.

## Deployment status

The backend production Dockerfile and local Compose migration/startup
foundation are implemented in
[docs/DOCKER.md](../docs/DOCKER.md). Infrastructure-as-code, an image
publication workflow, and the AWS staging topology remain planned in
[docs/DEPLOYMENT.md](../docs/DEPLOYMENT.md).
