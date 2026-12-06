# Docker Staging Foundation

## Purpose and status

This repository now includes a local staging foundation built with Docker:

- a multi-stage NestJS backend image;
- a multi-stage Vite frontend image served by unprivileged NGINX;
- an NGINX same-origin `/api` reverse proxy and React SPA fallback;
- a PostgreSQL service with a persistent volume;
- a separate one-shot Prisma migration service; and
- Compose dependency rules that start the API only after migrations succeed.

This foundation supports local rehearsal and container publication. It does
**not** implement the planned AWS staging environment. The AWS architecture,
managed PostgreSQL, CloudFront, ALB, ECS Fargate, Secrets Manager, and
GitHub Actions OIDC release process remain planned as described in
[DEPLOYMENT.md](DEPLOYMENT.md).

## Architecture

```mermaid
flowchart LR
    Browser[Browser] -->|http://localhost:8080| Frontend[Frontend container<br/>unprivileged NGINX]
    Frontend -->|/api/*| Backend[Backend container<br/>NestJS :4000]
    Frontend -->|static assets| Assets[Vite build output]
    Backend --> PostgreSQL[(PostgreSQL :5432)]
    Backend --> ResumeVolume[(Private resume volume)]
    Migrate[One-shot migration container<br/>prisma migrate deploy] --> PostgreSQL
    Migrate -->|must complete successfully| Backend
```

Only the frontend/NGINX service publishes a host port. The API and PostgreSQL
services are reachable only on the private Compose network.

## Prerequisites

- Docker Engine with Docker Compose v2
- Node.js `22.22.3` for local application development
- Enough disk space for Node build layers, PostgreSQL data, and frontend build
  output

The image builds use the pinned `node:22.22.3-bookworm-slim` base image.

## Configuration

Create a local Compose environment file from the committed template:

```powershell
Copy-Item .env.example .env
```

Replace every placeholder in `.env`. In particular:

- set a unique local PostgreSQL password;
- set `DATABASE_URL` to the matching PostgreSQL service URL;
- set `JWT_ACCESS_SECRET` to a random value of at least 32 characters; and
- do not commit `.env`.

The root `.env.example` is a template only. It does not contain usable
credentials.

For the HTTP-only local rehearsal, the template uses:

```dotenv
NODE_ENV=staging
COOKIE_SECURE=false
CORS_ORIGINS=
```

The empty CORS list is intentional because the browser calls the same-origin
`/api` route. A real HTTPS staging environment must use `NODE_ENV=production`,
`COOKIE_SECURE=true`, HTTPS CORS origins if cross-origin access is used, and
the final trusted-proxy count.

Employee resumes are stored in the dedicated
`yuktara-employee-documents` named volume mounted at
`/app/storage/employee-documents`. The directory is not copied into the
image and is not exposed through NGINX.

## Start the stack

Validate the expanded Compose model first:

```powershell
docker compose -f compose.staging.yaml config
```

Build and start the stack:

```powershell
docker compose -f compose.staging.yaml up --build
```

The startup order is:

1. PostgreSQL becomes healthy.
2. The `migrate` service runs `prisma migrate deploy` once.
3. The backend starts only if the migration container exits successfully.
4. The backend becomes healthy after `/api/health` and a PostgreSQL
   `SELECT 1` both succeed.
5. The frontend/NGINX service starts and publishes port `8080`.

The API process never runs migrations itself.

## Verification

With the stack running:

```powershell
curl.exe http://localhost:8080/healthz
curl.exe http://localhost:8080/api/health
curl.exe -I http://localhost:8080/
curl.exe -I http://localhost:8080/employees
```

Expected behavior:

- `/healthz` returns `200` from NGINX;
- `/api/health` returns the NestJS health response through the proxy;
- `/` serves the frontend entry document;
- a direct application route such as `/employees` returns the frontend entry
  document through the SPA fallback rather than an NGINX `404`; and
- the backend port is not published directly to the host.

Inspect service state with:

```powershell
docker compose -f compose.staging.yaml ps
docker compose -f compose.staging.yaml logs migrate
docker compose -f compose.staging.yaml logs backend
```

## Stop and reset

Stop the stack while preserving the PostgreSQL volume:

```powershell
docker compose -f compose.staging.yaml down
```

Delete the local staging database volume as an explicit reset operation:

```powershell
docker compose -f compose.staging.yaml down --volumes
```

The second command permanently deletes the local Compose database. Never use
it against a database outside this local staging stack.

## Security notes

- No application secret is embedded in a Dockerfile, image layer, or Compose
  file.
- Runtime values are injected through environment-variable references.
- The frontend image uses the NGINX unprivileged image and listens on `8080`.
- The backend image runs as the official Node non-root user.
- Local `.env` files and dependency/build directories are excluded from image
  contexts.
- The Compose database has no published host port.
- `COOKIE_SECURE=false` is limited to the HTTP-only local rehearsal and must
  not be copied into an HTTPS production deployment.
- NGINX forwards request and response cookies by default and explicitly
  forwards the host, client IP, and proxy protocol headers.
- Resume files are available only through authenticated backend download
  routes; the NGINX container cannot serve the storage volume.

## Known limitations

- The Compose stack is a local staging rehearsal, not the planned AWS
  deployment.
- The API health endpoint remains process-level liveness. Container readiness
  combines it with a direct database query, but the application does not yet
  expose a dedicated `/api/ready` endpoint.
- No image registry, image signing, vulnerability scanning, or automated
  rollback workflow is included.
- No persistent log aggregation, metrics, tracing, or alerting is included.
- Local PostgreSQL storage is not a substitute for RDS backups or
  point-in-time recovery.
- The local resume volume is appropriate only for a single backend instance.
  A scaled ECS deployment requires an S3-compatible storage implementation.
