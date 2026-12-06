# Yuktara Security Guide

## Purpose

This document describes the security controls implemented in the current
Yuktara application and the additional requirements for a production
deployment. It also records known hardening opportunities without implying
that those improvements are already implemented.

Related documents:

- [Project README](../README.md)
- [Architecture](../ARCHITECTURE.md)
- [Deployment plan](DEPLOYMENT.md)
- [Database guide](DATABASE.md)

## Security model

Yuktara uses a short-lived bearer access token for API authorization and a
rotating HTTP-only refresh cookie for session renewal. PostgreSQL is the
source of truth for users, roles, and permissions. The backend is the security
boundary; frontend guards only improve usability.

```mermaid
flowchart LR
    Browser[Browser]
    API[NestJS API]
    JWT[JWT guard]
    Perm[Permission guard]
    DB[(PostgreSQL)]

    Browser -->|Access token + refresh cookie| API
    API --> JWT
    JWT --> Perm
    Perm -->|Load current roles/permissions| DB
```

## JWT access authentication

### Issuance

`POST /api/auth/login`:

- accepts email and password;
- normalizes the email for lookup;
- verifies the password with bcrypt;
- returns a generic failure for unknown, inactive, locked, or invalid
  credentials;
- signs an access token with the configured `JWT_ACCESS_SECRET`;
- sets a default access-token lifetime of 900 seconds;
- includes a `type: "access"` token-type claim.

Unknown accounts are compared against a dummy bcrypt hash to reduce
account-enumeration timing differences. Error messages do not distinguish an
unknown account from a wrong password.

### Verification

The global JWT guard:

- requires `Authorization: Bearer <token>` for protected endpoints;
- verifies the signature and expiration;
- rejects token types other than `access`;
- reloads the current user, roles, and permissions from PostgreSQL;
- returns `401 Unauthorized` for missing, invalid, or expired tokens.

Reloading permissions on each protected request ensures role/permission
changes take effect without waiting for the access token to expire.

### Secret requirements

`JWT_ACCESS_SECRET` is required and must contain at least 32 characters when
the runtime configuration is validated. In staging and production it must:

- come from the platform secret manager;
- be unique to the environment;
- not be committed to source control;
- not appear in images, build arguments, logs, or documentation;
- be rotated through an approved process.

The current implementation uses a symmetric signing secret and does not
declare separate issuer, audience, or key-identifier claims.

## Refresh-token rotation

### Storage

- Refresh tokens are generated with 48 random bytes and encoded as base64url.
- Only the SHA-256 hash is stored in the `RefreshSession.tokenHash` column.
- The raw token is transported only in the HTTP-only cookie.
- Sessions have an expiration and optional `revokedAt` timestamp.

### Login and refresh flow

On login, the backend creates a refresh session and sets the cookie.

On `POST /api/auth/refresh`:

1. the backend hashes the cookie value;
2. it loads the matching session and user;
3. it rejects missing, revoked, expired, or inactive-user sessions;
4. it conditionally revokes the old session;
5. it creates a new refresh session;
6. it returns a new access token and rotates the cookie.

On `POST /api/auth/logout`, the backend revokes the session when present and
clears the cookie.

### Rotation considerations

The current implementation prevents reuse of an already-revoked token from
creating another session. It does not yet implement token-family reuse
detection that revokes all descendants when an old token is presented.

## Cookie security

The refresh cookie is configured as follows:

| Attribute | Current value |
|---|---|
| `HttpOnly` | `true` |
| `Secure` | `process.env.COOKIE_SECURE === "true"`; mandatory when `NODE_ENV=production` |
| `SameSite` | `Lax` |
| `Path` | `/api/auth` |
| `Max-Age` | `JWT_REFRESH_TTL_DAYS`, default 7 days |
| Name | `REFRESH_COOKIE_NAME`, default `yuktara_refresh` |

Production requirements:

- set `NODE_ENV=production`;
- set `COOKIE_SECURE=true`;
- serve the application only through HTTPS;
- redirect HTTP to HTTPS;
- keep the frontend and API same-origin when possible;
- do not expose the refresh token to JavaScript;
- do not log cookie values.

`SameSite=Lax` supports the planned same-origin staging architecture. A truly
cross-site frontend/API deployment requires an explicit review of
`SameSite=None`, Secure behavior, CORS, and the browser's treatment of
third-party cookies.

## RBAC authorization

### Model

```text
User --< UserRole >-- Role --< RolePermission >-- Permission
```

