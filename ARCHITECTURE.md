# Yuktara Architecture

This document describes the architecture that is implemented in this
repository as of December 5, 2026. It deliberately separates current runtime
components from infrastructure that may be planned for a deployment
environment.

## 1. Current System Overview

Yuktara is a two-workspace web application:

```text
Browser
  |
  | HTTPS
  v
Trusted reverse proxy / load balancer / static host
  |-- /                         -> frontend static assets
  `-- /api/*                    -> NestJS API
                                      |
                                      v
                                  PostgreSQL
```

- `frontend/` is a React 19 single-page application built with TypeScript 6
  and Vite 8.
- `backend/` is a NestJS 12 REST API built with Express, Prisma 7, and
  PostgreSQL.
- There is no root npm workspace and no root `package.json`.
- The API uses the global `/api` prefix. It does not currently expose an
  `/api/v1` versioned route tree.

The repository does not contain a Dockerfile, Docker Compose file, Kubernetes
manifest, NGINX configuration, deployment workflow, or managed deployment
script. The `infra/docker/nginx/` directory is only an empty scaffold. Any
container, reverse-proxy, or orchestration setup is therefore an operator or
platform responsibility until those artifacts are added and reviewed.

## 2. Implemented Technology Stack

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

Redis, BullMQ, Passport OAuth, MFA, Sentry, PostHog, Kubernetes, NGINX, and
the application-level TLS listener described in earlier drafts are not part of
the current implementation.

## 3. Application Boundaries

### Frontend

The frontend is a Vite SPA. Its Axios client uses:

- `VITE_API_BASE_URL`, defaulting to `/api`, as the API base URL.
- `withCredentials: true`, so cross-origin API deployments must use HTTPS
  and compatible cookie/CORS settings.

The Vite development server proxies `/api` to
`http://127.0.0.1:4000` by default. `VITE_API_PROXY_TARGET` is a development
server override only.

Production hosting must serve the generated `frontend/dist` assets and route
the `/api` path to the backend when using the default same-origin API URL.
No production web-server configuration is committed.

### Backend

The Nest application:

- binds the HTTP listener to `0.0.0.0`;
- serves the API under `/api`;
- uses global DTO validation with whitelisting, rejection of unknown
  properties, and transformation;
- enables Helmet, cookie parsing, credential-aware CORS, and request
  correlation IDs;
- enables Nest shutdown hooks;
- exposes the generated OpenAPI document and Swagger UI only when explicitly
  enabled or outside production.

## 4. API Strategy

The API is REST/JSON and currently uses the `/api` prefix. Controllers are
organized by domain:

| Domain | Controller base path |
|---|---|
| Authentication | `/api/auth` |
| Health | `/api/health` |
| Users and RBAC administration | `/api/users` |
| Employees | `/api/employees` |
| Projects | `/api/projects` |
| Resource requests | `/api/resource-requests` |
| Matching and allocations | `/api/allocations` |
| Skills | `/api/skills` |
| Analytics | `/api/analytics` |
| Notifications | `/api/notifications` |
| Audit | `/api/audit-logs` |

Authentication endpoints (`login`, `refresh`, and `logout`) and the health
probe are public. Other endpoints use JWT bearer authentication and
permission guards. The generated OpenAPI document currently contains 57 paths
and 127 schemas; the OpenAPI integration test compares that document with the
routes registered by Nest.

## 5. Authentication, Authorization, and Security

### Authentication

- Login verifies a bcrypt password hash and returns a signed JWT access token.
- The refresh token is random, stored only as a SHA-256 hash in PostgreSQL,
  and rotated on each refresh.
- The refresh token is sent in an HTTP-only cookie scoped to `/api/auth`,
  with `SameSite=Lax`.
- `COOKIE_SECURE=true` is mandatory when `NODE_ENV=production`.
- Access-token and refresh-session lifetimes are controlled by
  `JWT_ACCESS_TTL_SECONDS` and `JWT_REFRESH_TTL_DAYS`.

### Authorization

Authorization is enforced by backend JWT and permission guards. The frontend
route guards and navigation are usability controls, not the security
boundary. Roles and permissions are stored in PostgreSQL and resolved for
each authenticated request.

The implemented roles are `ADMIN`, `PROJECT_MANAGER`, `RESOURCE_MANAGER`,
`LEARNING_AND_DEVELOPMENT`, and `EMPLOYEE`. The backend also normalizes the
legacy `LEARNING_DEVELOPMENT` role name. The `ADMIN` permission set is
protected from ordinary permission edits.

### HTTP Security

- Helmet supplies secure HTTP response headers.
- CORS credentials are enabled, so wildcard origins are rejected.
- Production CORS origins must be explicit HTTPS origins when configured.
- `TRUST_PROXY_HOPS` controls whether and how many proxy hops Express trusts
  for forwarded client-address headers. It must match the actual ingress
  topology.
- DTOs are validated globally; unknown properties are rejected.
- Login and refresh endpoints are rate-limited, and repeated failed logins
  receive progressive backoff.
- Sensitive authentication failures use a generic response to reduce account
  enumeration.

There is no application-level TLS configuration. HTTPS must terminate at a
trusted reverse proxy, load balancer, or platform ingress, and the proxy must
forward the original host/protocol information consistently.

## 6. Data Architecture

PostgreSQL is the only persistent application datastore. Prisma owns the
schema and committed migrations under `backend/prisma/migrations/`.

Major model groups are:

- identity and authorization: `User`, `Role`, `Permission`, `UserRole`,
  `RolePermission`, and `RefreshSession`;
- workforce: `Employee`, `EmployeeSkill`, `Certification`, and `Skill`;
- delivery: `Project`, `ResourceRequest`, `ResourceRequestSkill`,
  `Allocation`, `AllocationHistory`, and `ResourceRequestShortlist`;
- workflow and communication: `ApprovalHistory` and `Notification`;
- compliance: `AuditLog` and `AuditRetentionPolicy`.

Audit records are append-only at the database layer. A PostgreSQL trigger
rejects updates and deletes to `AuditLog` rows.

### Migration Strategy

The application never runs `prisma migrate deploy` during startup. Schema
changes are deployed as a separate, controlled operator step:

1. take and verify a database backup;
2. review `npx prisma migrate status`;
3. run `npx prisma migrate deploy` with the deployment database URL;
4. run `npx prisma generate` when the Prisma client/schema changed;
5. deploy the application and verify health and critical workflows.

`prisma migrate reset`, destructive SQL, truncation, and deletion of
production data are not normal deployment procedures. Migration rollback
must use a reviewed forward-fix migration unless a separately verified
backup/restore plan is approved.

## 7. Production Deployment Topology

The repository does not implement deployment infrastructure. A compatible
production topology is:

```text
Internet
   |
HTTPS load balancer / reverse proxy
   |-- static frontend host
   `-- HTTP request to NestJS on a private network
          `-- TLS PostgreSQL connection
```

Required operator decisions:

- terminate public TLS at the ingress;
- redirect HTTP to HTTPS;
- set `COOKIE_SECURE=true`;
- configure `CORS_ORIGINS` only for genuinely cross-origin frontend origins;
- set `TRUST_PROXY_HOPS` to the exact number of trusted proxy hops, or leave it
  at `0` when the API is reached directly;
- restrict PostgreSQL network access and use a TLS-enabled database URL where
  supported;
- store secrets in the platform secret manager, not repository files or
  container images;
- provide PostgreSQL backups, retention, monitoring, and a tested restore
  procedure outside the application repository.

The current health endpoint is a lightweight process-level probe. It does
not query PostgreSQL or verify every downstream dependency, so it should not
be treated as a complete readiness check without an external platform-specific
readiness policy.

## 8. Logging, Health, and Shutdown

- Every request receives a safe correlation ID, returned in
  `x-correlation-id`.
- Failed responses produce a structured, secret-free warning containing the
  correlation ID, method, path, and status.
- Most application errors use Nest's standard exception response format;
  there is no custom global response envelope or custom exception filter.
- `GET /api/health` returns the service status and service name.
- Nest shutdown hooks are enabled, and `PrismaService` disconnects during
  module destruction.

The repository does not include centralized logs, metrics, distributed
tracing, error tracking, or alerting. Production platforms should collect
stdout/stderr, protect log access, define retention, and alert on failed
health probes and elevated `4xx`/`5xx` rates.

## 9. CI/CD and Test Strategy

The repository has three GitHub Actions workflows:

- `build.yml`: backend and frontend production builds;
- `lint.yml`: backend production-source typecheck and frontend lint/typecheck;
- `test.yml`: backend unit tests, OpenAPI integration tests, RBAC tests,
  Phase 10 security tests, frontend tests, Prisma schema validation, and
  dependency audits.

CI uses Node.js `22.22.3`. Prisma generation and validation use a
non-secret placeholder `DATABASE_URL` because Prisma config resolves the
variable at configuration load time; schema validation does not connect to a
database.

There is no deployment workflow. CI success is evidence that the checked-in
code passes the repository's automated checks, not evidence that a production
environment has been configured or deployed.

## 10. Scaling and Reliability Boundaries

The API is stateless apart from PostgreSQL-backed application state and the
in-memory failed-login throttle state. Multiple API instances can serve
traffic, but each instance has its own throttling map, so rate-limit behavior
is not globally coordinated.

There is no implemented cache, queue, background worker, distributed rate
limiter, service discovery, or autoscaling configuration. Those capabilities
must be introduced and reviewed as architecture changes rather than assumed
from the empty `infra/` scaffold.
