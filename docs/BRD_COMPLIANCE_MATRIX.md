# Yuktara Final BRD Compliance Matrix

**Source requirement:** `Internal_Talent_Marketplace_React_BRD1.pdf`, version 0.2, 9 pages  
**Implementation baseline:** repository state through Phase 30, reviewed on 6 December 2026  
**Related documents:** [Project README](../README.md), [Architecture](../ARCHITECTURE.md), [historical BRD analysis](../STEP1_BRD_ANALYSIS.md)

## 1. Compliance method

The BRD was converted into **73 verifiable checks**:

- 19 functional-module checks
- 10 core-business-rule checks
- 16 technology-stack checks
- 10 core-data-entity checks
- 12 non-functional-requirement checks
- 6 expected-deliverable checks

Each check has equal weight. A **Complete** check scores 1.0, a **Partial**
check scores 0.5, and a **Pending** check scores 0.0.

| Status | Checks | Contribution |
|---|---:|---:|
| Complete | 45 | 45.0 |
| Partial | 23 | 11.5 |
| Pending | 5 | 0.0 |
| **Total** | **73** | **56.5 / 73** |

**Weighted BRD compliance: 77.4%.**  
**Functional-module compliance: 86.8%** (16.5 / 19).

The percentage is an implementation audit, not a claim that every BRD
non-functional target has been operationally proven. Infrastructure targets
remain partial or pending until a deployed environment supplies the required
evidence.

## 2. Functional modules

