# Yuktara Architecture

This document describes the application architecture implemented in the
current repository. It distinguishes existing application behavior from the
planned staging infrastructure documented in
[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## 1. Architecture context

Yuktara is a two-workspace web application:

- `frontend/`: React 19, React Router 7, TypeScript 6, and Vite 8 SPA.
- `backend/`: NestJS 12 REST API using Express, Prisma 7, and PostgreSQL.

There is no root npm workspace or root `package.json`. The API uses a global
`/api` prefix and does not currently expose a versioned route tree such as
`/api/v1`.

```mermaid
flowchart TB
    User[Browser user]

    subgraph Edge[Planned HTTPS edge - not yet implemented]
        CDN[CloudFront]
        ALB[Application Load Balancer]
        Static[S3 / frontend static origin]
    end

    subgraph App[Application code - implemented]
        SPA[React SPA]
        API[NestJS API]
        Auth[JWT and permission guards]
        Services[Domain services]
        Prisma[Prisma ORM]
    end

    DB[(PostgreSQL)]

    User -->|HTTPS| CDN
    CDN -->|/| Static
    CDN -->|/api/*| ALB
    Static --> SPA
    SPA -->|REST /api| ALB
    ALB --> API
    API --> Auth
    Auth --> Services
    Services --> Prisma
    Prisma --> DB
```

The edge components are a target architecture. The repository now contains a
local Docker and NGINX foundation, as described in
[docs/DOCKER.md](docs/DOCKER.md), but it does not yet contain AWS
infrastructure-as-code, a managed deployment script, or a deployment
workflow.

## 2. Component responsibilities

### Frontend

The frontend is a Vite single-page application responsible for:

- rendering role-aware operational workspaces;
- maintaining the in-memory access token and authenticated-principal state;
- attaching the bearer access token to API requests;
- refreshing an expired session through the HTTP-only refresh cookie;
- routing users to login, forbidden, profile, and operational pages;
- performing presentation-level validation and user feedback;
- querying backend domains through TanStack Query hooks.

The frontend does not own authorization decisions, allocation validation,
matching scores, request transitions, audit immutability, or database
consistency rules.

### Backend

The NestJS API is responsible for:

- exposing REST/JSON endpoints under `/api`;
- validating request payloads with a global `ValidationPipe`;
- authenticating protected requests with a global JWT guard;
- enforcing permissions with a global permission guard;
- implementing domain rules and transactional writes;
- issuing and rotating authentication sessions;
- generating audit records and workflow notifications;
- exposing the OpenAPI document and Swagger UI when enabled;
- connecting to PostgreSQL through Prisma and disconnecting gracefully.

### PostgreSQL

PostgreSQL is the only persistent application datastore. It stores workforce,
delivery, identity, workflow, notification, and compliance data. Prisma owns
the schema and committed migration history.

## 3. Technology stack

| Layer | Implemented technology |
|---|---|
| Frontend | React 19, React Router 7, TypeScript 6, Vite 8 |
| Frontend UI/state | Material UI 9, Redux Toolkit, TanStack Query |
| Frontend forms/charts | React Hook Form, Zod, Recharts |
| Backend | NestJS 12, Express, TypeScript |
| Database access | Prisma 7 with `@prisma/adapter-pg` |
| Database | PostgreSQL |
| Authentication | JWT access tokens, rotating HTTP-only refresh cookie, bcrypt |
| Validation | `class-validator`, `class-transformer` |
| API documentation | `@nestjs/swagger` / OpenAPI |
| Tests | Jest, ts-jest, Nest HTTP tests, Vitest, Testing Library |
| CI | GitHub Actions |

Redis, BullMQ, Passport OAuth, MFA, Sentry, PostHog, Kubernetes, NGINX, and an
application-level TLS listener are not implemented.

Phase 27 adds a private employee-document subsystem. It uses a
`DocumentStorage` abstraction with a local filesystem implementation. Resume
bytes are not stored in PostgreSQL and the storage directory is not exposed by
the frontend or a public API route.

## 4. Frontend/backend communication

### Base URL and transport

The API and authentication clients use:

```text
baseURL = VITE_API_BASE_URL || "/api"
withCredentials = true
```

`VITE_API_BASE_URL` is embedded when the frontend is built. The default `/api`
value supports a same-origin deployment in which the HTTPS edge routes `/api`
to NestJS. A cross-origin deployment requires an explicit HTTPS API origin,
exact backend CORS configuration, and a cookie policy compatible with the
selected origin relationship.

The Vite development server proxies `/api` to `http://127.0.0.1:4000` by
default. `VITE_API_PROXY_TARGET` is development-only.

### Request lifecycle

```mermaid
sequenceDiagram
    participant UI as React component
    participant AX as Axios client
    participant API as NestJS API
    participant DB as PostgreSQL

    UI->>AX: Domain request
    AX->>API: Authorization: Bearer access token
    API->>API: Validate JWT and load current principal
    API->>API: Check required permission
    API->>DB: Domain query or transactional write
    DB-->>API: Result
    API-->>AX: JSON response
    AX-->>UI: Typed response

    alt Access token expired
        AX->>API: POST /api/auth/refresh with refresh cookie
        API->>DB: Revoke old session and create rotated session
        API-->>AX: New access token + Set-Cookie
        AX->>API: Retry original request with new access token
    end
```

The Axios response interceptor retries one failed request after a successful
refresh. Concurrent refresh calls are coalesced by a single in-flight promise
in the frontend session module.

## 5. Authentication and refresh-token lifecycle

### Login

1. The client posts email and password to `/api/auth/login`.
2. The backend loads the user, roles, and permissions from PostgreSQL.
3. The password is compared with bcrypt. A dummy hash is used for unknown
   accounts to reduce account-enumeration timing differences.
4. The backend signs a short-lived JWT access token containing the user ID,
   email, and `type: "access"`.
5. The backend generates a random refresh token, stores only its SHA-256 hash
   in `RefreshSession`, and returns the raw token only in an HTTP-only cookie.
6. The response body contains the access token and authenticated principal,
   not the refresh token.

### Request authentication

The global JWT guard:

- extracts `Authorization: Bearer <token>`;
- verifies signature and expiration;
- rejects token types other than `access`;
- reloads the current principal and permissions from PostgreSQL;
- returns `401` for missing or invalid authentication.

### Refresh and rotation

```mermaid
sequenceDiagram
    participant UI as Browser
    participant API as Auth API
    participant DB as PostgreSQL

    UI->>API: POST /api/auth/refresh + refresh cookie
    API->>DB: Find session by SHA-256 token hash
    API->>DB: Revoke old session conditionally
    API->>DB: Create new RefreshSession
    API-->>UI: New access token + rotated HTTP-only cookie

    Note over API,DB: Refresh token is never stored in plaintext
```

The old refresh session is revoked before a new session is created. A session
is rejected if it is missing, revoked, expired, or belongs to a non-active
user.

### Logout

Logout revokes the current refresh session when present and clears the cookie.
The frontend clears its in-memory access token even if the logout request
fails.

## 6. RBAC and permission model

### Data model

```text
User --< UserRole >-- Role --< RolePermission >-- Permission
```

- `UserRole` assigns roles to users.
- `RolePermission` assigns permissions to roles.
- Permissions are loaded for the authenticated principal on every protected
  request.
- Frontend role and permission checks improve usability but are not trusted
  for authorization.

### Implemented roles

| Role | Effective permissions |
|---|---|
| `ADMIN` | All 24 canonical permissions |
| `PROJECT_MANAGER` | `employees.read.all`, `skills.read`, `requests.read`, `requests.manage`, `allocations.read`, `allocations.initiate`, `projects.read`, `projects.manage` |
| `RESOURCE_MANAGER` | `employees.read.all`, `employees.manage`, `skills.read`, `requests.read`, `requests.approve`, `allocations.read`, `allocations.initiate`, `allocations.manage`, `projects.read`, `projects.manage`, `analytics.read` |
| `LEARNING_AND_DEVELOPMENT` | `employees.read.all`, `skills.read`, `skills.manage`, `reimbursements.read`, `reimbursements.review`, `reimbursements.mark-paid`, `learning.recommendations.read`, `learning.recommendations.manage` |
| `EMPLOYEE` | `employees.read.own`, `employees.update.own`, `skills.read`, `requests.read`, `allocations.read`, `reimbursements.create`, `reimbursements.read`, `learning.recommendations.update-own` |

The committed RBAC seed also retains `LEARNING_DEVELOPMENT` with the same
eight grants as `LEARNING_AND_DEVELOPMENT`. The canonical `ADMIN` permission
set is protected from ordinary permission edits.

### Guard behavior

- Missing or invalid access token: `401 Unauthorized`.
- Valid token without the required permission: `403 Forbidden`.
- A permission decorator may specify more than one acceptable permission.
- Frontend `PermissionGuard` and `ProtectedRoute` mirror backend requirements
  for user experience only.

## 7. Main business workflows

### Resource request and approval

```mermaid
stateDiagram-v2
    [*] --> DRAFT
    DRAFT --> SUBMITTED
    SUBMITTED --> APPROVED
    SUBMITTED --> REJECTED
    SUBMITTED --> DRAFT
    REJECTED --> DRAFT
    APPROVED --> FULFILLED
    APPROVED --> EXPIRED
    APPROVED --> CANCELLED
```

The request service owns valid state transitions, date-range validation,
duplicate skill checks, mandatory/preferred skill separation, approval-history
creation, and notifications. Client-supplied actors are not trusted.

### Matching and shortlisting

Matching is available only for an approved request. Candidate eligibility
considers:

- mandatory skill presence and minimum proficiency;
- requested experience range;
- an active certification valid through the request end date when required;
- capacity available for the requested period.

The response explains each criterion and produces an eligibility flag and
score. Matching does not itself create an allocation. Persisted shortlist
operations are separately permission-protected and also require an approved
request.

The 100-point weighting is active for every criterion. Domain experience
contributes 5 points when an employee has a case-insensitive match for the
request's required domain. Employee preference contributes up to 5 points by
comparing only supplied preference dimensions (location, work mode, domain,
and role) with corresponding request values. Missing or non-matching domain
and preference data contributes a neutral zero bonus and never changes hard
eligibility. Mandatory skills, certification validity, relevant experience,
and capacity remain authoritative.

### Allocation lifecycle

```mermaid
stateDiagram-v2
    [*] --> PENDING
    PENDING --> CONFIRMED
    PENDING --> CANCELLED
    CONFIRMED --> RELEASED
    CONFIRMED --> COMPLETED
    CONFIRMED --> CANCELLED
    RELEASED --> [*]
    COMPLETED --> [*]
    CANCELLED --> [*]
```

Backend services enforce:

- allocation percentage from 1 through 100;
- no overlapping allocation may exceed 100 percent capacity;
- start date cannot precede the employee hire date;
- allocation dates must fall within the approved request range;
- matching/allocation creation requires an approved request;
- Project Manager creation starts in `PENDING`;
- Resource Manager confirmation and modification require
  `allocations.manage`;
- state changes and allocation history are written transactionally.

### Intelligent auto-allocation workflow

Phase 30 adds a Resource-Manager-only orchestration layer above the existing
matching engine. It does not introduce a second score:

```mermaid
sequenceDiagram
    participant RM as Resource Manager
    participant API as AutoAllocationService
    participant Match as MatchingService
    participant DB as PostgreSQL

    RM->>API: Generate recommendations for approved request
    API->>Match: Reuse weighted matching and safeguards
    Match->>DB: Read employees and overlapping allocations
    DB-->>API: Ranked explainable candidates
    API-->>RM: Preview with remaining headcount and capacity
    RM->>API: Confirm selected candidates and percentages
    API->>DB: Lock employees, then request; revalidate and create atomically
    API->>DB: Write allocations, histories, audit, and decision record
    DB-->>API: Commit
    API-->>RM: Created count and unfilled positions
```

The 100-point weights remain unchanged. Mandatory skills, relevant
experience, capacity, employment dates, and certification validity remain
hard eligibility rules. Domain and preference remain neutral bonuses.
Employees already holding an active allocation for the request are excluded
from recommendations.

Confirmation acquires employee row locks in deterministic employee-ID order
and then locks the resource request. It re-reads the request, matching
results, remaining headcount, and overlapping capacity inside one database
transaction. Any failed candidate rolls back the entire batch. A Resource
Manager may confirm fewer candidates than remaining headcount to create a
partial fulfillment. The immutable `AutoAllocationDecision` record captures
the actor, timestamp, selected employees, candidate scores, created
allocation IDs, and unfilled positions.

### Certification reimbursement lifecycle

```mermaid
stateDiagram-v2
    [*] --> DRAFT
    DRAFT --> SUBMITTED
    DRAFT --> CANCELLED
    SUBMITTED --> APPROVED
    SUBMITTED --> REJECTED
    SUBMITTED --> CANCELLED
    REJECTED --> CANCELLED
    APPROVED --> PAID
```

Employees own request creation and draft updates. Submission is permitted
only from `DRAFT`; cancellation is permitted from `DRAFT`, `SUBMITTED`, or
`REJECTED`. L&D decisions are accepted only from `SUBMITTED`, and payment can
be marked only after approval. A reviewer cannot decide a request belonging
to their own employee profile. Mutations, audit records, and employee
notifications are committed in the same transaction.

### Employee resume lifecycle

```mermaid
flowchart LR
    Upload[Validated PDF/DOCX upload] --> Stored[Private storage object]
    Stored --> Metadata[EmployeeDocument metadata]
    Metadata --> Download[Authorized authenticated download]
    Metadata --> Replace[Replacement writes a new object and metadata key]
    Replace --> Cleanup[Old object cleanup]
    Metadata --> Delete[Deletion removes metadata]
    Delete --> Cleanup
```

The backend permits one resume document per employee and document type.
Upload and replacement validate extension, MIME type, actual file signature,
and the 5 MB limit. Storage keys are generated UUID paths rather than user
filenames. Replacement and deletion change or remove database metadata before
the old object is cleaned, so stale references cannot authorize a download.
Uploads, downloads, replacements, and deletions are audited without recording
the raw storage key.

### L&D skill-gap and learning recommendation lifecycle

```mermaid
flowchart LR
    Demand[Approved or active resource-request skills] --> Compare[Compare with employee skills]
    Compare --> Gap[Missing or under-proficient skill]
    Gap --> Explain[Explain severity, demand source, career interest, and domain context]
    Explain --> Assign[L&D assigns recommendation]
    Assign --> Accept[Employee accepts]
    Accept --> Progress[Employee records progress]
    Progress --> Complete[Employee completes]
    Assign --> Dismiss[Employee dismisses]
```

The skill-gap service compares the highest minimum proficiency requested for
each skill against the employee's recorded `EmployeeSkill` proficiency. A
missing skill is proficiency `0`; the service never writes a new proficiency
record. Severity is deterministic:

| Gap from current to target proficiency | Severity |
|---|---|
| No recorded skill, or a gap of at least 3 levels | `HIGH` |
| Gap of 2 levels | `MEDIUM` |
| Gap of 1 level | `LOW` |

Rejected, cancelled, and expired resource requests are excluded from the
analysis. Career interests and employee domain experience are presented as
context and may improve the suggested priority, but they do not change
severity or eligibility.

```mermaid
stateDiagram-v2
    [*] --> RECOMMENDED
    RECOMMENDED --> ACCEPTED
    RECOMMENDED --> DISMISSED
    ACCEPTED --> IN_PROGRESS
    ACCEPTED --> DISMISSED
    IN_PROGRESS --> COMPLETED
    IN_PROGRESS --> DISMISSED
    COMPLETED --> [*]
    DISMISSED --> [*]
```

L&D managers can assign a recommendation only when the supplied current
proficiency and severity still match the server-side calculation. Active
recommendations are unique per employee and skill; a completed or dismissed
record does not block a later recommendation. An in-progress employee may
save a new progress percentage without changing the recommendation status.
Employee status changes are
ownership-protected, transactional, audited, and linked to notifications.

## 8. PostgreSQL and Prisma data architecture

### Model groups

| Domain | Prisma models |
|---|---|
| Identity and authorization | `User`, `Role`, `Permission`, `UserRole`, `RolePermission`, `RefreshSession` |
| Workforce | `Employee`, `EmployeeSkill`, `Certification`, `EmployeeDocument`, `EmployeeDomainExperience`, `EmployeePreference`, `Skill` |
| Delivery | `Project`, `ResourceRequest`, `ResourceRequestSkill`, `Allocation`, `AllocationHistory`, `ResourceRequestShortlist` |
| Workflow and communication | `ApprovalHistory`, `CertificationReimbursement`, `Notification` |
| Learning | `LearningRecommendation` |
| Compliance | `AuditLog`, `AuditRetentionPolicy` |

```mermaid
erDiagram
    Employee ||--o{ EmployeeSkill : has
    Skill ||--o{ EmployeeSkill : classifies
    Employee ||--o{ Certification : holds
    Employee ||--o{ EmployeeDomainExperience : has
    Employee ||--o| EmployeePreference : prefers
    Employee ||--o{ EmployeeDocument : owns
    Employee ||--o{ CertificationReimbursement : requests
    User ||--o{ CertificationReimbursement : reviews
    Employee ||--o{ LearningRecommendation : receives
    Skill ||--o{ LearningRecommendation : develops
    User ||--o{ LearningRecommendation : assigns
    ResourceRequest ||--o{ LearningRecommendation : motivates
    Project ||--o{ ResourceRequest : requests
    ResourceRequest ||--o{ ResourceRequestSkill : specifies
    Skill ||--o{ ResourceRequestSkill : requires
    ResourceRequest ||--o{ ResourceRequestShortlist : shortlists
    Employee ||--o{ ResourceRequestShortlist : candidate
    ResourceRequest ||--o{ Allocation : fulfilled_by
    Employee ||--o{ Allocation : allocated
    Allocation ||--o{ AllocationHistory : records
    User ||--o{ ApprovalHistory : acts
    User ||--o{ Notification : receives
    User ||--o{ UserRole : assigned
    Role ||--o{ UserRole : includes
    Role ||--o{ RolePermission : grants
    Permission ||--o{ RolePermission : included
    User ||--o{ RefreshSession : owns
```

`AuditLog` records are append-only at the database layer. A PostgreSQL
trigger rejects updates and deletes.

### Migration strategy

Application startup never runs `prisma migrate deploy`. Migrations are a
separate controlled release step:

1. verify a current backup and restore procedure;
2. review `npx prisma migrate status`;
3. run `npx prisma migrate deploy` with the deployment database identity;
4. run `npx prisma generate` when the schema/client changed;
5. build and deploy the application artifact;
6. verify readiness, login, and critical workflows.

Schema rollback normally requires a reviewed forward migration. Destructive
reset/truncate/delete procedures are not normal deployment mechanisms.

See [docs/DATABASE.md](docs/DATABASE.md) for migration history, baseline
considerations, and recovery guidance.

## 9. API structure

The API is REST/JSON with a global `/api` prefix.

| Domain | Controller base path |
|---|---|
| Authentication | `/api/auth` |
| Health | `/api/health` |
| Users and RBAC administration | `/api/users` |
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

OpenAPI is generated at runtime from Nest controllers and DTOs. Swagger UI is
enabled outside production by default and disabled in production unless
`SWAGGER_ENABLED=true` is explicitly set. The raw OpenAPI JSON is exposed at
`<swagger-path>-json`.

## 10. Error handling and validation

- A global `ValidationPipe` transforms payloads, accepts whitelisted DTO
  properties, and rejects unknown properties.
- Domain DTOs use `class-validator` for required fields, formats, ranges, and
  enum values.
- Domain services throw standard Nest exceptions for invalid state,
  conflicts, missing resources, and permission failures.
- Authentication failures use generic messages to reduce account enumeration.
- Most errors use Nest's standard exception response format. There is no
  custom global response envelope or custom exception filter.
- OpenAPI documents the shared error shape, including `statusCode`, `error`,
  `message`, and optional `correlationId`.

## 11. Security controls

- Helmet supplies secure HTTP response headers.
- Credential-aware CORS is enabled. Wildcard origins are rejected, and
  production origins must use exact HTTPS origins.
- `TRUST_PROXY_HOPS` controls whether and how many proxy hops Express trusts
  for forwarded client-address headers.
- Global JWT and permission guards protect non-public routes.
- The refresh cookie is HTTP-only, secure in production, `SameSite=Lax`, and
  scoped to `/api/auth`.
- Refresh tokens are random and stored only as SHA-256 hashes.
- Login and refresh endpoints are rate-limited. Repeated failed logins
  receive progressive backoff.
- Login failures do not reveal whether an account exists.
- DTO validation rejects unknown properties.
- Swagger is not exposed by default in production.

See [docs/SECURITY.md](docs/SECURITY.md) for the full security contract and
hardening opportunities.

## 12. Logging, correlation, health, and shutdown

- Every request receives a safe correlation ID, returned in
  `x-correlation-id`. A valid client-supplied ID is accepted; otherwise a
  UUID is generated.
- Failed responses produce a structured warning containing correlation ID,
  method, path, and status. It intentionally excludes request bodies,
  credentials, and tokens.
- `GET /api/health` returns service status and service name.
- The health endpoint is a lightweight process-level probe and does not query
  PostgreSQL.
- Nest shutdown hooks are enabled.
- `PrismaService` disconnects during module destruction.

The repository does not contain centralized logs, metrics, distributed
tracing, error tracking, or alerting. A deployment platform must collect
stdout/stderr, protect log access, define retention, and alert on failed
health probes and elevated error rates.

## 13. CI architecture

```mermaid
flowchart LR
    Event[PR or push to main] --> Build[Build workflow]
    Event --> Test[Test workflow]
    Event --> Lint[Lint workflow]

    Build --> BBuild[Backend production build]
    Build --> FBuild[Frontend production build]
    Test --> Unit[Backend unit + OpenAPI]
    Test --> RBAC[Backend RBAC HTTP suite]
    Test --> Security[Backend security suite]
    Test --> Prisma[Prisma validate]
    Test --> Audit[Dependency audits]
    Test --> Frontend[Frontend Vitest suite]
    Lint --> BackendType[Backend production typecheck]
    Lint --> FrontendType[Frontend lint + typecheck]
```

All workflows use Node `22.22.3`, `npm ci`, npm caching, least-privilege
`contents: read` permissions, and concurrency cancellation. Backend jobs run
Prisma generation with a non-secret placeholder `DATABASE_URL`; no CI job
connects to PostgreSQL.

CI does not provision a disposable database, apply migrations, build a
container, publish an artifact, deploy an environment, or run a staging smoke
test. There is no deployment workflow.

## 14. Current architectural limitations

- The AWS production edge, managed hosting resources, deployment workflow,
  and infrastructure-as-code are not implemented.
- The local NGINX container provides SPA fallback and `/api` routing, but the
  final CloudFront/ALB routing configuration is still pending.
- No database-aware readiness endpoint exists.
- The API route tree is not versioned.
- Failed-login backoff state is in-memory and instance-local.
- JWTs do not declare issuer or audience claims.
- Refresh-token reuse does not revoke a token family.
- PostgreSQL integration suites and migration application are absent from CI.
- Centralized observability, alerting, backup automation, and restore testing
  are outside the repository.
- There is no cache, queue, background worker, distributed rate limiter,
  service discovery, or autoscaling configuration.
- Resume storage is currently local to one backend instance. A multi-instance
  deployment requires an S3-compatible implementation or another shared
  private store before horizontal scaling.
- Local replacement/deletion cleanup is best-effort after the database state
  change; orphan-object monitoring is not implemented.

## 15. Related documentation

- [Project README](README.md)
- [Planned deployment architecture](docs/DEPLOYMENT.md)
- [Database and migration guide](docs/DATABASE.md)
- [Security guide](docs/SECURITY.md)
- [Backend guide](backend/README.md)
- [Frontend guide](frontend/README.md)

## Resource-request lifecycle completion

The customer-interview state is stored directly on `ResourceRequest`. The
`PATCH /api/resource-requests/:id/interview` endpoint owns transitions,
scheduled-date/outcome validation, authorization, and audit recording. A
scheduled interview requires a date; passed and failed interviews require an
outcome. The allowed lifecycle is `NOT_REQUIRED -> PENDING -> SCHEDULED ->
PASSED|FAILED`, with `PENDING` also able to complete directly.

Automatic expiry is an idempotent domain operation. Submitted and approved
requests become expired after a configurable grace period beyond the expected
fulfilment date (or request end date). Conditional status updates prevent
double expiry under concurrent sweeps. Expiry writes approval history, an
audit record, and requester/approver notifications. The in-process scheduler
uses a non-overlapping interval and can be disabled when an external job
runner is introduced. Expired requests are excluded from matching and are
explicitly rejected by allocation creation.
