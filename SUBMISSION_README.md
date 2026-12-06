# Yuktara - Academic Project Submission

## Project abstract

Yuktara is an enterprise workforce allocation and skill-management platform
designed to replace fragmented spreadsheets, email approvals, and disconnected
resource-management processes with one secure and auditable workflow. The
application maintains employee skills, certifications, domain experience,
preferences, availability, learning recommendations, and private resumes;
captures project workforce demand; matches employees through a deterministic
100-point algorithm; and supports manual or Resource-Manager-reviewed
automatic allocation.

The implemented system consists of a React single-page application and a
NestJS REST API backed by PostgreSQL through Prisma. Backend JWT and
permission guards enforce access control; audit records capture critical
changes; notifications expose workflow events; and an OpenAPI document
describes the API. The repository also includes a local Docker staging
foundation and a documented, but not yet deployed, AWS staging architecture.

## Problem statement

Organizations commonly manage workforce demand through spreadsheets, email
threads, and disconnected approval systems. This makes it difficult to
answer which employees are available, which candidates are eligible for a
project, whether an allocation exceeds capacity, who approved a decision, or
how an employee's skills compare with current project demand. Manual matching
is slow, inconsistent, and prone to duplicate or overallocated assignments.

The project addresses these gaps by providing:

- a searchable employee capability repository;
- structured resource requests and approval histories;
- explainable matching using skills, proficiency, availability, experience,
  domain, location/work mode, certification, and preference;
- manual and reviewed automatic allocation with transactional safeguards;
- utilization, conflict, opportunity, and certification views;
- learning-gap analysis and recommendation tracking;
- certification reimbursement review;
- private resume management;
- user-scoped notifications and immutable audit history.

## Objectives

1. Reduce the effort required to identify and staff eligible employees.
2. Prevent allocations that exceed employee capacity or employment dates.
3. Preserve request, approval, allocation, learning, reimbursement, and
   document-management history for governance.
4. Improve skill visibility and connect current project demand with employee
   development plans.
5. Enforce least-privilege access through backend authorization.
6. Provide a maintainable architecture with automated tests, CI, OpenAPI,
   container builds, and deployment documentation.

## Proposed solution

Yuktara uses a role-aware React application that communicates with a NestJS
API over REST. PostgreSQL is the transactional source of truth. Prisma
migrations maintain the schema, while global authentication and permission
guards protect protected endpoints.

The matching service evaluates candidates using the BRD-defined weights:

| Factor | Weight |
|---|---:|
| Mandatory skills | 30 |
| Proficiency | 20 |
| Availability | 20 |
| Relevant experience | 10 |
| Domain experience | 5 |
| Location/work mode | 5 |
| Certification | 5 |
| Employee preference | 5 |
| **Total** | **100** |

Domain and preference data contribute explainable bonuses; they never replace
mandatory-skill, certification-validity, employment-date, or capacity rules.
Resource Managers can preview ranked candidates, change the selection or
allocation percentage, and explicitly confirm a batch. Confirmation uses
database transactions and deterministic locking before creating allocations.

## System architecture

```mermaid
flowchart LR
    Browser[React SPA] -->|REST /api| API[NestJS API]
    API --> Auth[JWT and permission guards]
    Auth --> Domain[Domain services]
    Domain --> Prisma[Prisma ORM]
    Prisma --> DB[(PostgreSQL)]
    Domain --> Files[Private local document storage]
    Domain --> Notify[Notification records]
    Domain --> Audit[Immutable audit records]
```

The frontend and backend are separate npm workspaces. The backend exposes
health, authentication, employee, project, resource-request, matching,
allocation, reimbursement, learning, analytics, notification, and audit APIs
under `/api`. The frontend defaults to the same-origin `/api` base URL.

The local Docker rehearsal uses separate frontend, backend, PostgreSQL, and
one-shot migration services. The planned first AWS staging deployment uses
ECS Fargate, an Application Load Balancer, CloudFront, RDS PostgreSQL, Secrets
Manager, and GitHub Actions OIDC. Those AWS resources are not yet deployed.

## Module descriptions

### Authentication and authorization

Email/password login issues a short-lived JWT access token and a rotating
HTTP-only refresh cookie. Backend guards enforce database-backed permissions.
Frontend route and navigation guards improve usability but are not the
security boundary.

### Employee skill repository