| ID | BRD requirement | Implemented feature/module | Relevant files or API | Status | Known limitation |
|---|---|---|---|---|---|
| F01 | Employee demographic information | Employee records, self-service profile, directory, and administration | [Employee model](../backend/prisma/schema.prisma), [employees.controller.ts](../backend/src/employees/employees.controller.ts), [EmployeeProfilePage.tsx](../frontend/src/employees/EmployeeProfilePage.tsx) | Complete | - |
| F02 | Primary/secondary skills with proficiency and years of experience | Employee skill catalogue with primary flag, proficiency 1-5, and experience years | [EmployeeSkill model](../backend/prisma/schema.prisma), [employees.controller.ts](../backend/src/employees/employees.controller.ts), [SkillsRepositoryPage.tsx](../frontend/src/skills-repository/SkillsRepositoryPage.tsx) | Complete | - |
| F03 | Domain experience, project history, and certification expiry | Domain-experience records, allocation/project evidence, and certification expiry metadata | [EmployeeDomainExperience model](../backend/prisma/schema.prisma), [employee-matching-data.controller.ts](../backend/src/employees/employee-matching-data.controller.ts), [Certification model](../backend/prisma/schema.prisma) | Partial | Domain experience can reference a project/evidence string, but there is no dedicated normalized employee-project-history entity. |
| F04 | Current allocation, future availability, preferred location and work mode | Allocation history, date-aware availability calculations, employee preferences, and default work mode | [analytics.service.ts](../backend/src/analytics/analytics.service.ts), [EmployeePreference model](../backend/prisma/schema.prisma), [employee-matching-data.controller.ts](../backend/src/employees/employee-matching-data.controller.ts) | Partial | Current allocations and preferences are complete; future availability is derived from dated allocations rather than maintained as a dedicated availability-calendar model. |
| F05 | Career interests and resume upload | Career-interest self-service plus private PDF/DOCX resume management | [EmployeeProfilePage.tsx](../frontend/src/employees/EmployeeProfilePage.tsx), [employee-document.controller.ts](../backend/src/employee-documents/employee-document.controller.ts), [employee-document.service.ts](../backend/src/employee-documents/employee-document.service.ts) | Complete | - |
| F06 | Skill-profile completion score | Deterministic backend/frontend profile completeness calculation | [profile-completeness.ts](../backend/src/employees/profile-completeness.ts), [analytics.service.ts](../backend/src/analytics/analytics.service.ts) | Complete | - |
| F07 | Project, role, mandatory/preferred skills, and minimum proficiency | Resource requests linked to projects with skill requirements and proficiency thresholds | [ResourceRequest model](../backend/prisma/schema.prisma), [create-resource-request.dto.ts](../backend/src/resource-request/create-resource-request.dto.ts), [ResourceRequestsPage.tsx](../frontend/src/resource-requests/ResourceRequestsPage.tsx) | Partial | The requested role is represented by the request title rather than a separate normalized role taxonomy. |
| F08 | Experience range, headcount, allocation percentage, date range, and location | Complete request fields with validation and matching/allocation use | [ResourceRequest model](../backend/prisma/schema.prisma), [resource-request.service.ts](../backend/src/resource-request/resource-request.service.ts) | Complete | - |
| F09 | Work mode, shift, customer interview, priority, and billing status | Work mode, shift, priority, billing status, and validated interview lifecycle | [resource-request.controller.ts](../backend/src/resource-request/resource-request.controller.ts), [resource-request.service.ts](../backend/src/resource-request/resource-request.service.ts), [ResourceRequestsPage.tsx](../frontend/src/resource-requests/ResourceRequestsPage.tsx) | Complete | - |
| F10 | Business justification and expected fulfilment date | Persisted justification, expected date, expiry policy, and validation | [create-resource-request.dto.ts](../backend/src/resource-request/create-resource-request.dto.ts), [resource-request.service.ts](../backend/src/resource-request/resource-request.service.ts) | Complete | - |
| F11 | Request statuses from Draft through Fulfilled, Rejected, Cancelled, or Expired | Validated status workflow, approval history, fulfillment tracking, and expiry | [RequestStatus](../backend/prisma/schema.prisma), [resource-request.service.ts](../backend/src/resource-request/resource-request.service.ts), [resource-request-expiry.scheduler.ts](../backend/src/resource-request/resource-request-expiry.scheduler.ts) | Complete | - |
| F12 | Project-Manager handling of resource requests | Project and request CRUD, submission, approval, editing, and shortlisting | [resource-request.controller.ts](../backend/src/resource-request/resource-request.controller.ts), [resource-request-shortlist.controller.ts](../backend/src/allocations/resource-request-shortlist.controller.ts), [ResourceRequestsPage.tsx](../frontend/src/resource-requests/ResourceRequestsPage.tsx) | Complete | - |
| F13 | L&D certification-cost reimbursement | Employee submission lifecycle and L&D approval/rejection/payment workflow | [certification-reimbursement.controller.ts](../backend/src/certification-reimbursements/certification-reimbursement.controller.ts), [CertificationReimbursementsPage.tsx](../frontend/src/certification-reimbursements/CertificationReimbursementsPage.tsx) | Complete | No invoice/receipt attachment or external payment-provider integration. |
| F14 | Notifications for requests, approvals, allocations, and completion | User-scoped notification service linked to request, approval, allocation, reimbursement, and learning events | [notifications.controller.ts](../backend/src/notifications/notifications.controller.ts), [Notification model](../backend/prisma/schema.prisma) | Complete | Notifications are database-backed; there is no real-time push channel. |
| F15 | Match employees using all eight specified factors | Explainable 100-point matching implementation with domain and preference bonuses active | [matching.service.ts](../backend/src/allocations/matching.service.ts), [matching.service.spec.ts](../backend/src/allocations/matching.service.spec.ts) | Complete | - |
| F16 | Manual allocation and Resource-Manager-reviewed automatic allocation | Manual allocation workflow plus ranked recommendation preview, confirmation, partial fulfillment, and decision history | [allocation.controller.ts](../backend/src/allocations/allocation.controller.ts), [auto-allocation.service.ts](../backend/src/allocations/auto-allocation.service.ts), [AllocationsPage.tsx](../frontend/src/allocations/AllocationsPage.tsx) | Complete | Auto-allocation is deterministic rule-based optimization, not an external optimizer. |
| F17 | Resource-Manager view of availability, conflicts, approvals, and ageing | Workforce dashboard API with availability, overlap conflicts, pending approvals, approval age, and fulfilment risk | [analytics.service.ts](../backend/src/analytics/analytics.service.ts), [analytics.controller.ts](../backend/src/analytics/analytics.controller.ts) | Partial | The API is implemented and tested, but the richer workforce dashboard page is not the active routed workspace in the current frontend. |
| F18 | Employee view of allocations, completeness, opportunities, and certification alerts | Employee dashboard API with current/future allocations, capacity, completeness, opportunities, and certification alerts | [analytics.service.ts](../backend/src/analytics/analytics.service.ts), [analytics.controller.ts](../backend/src/analytics/analytics.controller.ts) | Partial | The API is implemented, but the richer employee dashboard is not exposed as a dedicated active route in the current frontend. |
| F19 | Audit entity, action, before/after, actor, timestamp, IP, correlation ID, and justification | Immutable audit records, query API, retention-policy configuration, and audit UI | [AuditLog model](../backend/prisma/schema.prisma), [audit.service.ts](../backend/src/audit/audit.service.ts), [AuditLogsPage.tsx](../frontend/src/audit-logs/AuditLogsPage.tsx) | Complete | - |

