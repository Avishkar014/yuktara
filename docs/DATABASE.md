# Yuktara Database and Migration Guide

## Purpose

This document describes the implemented PostgreSQL and Prisma architecture,
the committed migration history, safe release procedures, and recovery
considerations. It does not claim that a production database or automated
deployment pipeline currently exists.

Related documents:

- [Project README](../README.md)
- [Architecture](../ARCHITECTURE.md)
- [Planned deployment architecture](DEPLOYMENT.md)
- [Security guide](SECURITY.md)

## Database technology

| Concern | Implementation |
|---|---|
| Database | PostgreSQL |
| ORM/client | Prisma 7 with `@prisma/adapter-pg` and `pg` |
| Schema | `backend/prisma/schema.prisma` |
| Prisma configuration | `backend/prisma.config.ts` |
| Migration history | `backend/prisma/migrations/` |
| Connection variable | `DATABASE_URL` |
| Migration provider lock | `backend/prisma/migrations/migration_lock.toml` |

The schema datasource uses the PostgreSQL provider. Prisma configuration
resolves `DATABASE_URL` through `env("DATABASE_URL")`, so the variable must be
present even for commands that do not connect to the database, such as
`prisma generate`.

## Schema organization

The Prisma schema contains 26 models and thirteen enums.

### Identity and authorization

| Model | Purpose |
|---|---|
| `User` | Login identity, account status, display name, optional employee link, last-login timestamp |
| `Role` | Named platform role |
| `Permission` | Stable permission key and description |
| `UserRole` | Many-to-many user-to-role assignment |
| `RolePermission` | Many-to-many role-to-permission grant |
| `RefreshSession` | Hashed refresh token, expiration, and revocation state |

### Workforce

| Model | Purpose |
|---|---|
| `Employee` | Workforce identity, employment attributes, status, availability, and career interests |
| `EmployeeSkill` | Employee-to-skill proficiency, experience, and primary-skill flag |
| `Certification` | Employee certification, issue/expiry dates, level, and status |
| `EmployeeDomainExperience` | Employee domain, years of experience, and optional evidence/project reference |
| `EmployeePreference` | Preferred locations, work modes, domains, and roles for matching bonuses |
| `EmployeeDocument` | Private employee resume metadata and storage key; binary content is not stored in PostgreSQL |
| `Skill` | Managed skill catalogue entry |

### Delivery and allocation

| Model | Purpose |
|---|---|
| `Project` | Project identity, customer, code, dates, and status |
| `ResourceRequest` | Demand, date range, work mode, required/preferred domains, priority, status, and fulfillment date |
| `ResourceRequestSkill` | Mandatory/preferred skill requirement and minimum proficiency |
| `ResourceRequestShortlist` | Persisted candidate shortlist for an approved request |
| `Allocation` | Employee-to-request allocation, capacity, dates, status, and notes |
| `AllocationHistory` | Allocation state and capacity history with authenticated actor |
| `AutoAllocationDecision` | Resource-Manager auto-allocation batch decision, selected employees, score snapshot, created allocations, and partial-fulfillment result |

### Workflow, notification, and compliance

| Model | Purpose |
|---|---|
| `ApprovalHistory` | Resource-request transition, actor, comment, and rejection reason |
| `Notification` | User-scoped request/allocation notification and read state |
| `AuditLog` | Append-only audit record with actor, before/after values, correlation, and metadata |
| `AuditRetentionPolicy` | Per-entity audit retention configuration |
| `CertificationReimbursement` | Employee certification-cost request, amount, justification, workflow status, reviewer, remarks, and review timestamps |
| `LearningRecommendation` | Employee skill gap, current/target proficiency, learning activity, provider, priority, progress, workflow status, severity, explanation, assigner, and optional source request |

### Enumerations

- `WorkMode`: `ON_SITE`, `HYBRID`, `REMOTE`
- `Shift`: `MORNING`, `AFTERNOON`, `NIGHT`
- `RequestStatus`: `DRAFT`, `SUBMITTED`, `APPROVED`, `REJECTED`, `FULFILLED`,
  `CANCELLED`, `EXPIRED`
- `AllocationStatus`: `PENDING`, `CONFIRMED`, `RELEASED`, `CANCELLED`,
  `COMPLETED`
- `CertificationLevel`: `INTERNAL`, `EXTERNAL`, `PROFESSIONAL`
- `UserStatus`: `ACTIVE`, `INACTIVE`, `LOCKED`
- `ApprovalAction`: request lifecycle actions
- `NotificationType`: request, allocation, certification-reimbursement, and
  learning-recommendation notification types