The backend's global permission guard evaluates the permission declared by
each controller operation. A permission decorator may list multiple accepted
permissions.

| Condition | Result |
|---|---|
| Missing/invalid access token | `401 Unauthorized` |
| Valid access token without required permission | `403 Forbidden` |
| Valid access token with required permission | Request proceeds to domain logic |

The permission guard is applied after JWT authentication and the current
principal is loaded from PostgreSQL.

### Role matrix

| Role | Effective permissions |
|---|---|
| `ADMIN` | All 17 canonical permissions |
| `PROJECT_MANAGER` | `employees.read.all`, `skills.read`, `requests.read`, `requests.manage`, `allocations.read`, `allocations.initiate`, `projects.read`, `projects.manage` |
| `RESOURCE_MANAGER` | `employees.read.all`, `employees.manage`, `skills.read`, `requests.read`, `requests.approve`, `allocations.read`, `allocations.initiate`, `allocations.manage`, `projects.read`, `projects.manage`, `analytics.read` |
| `LEARNING_AND_DEVELOPMENT` | `employees.read.all`, `skills.read`, `skills.manage` |
| `EMPLOYEE` | `employees.read.own`, `employees.update.own`, `skills.read`, `requests.read`, `allocations.read` |

The committed RBAC seed retains the legacy `LEARNING_DEVELOPMENT` role with
the same three grants as `LEARNING_AND_DEVELOPMENT`.

### Administrative controls

- `ADMIN` is the only role allowed to manage users and role permissions.
- The canonical `ADMIN` permission set is protected from ordinary permission
  edits.
- Client-supplied actor identifiers cannot replace the authenticated actor.
- The frontend's role-aware navigation and route guards are not authoritative.

## CORS

The backend enables credential-aware CORS. Production rules are:

- `CORS_ORIGINS` is a comma-separated list of exact origins;
- wildcard `*` is rejected because credentials are enabled;
- production origins must use HTTPS;
- paths and fragments are not valid origin entries;
- if no origin is configured in production, no cross-origin browser request
  is authorized.

For the planned same-origin staging deployment, the frontend and API use the
same hostname and CORS is not required. If a cross-origin architecture is
selected, the frontend origin, API origin, cookie attributes, and trusted
proxy topology must be reviewed together.

## Rate limiting and abuse controls

### Throttle configuration

| Endpoint group | Window | Limit | Block duration |
|---|---:|---:|---:|
| Login | 60 seconds | 10 | 60 seconds |
| Refresh | 60 seconds | 30 | 60 seconds |

Repeated failed logins also use a progressive in-memory backoff with
thresholds at 5, 10, 15, and 20 failures. A successful login clears the
record. The key combines a normalized email and client IP hash.

### Current boundaries

- Failed-login state is in memory and is not shared across API instances.
- The API does not currently use Redis or another distributed rate limiter.
- The progressive backoff does not permanently lock an account.
- Application restarts clear in-memory throttle state.

One API instance is therefore recommended for the first staging deployment
unless shared throttling is implemented.

## HTTP and input security

- Helmet supplies secure HTTP response headers.
- A global `ValidationPipe` transforms payloads, accepts whitelisted
  properties, and rejects unknown properties.
- DTOs validate required values, formats, ranges, dates, and enum members.
- Correlation IDs accept only a bounded safe character set.
- Failure logs contain correlation ID, method, path, and status, but not
  request bodies or credentials.
- Swagger UI is disabled by default in production.
- The API does not create its own TLS listener; TLS belongs at the trusted
  edge.

## Employee resume and document security

- Resume uploads accept only PDF and DOCX and are limited to 5 MB by both
  Multer and server-side validation.
- The server verifies actual content signatures: PDF must begin with
  `%PDF-`, and DOCX must be a ZIP/OOXML package containing the expected
  content-type and main-document entries. A filename extension or client MIME
  type alone is never accepted as proof of file type.
- Original filenames are sanitized for display and attachment headers, while
  storage keys are generated UUID paths. Storage keys are not returned by the
  API or written to audit values.
- The local storage implementation rejects traversal keys, resolves every
  path beneath its configured root, and uses exclusive writes to prevent key
  collisions.
- Employees may manage only their own resumes. Cross-employee access is
  rejected in the service even when a route is reached with a valid token.
- Project Managers may read resumes with `employees.read.all`; Resource
  Managers and Administrators may additionally mutate them with
  `employees.manage`. Learning & Development document access is denied.
- Downloads are authenticated API responses with attachment headers. There
  are no public object URLs, static-file aliases, or directory listings.