## 3. Core business rules

| ID | BRD rule | Implementation and evidence | Status | Known limitation |
|---|---|---|---|---|
| BR01 | Employees cannot be allocated outside their active employment period | Hire-date validation in [allocation.service.ts](../backend/src/allocations/allocation.service.ts) and [matching.service.ts](../backend/src/allocations/matching.service.ts) | Complete | - |
| BR02 | A confirmed allocation must have valid start and end dates | Required dates and ordering validation in [create-allocation.dto.ts](../backend/src/allocations/create-allocation.dto.ts) and [allocation.service.ts](../backend/src/allocations/allocation.service.ts) | Complete | - |
| BR03 | Mandatory skills cannot be replaced by preferred skills | Mandatory eligibility is evaluated separately from preferred-skill bonuses in [matching.service.ts](../backend/src/allocations/matching.service.ts) | Complete | - |
| BR04 | Expired certifications must not satisfy mandatory certification requirements | Mandatory-certification validity check in [matching.service.ts](../backend/src/allocations/matching.service.ts) | Complete | - |
| BR05 | Allocation modifications must preserve historical versions | [AllocationHistory model](../backend/prisma/schema.prisma) and history writes in [allocation.service.ts](../backend/src/allocations/allocation.service.ts) | Complete | - |
| BR06 | Only authorized users can view personal and skill information | Global JWT and permission guards plus ownership checks | Complete | - |
| BR07 | Every approval must capture acting user and timestamp | [ApprovalHistory model](../backend/prisma/schema.prisma) and request approval workflow | Complete | - |
| BR08 | Bulk uploads must be validated before database updates | Preview/validation before processing in [bulk-import.service.ts](../backend/src/employees/bulk-import/bulk-import.service.ts) | Complete | - |
| BR09 | Partial bulk processing may accept valid rows while reporting failed rows | Per-row validation, successful processing, and downloadable error report | Complete | - |
| BR10 | Resource matching must not expose restricted employee information | Permission-protected matching endpoints and restricted response shaping | Complete | - |

## 4. Technology stack

The BRD names recommended technologies. A dependency that is installed but
not exercised by application code is marked **Partial**, not Complete.

| ID | BRD technology requirement | Implementation and evidence | Status | Known limitation |
|---|---|---|---|---|
| T01 | React with TypeScript | React 19 and TypeScript frontend | Complete | - |
| T02 | Redux Toolkit for global application state | Redux Toolkit is declared in [frontend/package.json](../frontend/package.json) | Partial | No Redux store or slice is currently used for application state. |
| T03 | TanStack Query for server-state management | Query hooks throughout [frontend/src/queries](../frontend/src/queries), [frontend/src/queries_allocations](../frontend/src/queries_allocations), and related folders | Complete | - |
| T04 | Material UI and AG Grid/DataGrid | Material UI is used throughout; DataGrid is declared in [frontend/package.json](../frontend/package.json) | Partial | No active DataGrid-based workforce table was found. |
| T05 | Recharts for utilization and forecasting | Utilization chart in [AnalyticsPage.tsx](../frontend/src/analytics/AnalyticsPage.tsx) | Complete | Forecasting beyond utilization trends is not implemented. |
| T06 | React Hook Form with Zod or Yup | React Hook Form and Zod are declared in [frontend/package.json](../frontend/package.json) | Partial | The current screens primarily use controlled components and backend DTO validation rather than React Hook Form schemas. |
| T07 | Socket.io Client and React Router | React Router is active; Socket.io is not present in frontend dependencies | Partial | No real-time Socket.io client/gateway is implemented. |
| T08 | Vitest, React Testing Library, and Playwright | Vitest and Testing Library suites are active; Playwright is declared in [frontend/package.json](../frontend/package.json) | Partial | No committed Playwright end-to-end suite/configuration was found. |
| T09 | Node.js with NestJS | Node 22 and NestJS 12 backend | Complete | - |
| T10 | REST APIs with OpenAPI documentation | REST controllers and runtime-generated OpenAPI/Swagger document | Complete | - |
| T11 | PostgreSQL as the transactional database | Prisma/PostgreSQL persistence and transactional services | Complete | - |
| T12 | Redis for caching, locks, and transient workflow data | No Redis dependency or service is present | Partial | Resource-request expiry uses an in-process scheduler; auto-allocation uses PostgreSQL locks. |
| T13 | JWT access and refresh tokens | Short-lived access JWT and rotating HTTP-only refresh cookie in [auth.controller.ts](../backend/src/auth/auth.controller.ts) | Complete | - |
| T14 | Permission-based authorization and Socket.io gateway | Database-backed permissions are active; Socket.io gateway is absent | Partial | No real-time gateway exists. |
| T15 | BullMQ background jobs | No BullMQ dependency or worker exists | Partial | Expiry uses a simple in-process scheduler plus an authorized manual trigger. |
| T16 | Structured audit logging and database transactions | Audit subsystem and Prisma transaction boundaries | Complete | - |