- `CertificationReimbursementStatus`: `DRAFT`, `SUBMITTED`, `APPROVED`,
  `REJECTED`, `PAID`, `CANCELLED`
- `EmployeeDocumentType`: `RESUME`
- `SkillGapSeverity`: `LOW`, `MEDIUM`, `HIGH`
- `LearningRecommendationStatus`: `RECOMMENDED`, `ACCEPTED`, `IN_PROGRESS`,
  `COMPLETED`, `DISMISSED`

## Entity relationships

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
    ResourceRequest ||--o{ AutoAllocationDecision : records
    User ||--o{ AutoAllocationDecision : decides
    User ||--o{ ApprovalHistory : acts
    User ||--o{ Notification : receives
    User ||--o{ UserRole : assigned
    Role ||--o{ UserRole : includes
    Role ||--o{ RolePermission : grants
    Permission ||--o{ RolePermission : included
    User ||--o{ RefreshSession : owns
```

Important delete/update behaviors are defined in the Prisma schema and
migrations. In particular:

- user-role and role-permission assignments cascade when their parent is
  removed;
- allocation history and notifications have restrictive or cascading foreign
  keys according to their ownership semantics;
- resource-request shortlist foreign keys restrict deletion of the acting
  user and cascade with the request/candidate relationship;
- `AuditLog` update and delete operations are rejected by a PostgreSQL
  trigger.

## Migration history

The committed migrations are ordered by directory timestamp:

| Migration | Purpose |
|---|---|
| `20200101000000_baseline_existing_schema` | Reconstructs the original schema on a new environment; intended to be marked applied on the pre-existing database |
| `20260730000000_add_skills_projects_fields` | Adds skill/project fields and a unique project code |
| `20261129000100_add_auth_rbac` | Adds users, roles, permissions, role mappings, and refresh sessions |
| `20261130033835_add_approval_workflow_notifications` | Adds approval history and notifications |
| `20261130050000_add_allocation_history` | Adds allocation history and the `COMPLETED` allocation status |
| `20261130120000_add_resource_request_expected_fulfillment_date` | Adds expected fulfillment date |
| `20261130150000_add_audit_compliance` | Adds audit compliance structures and the audit immutability trigger |
| `20261130170000_add_certification_employee_name_unique` | Adds employee/certification uniqueness |
| `20261130180000_add_bulk_import_normalized_uniqueness` | Adds case-insensitive skill and certification uniqueness with duplicate prechecks |
| `20261130190000_add_employee_career_interests` | Adds employee career interests |
| `20261130200000_add_employee_self_update_permission` | Adds the employee self-update permission |
| `20261130210000_add_allocation_notifications` | Adds allocation lifecycle notification types and fields |
| `20261201000000_add_project_manage_permission` | Adds the project management permission |
| `20261201010000_add_user_rbac_permission` | Adds the user-administration permission |
| `20261202000000_seed_complete_rbac_configuration` | Seeds canonical roles, permissions, and role-permission mappings |
| `20261203000000_add_resource_request_shortlist` | Adds persistent candidate shortlists |
| `20261206000000_add_employee_matching_data` | Adds employee domain experience, matching preferences, and resource-request domain requirements |
| `20261206120000_add_certification_reimbursements` | Adds certification reimbursement records, workflow permissions, and related notifications |
| `20261206130000_add_employee_documents` | Adds private resume metadata, constraints, indexes, and the employee document relation |
| `20261206140000_add_resource_request_interview_and_expiry` | Adds customer-interview state, expiry deadline/indexes, and system expiry history support |
| `20261206150000_add_learning_recommendations` | Adds skill-gap severity, learning recommendations, learning notifications, and learning permissions |
| `20261206160000_add_auto_allocation_decisions` | Adds immutable auto-allocation batch decision history and related indexes/constraints |

### Phase 25-30 execution status

The following migrations were authored during Phases 25-30 but were **not
executed against any user, production, or shared database** during their
implementation or the Phase 31 compliance audit:

1. `20261206000000_add_employee_matching_data`
2. `20261206120000_add_certification_reimbursements`
3. `20261206130000_add_employee_documents`
4. `20261206140000_add_resource_request_interview_and_expiry`
5. `20261206150000_add_learning_recommendations`
6. `20261206160000_add_auto_allocation_decisions`

The presence of these directories in Git proves that migration SQL is
committed; it does not prove that any particular database has applied the
migrations. Review the baseline, back up the target, run
`npx prisma migrate status`, and use `npx prisma migrate deploy` only against
an approved disposable or staging database before staging verification.

The certification reimbursement migration is additive. It creates one new
table and enum, adds a nullable notification relation, and seeds four
permission keys without rewriting existing employee, notification, or audit
records. Database checks require a positive amount, a three-letter
uppercase currency, and a justification of at least ten characters.

The employee-document migration is additive. It creates one enum and one
table, a unique employee/document-type record, a unique storage key, an
employee/upload-date index, and checks limiting file size to 5 MB and MIME
type to PDF or DOCX. It does not store file bytes and does not rewrite
existing employee or audit records.

The learning-recommendation migration is additive. It creates two enums and
one table, adds a nullable learning-recommendation relation to
`Notification`, seeds three permission keys, and grants role-specific access.
No employee skill, proficiency, resource request, or historical learning
record is rewritten.

The auto-allocation decision migration is additive. It creates one table with
foreign keys to the resource request and authenticated decision actor,
non-negative headcount/count constraints, and request/actor timestamp
indexes. It does not rewrite employees, resource requests, allocations,
allocation history, notifications, or audit records. The migration is
authored but has not been executed against any database.

The `LearningRecommendation_employeeId_skillId_active_key` partial unique
index allows only one active recommendation for an employee/skill pair.
Active states are `RECOMMENDED`, `ACCEPTED`, and `IN_PROGRESS`; terminal
`COMPLETED` and `DISMISSED` records do not block a later recommendation.
Database checks constrain proficiency to `0..5`, estimated hours to a
positive integer, priority to `1..5`, and progress to `0..100`.

The migration provider is locked to PostgreSQL in `migration_lock.toml`.

## Clean database setup

For a new, empty PostgreSQL database:

1. Create the database and restricted application/migration identities.
2. Configure `DATABASE_URL` for the intended environment.
3. Review migration status:

   ```powershell
   cd backend
   npx prisma migrate status
   ```

4. Apply committed migrations:

   ```powershell
   npx prisma migrate deploy
   npx prisma generate
   ```

5. Start the API and verify `/api/health`.
6. Bootstrap the first administrator as a separate operator operation:

   ```powershell
   npm run auth:bootstrap-admin
   ```

The bootstrap command requires `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and
`ADMIN_DISPLAY_NAME`. It changes database data and must not run during normal
application startup or deployment health checks.

## Existing database baseline considerations

The baseline migration states that the original database existed before
Prisma Migrate history was introduced. Its intended handling differs by
environment:

### New environment

The baseline is applied like the first migration in the ordered history. It
reconstructs the original schema before later migrations evolve it.

### Existing environment with Prisma history

The baseline should already be recorded as applied. Review migration status
and pending migrations before deploying.

### Existing environment without Prisma history

Do not assume that `prisma migrate deploy` can safely adopt the database.
The baseline creates tables and types without `IF NOT EXISTS`; running it
against an already-populated schema may fail or conflict with existing
objects.

The operator must:

1. inventory the existing schema and data;
2. identify the exact baseline represented by the database;
3. choose and document a Prisma-supported baseline/adoption procedure;
4. preserve the audit trigger and data;
5. test the procedure on a restored copy;
6. record the approved migration history state;
7. only then apply subsequent pending migrations.

This reconciliation is an operator task and is not automated in the
repository.

## Migration deployment procedure

Application startup never runs migrations. Migrations are a separate,
controlled release step.

```text
verify backup and restore readiness
-> prisma migrate status
-> review pending and data-dependent migrations
-> prisma migrate deploy
-> prisma generate when schema/client changed
-> build immutable application artifact
-> deploy application
-> verify readiness, login, and critical workflows
```

### Required controls

- use a dedicated migration identity with only the privileges required by the
  committed migrations;
- never print or log the database connection string;
- use TLS for managed PostgreSQL connections;
- review migration status before applying changes;
- record migration output in the controlled release log;
- make the migration step idempotently re-runnable at the release-orchestration
  level;
- keep application deployment separate from migration execution.

## Data-dependent migration risks

### Normalized skill and certification uniqueness

`20261130180000_add_bulk_import_normalized_uniqueness` checks for legacy
duplicates before adding unique indexes. The migration intentionally aborts if:

- multiple skills have the same case-insensitive name; or
- one employee has multiple certifications with the same case-insensitive
  name.

This protects existing rows but requires a reviewed data cleanup before the
migration can succeed. Do not bypass the checks by dropping the indexes unless
an approved data-remediation plan explicitly requires it.

### Unique employee and project fields

The history adds uniqueness for employee identifiers/contact fields,
certification names, and project code. Existing duplicate values can block
the corresponding migration.

### Enum evolution

Several migrations add enum values with `IF NOT EXISTS`. PostgreSQL enum
changes should still be reviewed for compatibility with the deployed
application version.

### Audit immutability

The audit trigger intentionally prevents updates and deletes. Database
cleanup, restore, and cutover procedures must not attempt to remove audit
rows through ordinary SQL.

### Certification reimbursement adoption

The reimbursement migration does not backfill existing records, so it does
not require employee certification reconciliation. Before release, verify
that the target PostgreSQL version supports the used enum and check-constraint
operations and that the migration identity can create the new enum, table,
foreign keys, indexes, constraints, permissions, and role mappings.

The workflow stores monetary values as `Decimal(12,2)` and returns them as
JSON numbers. Payment-provider records and receipt files are intentionally
outside the current model.

### Employee document adoption

The employee-document migration has no employee backfill requirement, but the
release must also provision a private durable `DOCUMENT_STORAGE_PATH` and
ensure the migration identity can create the new enum, table, constraints,
foreign key, and indexes. Database metadata and file bytes must be backed up
as one recovery unit. A missing local file makes the corresponding metadata
undownloadable until the file is restored; an orphaned file after a failed
cleanup does not make stale metadata downloadable.

### Learning recommendation adoption

The learning-recommendation migration does not backfill recommendations or
change employee proficiency. Before release, verify that the migration
identity can create the two enums, table, checks, foreign keys, indexes,
notification relation, permissions, and role mappings. Apply it with
`prisma migrate deploy` only after the application artifact that consumes
the new Prisma Client has been reviewed and the database backup/restore
controls are confirmed.

The partial unique index is a concurrency backstop for duplicate active
recommendations. Application checks should continue to return a clear
conflict before the database rejects a concurrent insert. No employee
learning history is migrated, so there is no historical-state reconciliation
requirement for the first release.

## Backup and recovery recommendations

### Backup controls

- use managed PostgreSQL automated backups;
- define retention and deletion-protection policies;
- enable point-in-time recovery;
- monitor backup age and storage consumption;
- restrict backup and restore permissions;
- copy critical backups outside the primary environment according to policy;
- test restoration rather than assuming backup success proves recoverability.

### Restore validation

Restore into an isolated empty database and verify:

1. Prisma migration status and schema contents;
2. representative row counts and relationships;
3. audit immutability behavior;
4. refresh-session and role/permission data;
5. non-production authentication;
6. representative read-only business workflows;
7. application connectivity using non-production credentials.

### Recovery strategy

- Prefer a reviewed forward-fix migration for schema defects.
- Use restore-and-cutover only when an approved recovery plan exists.
- Never use `prisma migrate reset`, truncation, or deletion of production data
  as a normal rollback mechanism.
- Document expected data-loss window and business impact before point-in-time
  recovery.

## Current limitations

- No disposable PostgreSQL service is configured in CI.
- The database integration suites are opt-in and are excluded from normal CI.
- Migration application is not exercised automatically against a clean
  database.
- There are no package-level migration/release scripts.
- Baseline adoption for the pre-existing database is not automated.
- Backup, restore, and monitoring procedures are not implemented in this
  repository.

See [DEPLOYMENT.md](DEPLOYMENT.md) for the planned managed RDS and release
workflow.

## Resource-request interview and expiry migration

The additive migration
`20261206140000_add_resource_request_interview_and_expiry` introduces the
`InterviewStatus` enum and the `interviewRequired`, `interviewStatus`,
`interviewScheduledAt`, and `interviewOutcome` columns on `ResourceRequest`.
It also makes `ApprovalHistory.actorId` nullable so system-generated expiry
can retain visible lifecycle history without fabricating a user actor.

The migration adds database checks limiting outcome length and ensuring a
scheduled interview has a date while non-scheduled states do not. Indexes on
request status and deadline columns support the expiry sweep. The migration
must be applied with `prisma migrate deploy` during a controlled release; it
has not been executed by the Phase 28 implementation.

## Learning recommendation migration

The additive migration
`20261206150000_add_learning_recommendations` introduces the
`SkillGapSeverity` and `LearningRecommendationStatus` enums and the
`LearningRecommendation` table. It links each record to an employee and
skill, the assigning user, and an optional source resource request. It also
adds the notification relation and three permission keys.

The active-recommendation partial unique index enforces one open learning
plan per employee/skill while preserving completed and dismissed history.
The migration must be applied with `prisma migrate deploy` during a
controlled release; it has not been executed by the Phase 29 implementation.
