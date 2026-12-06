# Yuktara Staging Deployment Plan

## Purpose and status

This document defines the planned first staging deployment for Yuktara.

> **Implementation status**
>
> The AWS resources, infrastructure-as-code, GitHub Actions deployment
> workflow, and managed operational procedures described here are **planned
> and are not currently implemented in the repository**.
>
> The application code, production build commands, runtime environment
> contract, PostgreSQL migration history, health endpoint, and CI workflows
> described in this document do exist today.
>
> A local Docker and NGINX staging foundation now exists in
> [DOCKER.md](DOCKER.md). It supports rehearsal but is not the AWS staging
> deployment described in this plan.

The deployment should be implemented only after the gaps in
[Known implementation prerequisites](#known-implementation-prerequisites) are
completed and reviewed.

## Objectives

The first staging deployment should:

- provide a public HTTPS staging hostname;
- keep frontend and API on the same origin;
- run the NestJS API as a containerized workload on private networking;
- use managed PostgreSQL with backups and point-in-time recovery;
- inject secrets without storing them in source control or images;
- deploy from the exact commit that passed CI;
- apply migrations as a separate, auditable release step;
- provide health, readiness, smoke-test, and rollback procedures;
- minimize operational complexity before production hardening.

## Planned AWS architecture

```mermaid
flowchart TB
    User[Browser]

    subgraph AWS[AWS staging account]
        Route53[Route 53 DNS]
        CloudFront[CloudFront distribution]
        S3[S3 frontend origin]
        ALB[Application Load Balancer]
        ECS[ECS Fargate service]
        Task[Backend container]
        RDS[(Amazon RDS PostgreSQL)]
        Secrets[Secrets Manager]
        ECR[ECR container registry]
        CW[CloudWatch logs and alarms]
        Backup[RDS backups and PITR]
        GH[GitHub Actions with OIDC]
    end

    User -->|HTTPS| Route53
    Route53 --> CloudFront
    CloudFront -->|SPA assets| S3
    CloudFront -->|/api/*| ALB
    ALB -->|private HTTP or TLS| Task
    ECS --> Task
    Task -->|TLS PostgreSQL| RDS
    Secrets -->|task secrets| Task
    GH -->|publish image| ECR
    GH -->|update ECS service| ECS
    ECR --> ECS
    Task -->|stdout/stderr| CW
    RDS --> Backup
```

### Component responsibilities

| Component | Planned responsibility |
|---|---|
| Route 53 | Staging DNS record for the public hostname |
| CloudFront | TLS termination, static frontend delivery, `/api/*` forwarding, SPA fallback behavior |
| Amazon S3 | Versioned storage for built frontend assets |
| Application Load Balancer | Private HTTP/HTTPS ingress to the ECS service and health-check routing |
| ECS Fargate | Runs the backend container without managing hosts |
| Amazon ECR | Stores immutable backend container images |
| Amazon RDS for PostgreSQL | Managed PostgreSQL database, backups, point-in-time recovery, monitoring |
| AWS Secrets Manager | Stores database credentials and the JWT signing secret |
| GitHub Actions OIDC | Authenticates to AWS without long-lived access keys and performs release tasks |
| CloudWatch | Collects container/application logs and provides operational alarms |

## HTTPS and same-origin routing

The recommended topology uses one hostname, for example
`staging.yuktara.example`:

```text
https://staging.yuktara.example/       -> frontend SPA
https://staging.yuktara.example/api/*  -> NestJS API
```

This supports the current frontend contract:

- `VITE_API_BASE_URL` remains unset or equals `/api`;
- Axios sends credentials on the same origin;
- the refresh cookie remains `SameSite=Lax`;
- cross-origin CORS is not required;
- no API hostname is embedded into the frontend artifact.

Required edge behavior:

- redirect HTTP to HTTPS;
- present a valid ACM certificate;
- route `/api/*` to the ALB, not the static origin;
- serve existing frontend assets directly;
- return `index.html` for application routes that do not match a static asset;
- do not expose the PostgreSQL database or ECS task directly to the internet.

`SameSite=Lax` means a truly cross-site frontend/API topology would require a
separate cookie and CORS design review. The planned staging topology avoids
that change.

## Network design

Recommended staging network boundaries:

- place the ALB, ECS tasks, and RDS instance in private subnets;
- permit public ingress only through CloudFront for frontend assets and
  through the ALB for `/api/*`;
- allow the ECS task to reach only the required PostgreSQL port and approved
  outbound endpoints;
- restrict RDS security-group ingress to the ECS task security group;
- prefer private DNS and private endpoints where available;
- do not expose RDS or the ECS task directly to the public internet.

The exact trust-proxy count for `TRUST_PROXY_HOPS` depends on the final edge
path. It must be set to the actual number of trusted proxies rather than
copied from an example.

## Container and artifact requirements

The repository contains a backend Dockerfile that builds the artifact with:

```text
Node.js 22.22.3
npm ci
npx prisma generate
npm run build
production dependency pruning
node dist/main.js
```

Required container properties:

- do not copy `.env` files into the image;
- do not place secrets in build arguments or image layers;
- run as a non-root user where practical;
- expose the port selected by `PORT`;
- forward SIGTERM to Node and allow Nest shutdown hooks to close Prisma;
- use a liveness check against `/api/health`;
- use a separate readiness check once a database-aware readiness endpoint
  exists;
- label the image with the immutable source commit and build metadata.

The frontend build command is:

```powershell
cd frontend
npm ci
npm run build
```

The resulting `frontend/dist` directory is uploaded to S3 with cache headers
appropriate for hashed assets and conservative revalidation for
`index.html`.

## Environment variables and secrets

### Backend runtime variables

| Variable | Source | Requirement |
|---|---|---|
| `NODE_ENV` | Task environment | `production` |
| `PORT` | Task environment | Match the container/ALB target-port contract |
| `DATABASE_URL` | Secrets Manager | Required; TLS-enabled PostgreSQL URL |
| `JWT_ACCESS_SECRET` | Secrets Manager | Required; random value of at least 32 characters |
| `JWT_ACCESS_TTL_SECONDS` | Task environment | Optional; defaults to `900` |
| `JWT_REFRESH_TTL_DAYS` | Task environment | Optional; defaults to `7` |
| `REFRESH_COOKIE_NAME` | Task environment | Optional; defaults to `yuktara_refresh` |
| `COOKIE_SECURE` | Task environment | Must be `true` |
| `CORS_ORIGINS` | Task environment | Exact HTTPS origins only if the deployment is cross-origin; not needed for same-origin |
| `TRUST_PROXY_HOPS` | Task environment | Exact trusted proxy-hop count |
| `SWAGGER_ENABLED` | Task environment | `false` unless explicitly approved |
| `SWAGGER_PATH` | Task environment | Optional; defaults to `api/docs` |

### Frontend build-time variables

| Variable | Requirement |
|---|---|
| `VITE_API_BASE_URL` | Leave unset or set to `/api` for the planned same-origin topology |
| `VITE_API_PROXY_TARGET` | Do not use in production builds |

The one-time administrator bootstrap variables (`ADMIN_EMAIL`,
`ADMIN_PASSWORD`, and `ADMIN_DISPLAY_NAME`) are not task runtime variables.
They belong only to an explicit operator invocation.

## GitHub Actions with OIDC

The planned workflow should use GitHub Actions OIDC to request short-lived AWS
credentials. It must not use a long-lived AWS access key stored as a GitHub
secret.

### Release workflow outline

The future workflow should perform these controlled phases:

1. Run only for an approved release branch, tag, or protected environment.
2. Re-run or require the repository's existing build, lint, and test jobs for
   the exact commit.
3. Build the backend container using the pinned Node version.
4. Produce and retain the frontend `dist` output.
5. Authenticate to AWS through OIDC.
6. Publish the immutable backend image to ECR.
7. Run migration status and migration deployment as a dedicated job using a
   database migration identity.
8. Deploy the ECS task definition and update the ECS service.
9. Wait for the service to become stable and pass the readiness check.
10. Publish or update the frontend assets and invalidate the affected
    CloudFront paths.
11. Run staging smoke tests against the public hostname.
12. Record the commit, image digest, migration result, and verification
    outcome in the deployment log.

Use environment protection rules and required reviewers for the staging
deployment environment. The migration job and application deployment should
have separate AWS permissions.

## Database migration release process

Application startup never applies migrations. Migration deployment is a
separate release action.

```mermaid
sequenceDiagram
    participant Operator as Release workflow
    participant Backup as RDS backup
    participant Migrate as Prisma migrate
    participant DB as PostgreSQL
    participant App as ECS backend

    Operator->>Backup: Verify backup/restore readiness
    Operator->>Migrate: prisma migrate status
    Migrate->>DB: Read migration history
    Operator->>Migrate: prisma migrate deploy
    Migrate->>DB: Apply committed migrations
    Operator->>App: Deploy new immutable artifact
    App->>DB: Connect and serve requests
    Operator->>App: Readiness and smoke verification
```

Required sequence:

1. Confirm the target database and migration identity without printing secret
   values.
2. Confirm a current RDS backup and the viability of a restore into a separate
   test database.
3. Review `npx prisma migrate status`.
4. Review pending migrations for data-dependent behavior.
5. Run `npx prisma migrate deploy`.
6. Run `npx prisma generate` when the Prisma client/schema changed.
7. Build the application artifact from the same commit.
8. Deploy the application.
9. Verify readiness, login, and a small set of critical read-only workflows.

Never use `prisma migrate reset`, truncate tables, or delete data as a normal
deployment or rollback process.

## Health and readiness checks

### Existing liveness endpoint

`GET /api/health` is public and returns a process-level status response. It is
implemented in `backend/src/health/health.controller.ts`.

It is suitable for liveness but does not query PostgreSQL. The API startup
does attempt a Prisma connection during module initialization, which prevents
the process from becoming healthy when the database is initially unreachable.

### Required readiness endpoint

Before production use, add a separate endpoint such as:

```text
GET /api/health/ready
```

The readiness check should verify that Prisma can execute a lightweight query
and return a non-2xx response when the API cannot serve database-dependent
requests.

Planned ALB/ECS usage:

- ALB/ECS target health should use the readiness endpoint when available.
- Container liveness should use `/api/health`.
- Deployment verification should require both process health and public
  readiness through the approved edge.

## Backup and restore

### Planned RDS controls

- enable automated backups;
- define a retention period appropriate for staging and later production;
- enable deletion protection where required;
- enable point-in-time recovery;
- copy or export backups to a separately protected account/region according
  to organizational policy;
- monitor free storage and backup age;
- restrict RDS and backup administration permissions.

### Restore verification

A backup is not considered verified until it has been restored into an
isolated non-production database and representative checks have passed:

- migration history is readable;
- expected tables and row counts are present;
- audit immutability behavior is intact;
- a non-production administrator account can authenticate;
- representative read-only workflows succeed;
- no production credentials are used during the test.

Because audit records are append-only and protected by a database trigger,
restores and cutovers must be planned explicitly so compliance history is not
silently changed.

## Rollback procedure

### Application rollback

Application rollback should normally redeploy the previous immutable ECS task
definition and image digest:

1. stop the failed release;
2. identify the last known-good commit, image digest, and task definition;
3. confirm that the previous application version is compatible with the
   current database schema;
4. update the ECS service to the previous task definition;
5. wait for service stability and readiness;
6. run the public smoke-test checklist;
7. document the rollback and retain diagnostic evidence.

### Database rollback

Do not assume that redeploying the previous application also reverses a
database migration. Schema changes normally require:

- a reviewed forward-fix migration;
- or a separately approved restore into an empty database followed by a
  controlled cutover.

The release owner must decide before deployment whether the pending migration
set is backward-compatible with the previous application version.

## Deployment verification checklist

### Before deployment

- [ ] CI passed for the exact commit being released.
- [ ] The commit and build provenance are recorded.
- [ ] Node.js `22.22.3` was used for the backend and frontend builds.
- [ ] The backend image was built from the release commit and tagged with an
      immutable digest.
- [ ] No secret or `.env` file is present in the image or frontend artifact.
- [ ] Pending migrations and data-dependent checks were reviewed.
- [ ] A current database backup and tested restore path are available.
- [ ] `NODE_ENV=production` and `COOKIE_SECURE=true` are configured.
- [ ] The JWT secret and database credentials come from Secrets Manager.
- [ ] The database URL uses TLS and the restricted application role.
- [ ] `TRUST_PROXY_HOPS` matches the actual edge topology.
- [ ] Swagger is disabled unless explicitly approved.
- [ ] The frontend uses `/api` or the exact approved same-origin base URL.

### During deployment

- [ ] Migration status was reviewed.
- [ ] Migrations were applied by the dedicated migration identity.
- [ ] The ECS service updated to the expected task definition.
- [ ] The ALB target is healthy.
- [ ] The ECS task reaches the expected steady state.
- [ ] No repeated crashes, database connection failures, or throttling
      anomalies appear in logs.

### After deployment

- [ ] `/api/health` returns the expected status through the public edge.
- [ ] The readiness check succeeds.
- [ ] The SPA loads and direct navigation to an application route works.
- [ ] `/api/*` is routed to the NestJS API and not the static origin.
- [ ] Login succeeds with a non-production account.
- [ ] Refresh and logout work with the secure HTTP-only cookie.
- [ ] A protected API call returns `401` without a token and `403` without
      the required permission.
- [ ] A representative role dashboard loads.
- [ ] Audit writes are visible in the expected environment.
- [ ] CloudFront serves the new frontend version.
- [ ] Database and application alarms are healthy.

## Known implementation prerequisites

Before this plan can be executed, the repository still needs:

- infrastructure-as-code or reviewed platform configuration;
- an ECS task definition and service configuration;
- RDS provisioning, secret creation, and least-privilege IAM policies;
- a GitHub Actions OIDC deployment workflow;
- an image publication and rollback process;
- a database-aware readiness endpoint;
- automated logging, metrics, alarms, and backup monitoring;
- a disposable PostgreSQL CI job that applies migrations and runs the
  database integration suites.

See [DATABASE.md](DATABASE.md), [SECURITY.md](SECURITY.md), and
[ARCHITECTURE.md](../ARCHITECTURE.md) for supporting technical detail. The
implemented local container foundation is documented in
[DOCKER.md](DOCKER.md).