## 5. Core database entities

| ID | BRD entity | Implementation and evidence | Status |
|---|---|---|---|
| D01 | Employee | [Employee model](../backend/prisma/schema.prisma) | Complete |
| D02 | Role / Permission | [UserRole and RolePermission models](../backend/prisma/schema.prisma) | Complete |
| D03 | Skill / EmployeeSkill | [Skill and EmployeeSkill models](../backend/prisma/schema.prisma) | Complete |
| D04 | Certification | [Certification model](../backend/prisma/schema.prisma) | Complete |
| D05 | Project | [Project model](../backend/prisma/schema.prisma) | Complete |
| D06 | ResourceRequest | [ResourceRequest model](../backend/prisma/schema.prisma) | Complete |
| D07 | ResourceRequestSkill | [ResourceRequestSkill model](../backend/prisma/schema.prisma) | Complete |
| D08 | Allocation | [Allocation model](../backend/prisma/schema.prisma) | Complete |
| D09 | Notification | [Notification model](../backend/prisma/schema.prisma) | Complete |
| D10 | AuditLog | [AuditLog model](../backend/prisma/schema.prisma) | Complete |

## 6. Non-functional requirements

| ID | BRD requirement | Evidence available at Phase 30 | Status | Known limitation |
|---|---|---|---|---|
| N01 | Standard APIs within 2 seconds at p95 and employee search within 3 seconds | Paginated/search APIs exist, but no performance benchmark report is committed | Pending | Requires production-like data and load testing. |
| N02 | Enterprise-scale employee search within 3 seconds | Employee directory filtering and pagination exist in [employees.service.ts](../backend/src/employees/employees.service.ts) | Partial | No enterprise-scale timing evidence or dedicated search index. |
| N03 | At least 99.9% monthly availability | Health endpoint and CI exist, but no deployed service/SLO monitoring | Pending | Availability must be proven after deployment. |
| N04 | Horizontal application scaling | REST API is stateless, but local resume storage and the in-process expiry scheduler constrain multi-instance operation | Partial | S3-compatible storage and an external scheduler are not implemented. |
| N05 | Prevent duplicate or conflicting simultaneous allocations | PostgreSQL locking, transactions, capacity checks, and duplicate constraints in [auto-allocation.service.ts](../backend/src/allocations/auto-allocation.service.ts) | Partial | No real multi-connection PostgreSQL concurrency test was executed. |
| N06 | TLS, SSO, token rotation, and least-privilege access | HTTPS is planned, refresh rotation and RBAC are implemented, but SSO is absent | Partial | SSO and deployed TLS termination remain pending. |
| N07 | Audit critical business and administrative actions | Immutable audit model, service, API, and UI | Complete | - |
| N08 | Target WCAG 2.1 AA accessibility | No formal accessibility audit or automated accessibility test report is committed | Pending | Requires audit and remediation. |
| N09 | Encrypt sensitive information in transit and at rest | Deployment guides require HTTPS and managed encrypted services; application-level at-rest controls are not implemented | Pending | RDS/S3/Secrets Manager infrastructure is planned, not deployed. |
| N10 | Logs, metrics, tracing, alerting, and correlation IDs | Structured logging and correlation IDs exist | Partial | No centralized metrics, distributed tracing, alerting, or error-tracking stack is committed. |
| N11 | Configurable retention by record type | Retention policies are stored and queried | Partial | Automated deletion/purge is intentionally not implemented. |
| N12 | Locale-aware dates, time zones, numbers, and currencies | Browser `Intl` formatting is used in selected UI | Partial | No complete locale, time-zone, number, and currency policy exists. |