- Upload, download, replacement, and deletion are audited. Audit payloads
  contain document metadata but not the private storage key.

Production requirements for the current local implementation:

- mount `DOCUMENT_STORAGE_PATH` on durable, non-public storage;
- use one backend instance unless a shared S3-compatible adapter is added;
- restrict operating-system permissions to the backend runtime identity;
- back up the storage volume together with the database, or adopt a managed
  object store before horizontal scaling; and
- monitor or periodically remove unreferenced objects left by failed cleanup.

## Reverse proxy and client-IP trust

`TRUST_PROXY_HOPS` controls Express trust for forwarded client-address
headers.

- Keep it `0` when the API is reached directly.
- Set it to the exact number of trusted proxies in the deployment path.
- Do not use a permissive value that allows arbitrary clients to spoof
  `X-Forwarded-For`.
- Ensure the edge overwrites forwarded headers rather than appending
  untrusted client values.

Incorrect proxy trust can affect audit IP addresses and abuse-control keys.

## Environment secrets

### Runtime secret contract

| Name | Classification | Handling |
|---|---|---|
| `DATABASE_URL` | Secret | Store in a secret manager; inject at runtime; never log |
| `JWT_ACCESS_SECRET` | Secret | Store in a secret manager; rotate through an approved process |
| `ADMIN_PASSWORD` | One-time secret | Supply only to the explicit bootstrap operation |

### Non-secret configuration

`NODE_ENV`, `PORT`, `JWT_ACCESS_TTL_SECONDS`, `JWT_REFRESH_TTL_DAYS`,
`REFRESH_COOKIE_NAME`, `COOKIE_SECURE`, `CORS_ORIGINS`,
`TRUST_PROXY_HOPS`, `SWAGGER_ENABLED`, and `SWAGGER_PATH` are configuration
values rather than secrets, but they still require controlled deployment
configuration.

`DOCUMENT_STORAGE_PATH` is also non-secret configuration. It must point to a
private directory that is excluded from frontend assets, source control,
image layers, and public static serving.

`VITE_API_BASE_URL` and `VITE_API_PROXY_TARGET` are frontend build-time
configuration and are embedded into the browser bundle. Never use them to
carry secrets.

## Production security checklist

- [ ] `NODE_ENV=production` is set.
- [ ] `COOKIE_SECURE=true` is set.
- [ ] HTTPS is enforced and HTTP redirects to HTTPS.
- [ ] `JWT_ACCESS_SECRET` is unique, random, at least 32 characters, and
      stored in the secret manager.
- [ ] `DATABASE_URL` uses TLS and a restricted role.
- [ ] The database is not publicly reachable.
- [ ] `CORS_ORIGINS` contains only approved exact HTTPS origins, or is not
      needed for same-origin hosting.
- [ ] `TRUST_PROXY_HOPS` matches the actual trusted proxy chain.
- [ ] Swagger UI is disabled unless explicitly approved.
- [ ] No secret or `.env` file is present in source control, images, build
      output, or logs.
- [ ] Login and refresh rate limits are monitored.
- [ ] Audit immutability and retention settings are verified.
- [ ] Database backups and restore testing are active.
- [ ] Logs are protected, retained, and checked for credential leakage.
- [ ] Dependency audit findings are reviewed before release.

## Known security-hardening opportunities

These are not implemented today:

1. Add explicit JWT issuer and audience validation.
2. Add refresh-token family/reuse detection.
3. Move progressive login backoff to shared storage for multi-instance
   deployments.
4. Add a database-aware readiness endpoint without exposing sensitive error
   details.
5. Add centralized security-event monitoring and alerting.
6. Add CSP/nonces or a reviewed static-asset hosting policy at the edge.
7. Add automated secret scanning and signed build provenance.
8. Add dependency/container scanning and an SBOM to releases.
9. Add MFA or enterprise SSO when required by organizational policy.
10. Define and test key-rotation and emergency access-revocation procedures.

## Security test coverage

The repository includes:

- a dedicated Nest HTTP RBAC suite in
  `backend/src/auth/rbac.authorization.spec.ts`;
- a security test suite covering rate limits, progressive failed-login
  throttling, refresh-token rotation, Helmet headers, and account-enumeration
  resistance;
- OpenAPI integration tests;
- frontend tests for session and route-guard behavior.

The dedicated RBAC suite is run by `npm run test:rbac` and by the
`backend-rbac` CI job. The security suite is run by `npm run test:security`
and by the `backend-security` CI job.