Employees maintain permitted profile data, skills, certifications, domain
experience, preferences, career interests, and resumes. Administrators and
authorized managers can maintain workforce records, import validated employee
data, and view profile-completeness information.

### Resource requests and approvals

Project Managers create requests for project roles with mandatory and
preferred skills, proficiency, headcount, allocation percentage, dates,
location, work mode, shift, interview requirements, priority, billing status,
justification, and expected fulfilment date. Requests move through validated
approval, fulfilment, rejection, cancellation, and expiry states.

### Matching and allocation

The matching service produces ranked, explainable candidates. Manual
allocation remains available. Automatic allocation supports multiple
headcount, selection/deselection, percentage adjustment, explicit confirmation,
partial fulfillment, notification, allocation history, and immutable decision
history.

### Certification reimbursement

Employees create, update, submit, cancel, and inspect their reimbursement
requests. L&D users review submitted requests, approve or reject them with
remarks, and mark approved requests as paid.

### Employee documents

Employees can upload, replace, list, download, and delete private PDF/DOCX
resumes. The API validates file signatures and size, protects ownership and
role boundaries, and never exposes public storage paths.

### Learning and development

L&D users compare employee proficiency with active request demand, receive
severity-ranked skill-gap explanations, and assign learning recommendations.
Employees accept, progress, complete, or dismiss their own recommendations.

### Analytics and audit

The analytics API provides utilization, workforce availability, conflicts,
approval ageing, employee allocations, profile completeness, opportunities,
and certification alerts. The audit API exposes immutable records with before
and after values, actor, timestamp, IP, correlation ID, and justification.

## Technology stack

| Layer | Technology |
|---|---|
| Frontend | React 19, TypeScript 6, React Router 7, Vite 8 |
| UI and state | Material UI 9, Redux Toolkit dependency, TanStack Query |
| Forms and visualization | React Hook Form/Zod dependencies, Recharts, DataGrid dependency |
| Backend | Node.js 22.22.3, NestJS 12, Express, TypeScript |
| Database | PostgreSQL, Prisma 7, `@prisma/adapter-pg`, `pg` |
| Authentication and security | JWT, bcrypt, Helmet, HTTP-only refresh cookie, throttling |
| API documentation | NestJS Swagger and OpenAPI |
| Tests | Jest, ts-jest, Nest HTTP authorization tests, Vitest, Testing Library |
| Infrastructure | Docker, Docker Compose, NGINX; AWS staging architecture planned |
| CI | GitHub Actions build, lint, test, Prisma validation, and dependency audit |

## Testing summary

The latest local Phase 30 verification established:

- backend unit suite: **46 passing suites, 255 passing tests**;
- backend RBAC suite: **62 passing tests**;
- backend OpenAPI suite: **5 passing tests**;
- backend security suite: **7 passing tests**;
- frontend suite: **24 passing files, 131 passing tests**;
- backend and frontend production builds: **passed**;
- frontend lint: **passed**;
- Prisma validation and Client generation: **passed**.

Two backend database integration suites remain opt-in and require a disposable
PostgreSQL database. No live migration, performance test, accessibility audit,
or real multi-connection concurrency test was executed during Phase 31.

## Future scope

- Deploy the planned AWS staging environment and verify release/rollback
  procedures.
- Execute and verify all Phase 25-30 migrations against an approved staging
  database.
- Add SSO and external identity-provider integration.
- Add Redis/BullMQ and an external scheduler for distributed jobs and caching.
- Add a Socket.io gateway for real-time allocation and approval events.
- Replace local resume storage with S3-compatible storage.
- Add the planned user-story/acceptance-criteria entry interface and formal
  requirement-to-test traceability.
- Add Playwright end-to-end scenarios, accessibility testing, load testing,
  centralized telemetry, automated backup/restore verification, and alerting.
- Normalize project-history and resource-request role data.
- Integrate certification receipts and an external reimbursement/payment
  provider.

## Submission links

- [Detailed BRD compliance matrix](docs/BRD_COMPLIANCE_MATRIX.md)
- [Submission checklist](SUBMISSION_CHECKLIST.md)
- [Main README](README.md)
- [Architecture](ARCHITECTURE.md)
- [Database and migration guide](docs/DATABASE.md)
- [Security guide](docs/SECURITY.md)
- [Planned deployment architecture](docs/DEPLOYMENT.md)
- [Local Docker guide](docs/DOCKER.md)