## 7. Expected deliverables

| ID | BRD deliverable | Evidence available at Phase 30 | Status | Known limitation |
|---|---|---|---|---|
| Q01 | User-story and acceptance-criteria input UI | No dedicated requirements-entry UI was found | Pending | Documentation analysis exists, but the requested input interface does not. |
| Q02 | Requirement-gap analysis | [STEP1_BRD_ANALYSIS.md](../STEP1_BRD_ANALYSIS.md) and this matrix | Complete | - |
| Q03 | Test-scenario generation | Backend/frontend automated tests cover many positive, negative, boundary, and authorization paths | Partial | No single formal scenario catalogue maps every BRD acceptance criterion to test cases. |
| Q04 | Test-data generation | Test fixtures and bulk-import validation exist | Partial | No standalone valid/invalid/boundary dataset generator or manifest is committed. |
| Q05 | Execution report with pass/fail results, errors, and screenshots/traces | Passing suite/build evidence is recorded in [README.md](../README.md) | Partial | No standalone signed execution report, screenshots, or traces exist. |
| Q06 | Completed source-code export facility | The repository is the source-code deliverable and can be exported from GitHub | Complete | No commit or push was performed by this audit. |

## 8. Phase 23-30 implementation coverage

| Phase | Requirement area | Status and evidence |
|---|---|---|
| 23 | Docker and production-routing foundation | **Complete locally:** backend/frontend Dockerfiles, NGINX SPA fallback and `/api` proxy, Compose PostgreSQL, persistent volume, and separate migration service. AWS deployment remains planned only. |
| 24 | BRD gap verification | **Complete as an audit:** verified gaps and implementation sequence are reflected in [STEP1_BRD_ANALYSIS.md](../STEP1_BRD_ANALYSIS.md). |
| 25 | Domain experience and employee preference | **Complete:** additive models, APIs, UI, and active 5-point matching factors. Migration not executed. |
| 26 | Certification reimbursement | **Complete:** employee/L&D workflow, notifications, audit history, and additive migration. Migration not executed. |
| 27 | Resume and document management | **Complete:** private PDF/DOCX storage, signature validation, RBAC/ownership controls, and additive migration. S3 is not implemented. |
| 28 | Resource-request lifecycle | **Complete:** interview workflow, repeatable expiry sweep, notifications, audit history, and additive migration. |
| 29 | L&D skill gaps and recommendations | **Complete:** deterministic analysis, recommendation lifecycle, notifications, audit history, and additive migration. |
| 30 | Intelligent auto-allocation | **Complete:** ranked recommendations, Resource-Manager confirmation, partial fulfillment, transactional safeguards, decision history, and additive migration. |

## 9. Migration and staging statement

The following Phase 25-30 migrations were authored but were **not executed
against any user, production, or shared database during their implementation
or during this audit**:

1. `20261206000000_add_employee_matching_data`
2. `20261206120000_add_certification_reimbursements`
3. `20261206130000_add_employee_documents`
4. `20261206140000_add_resource_request_interview_and_expiry`
5. `20261206150000_add_learning_recommendations`
6. `20261206160000_add_auto_allocation_decisions`

The repository contains migration SQL, but no claim is made that any given
environment has applied these migrations. Before submission or deployment,
review the migration history, back up the target database, execute
`npx prisma migrate status` and `npx prisma migrate deploy` against an
approved disposable or staging database, and then verify the application
workflows.

The local Docker foundation is available for rehearsal, but the planned AWS
ECS Fargate/ALB/CloudFront/RDS/Secrets Manager environment does not exist in
the repository. See [DEPLOYMENT.md](DEPLOYMENT.md) and [DOCKER.md](DOCKER.md).
