# STEP1 BRD Analysis: Yuktara Enterprise Workforce Allocation & Skill Management Platform

*Generated from: Internal_Talent_Marketplace_React_BRD1.pdf (9-page BRD)*
*Date: 23 November 2026*
*Analyst Role: Senior Business Analyst, Product Architect, and Technical Lead*

> **Document status:** This is a historical business-requirements analysis,
> not a statement of current implementation or deployment status. For the
> implemented system, use the [project README](README.md),
> [architecture document](ARCHITECTURE.md), and the guides under
> [docs/](docs/).

## 1. Product Vision and Problem Statement

**Product Vision:**
Create a centralized workforce marketplace that enables an enterprise to discover employee capabilities, staff projects faster, prevent allocation conflicts, reduce bench time, forecast workforce demand, and improve organization-wide utilization visibility. The platform replaces fragmented spreadsheets, email-based approvals, and disconnected resource-management tools with a secure, workflow-driven system.

**Problem Statement:**
- Enterprises rely on fragmented spreadsheets, email-based approvals, and disconnected resource-management tools for workforce allocation
- This leads to slow staffing turnaround (several days), overallocation risks, bench overhead, poor skill visibility, and lack of governance
- No unified system exists to manage employee skills, project allocations, approvals, and audits in a single workflow-driven platform

**BRD Business Objectives:**
1. Reduce staffing turnaround to fewer than 48 hours.
2. Prevent allocations exceeding 100% employee capacity.
3. Reduce bench overhead.
4. Improve searchable employee skill visibility.
5. Improve governance through approval, allocation, and audit history.

## 2. Target Users and Stakeholders

| Stakeholder | Primary Responsibilities |
|---|---|
| **Employee** | Maintain skills, experience, certifications, preferences, and availability |
| **Project Manager** | Create projects, raise resource requests, shortlist employees, and initiate allocations |
| **Resource Manager** | Review demand, recommend resources, resolve conflicts, and manage bench movement |
| **Learning and Development** | Review skill gaps and recommend learning or certification plans |

## 3. Every Functional Module and Its Requirements

### 5.1 Employee Skill Repository
- Employee demographic data
- Primary and secondary skills with proficiency levels and years of experience
- Domain experience, project history, certifications and expiry dates
- Current allocation, future availability, preferred location and work mode
- Career interests, resume upload
- Skill-profile completion score

### 5.2 Resource Request Portal
- Project, role, mandatory and preferred skills, minimum proficiency
- Experience range, headcount, allocation percentage, date range and location
- Work mode, shift, customer interview, priority and billing status
- Business justification and expected fulfilment date
- Statuses from Draft through Fulfilled, Rejected, Cancelled or Expired

### 5.3 Approval Workflow
- Handling resource requests by Project Manager
- Reimbursement of certification cost by Learning & Development team
- Trigger notifications for requests, approvals, allocations, completion

### 5.4 Allocation Engine
- Match employees using skills, proficiency, availability, experience, domain, location, certification and preference
- Manual allocation by RMG team or triggering auto allocation based on the skill set

### 5.5 Utilization Dashboard
- Resource-manager view of availability, conflicts, approvals and ageing
- Employee view of allocations, profile completeness, opportunities and certification alerts

### 5.6 Audit
- Capture entity, action, before/after values, actor, timestamp, IP, correlation ID and justification

## 4. Detailed Workflows and User Journeys

### Resource Request and Allocation Workflow
1. PM creates a project and raises a resource request via the Resource Request Portal specifying required skills, proficiency, headcount, dates, location, and business justification
2. Resource Manager reviews demand, recommends resources, resolves conflicts, and manages bench movement
3. System matches employees using the Allocation Engine (skills, proficiency, availability, experience, domain, location, certification, preference)
4. Allocation is confirmed with valid start and end dates (business rule: allocations must be within active employment period)
5. Notifications are triggered for requests, approvals, allocations, and completion
6. Resource Manager or PM can manually override or adjust allocations

### Employee Skill Profile Management Workflow
1. Employee updates skills, experience, certifications, preferences, and availability in their profile
2. System validates bulk uploads before database updates (business rule: bulk uploads must be validated before database updates)
3. Partial bulk processing may accept valid rows while reporting failed rows (business rule: partial bulk processing may accept valid rows while reporting failed rows)
4. L&D reviews skill gaps and recommends learning or certification plans
5. Skill-profile completion score is calculated and displayed

### Audit and Compliance Workflow
1. Every action (allocation modification, approval, certification update) captures acting user and timestamp (business rule: every approval must capture acting user and timestamp)
2. Before/after values are recorded for all changes
3. Entity, action, actor, timestamp, IP, and correlation ID are captured
4. Historical versions are preserved for all allocation modifications (business rule: allocation modifications must preserve historical versions)
5. Audit logs are immutable and configured for retention by record type

## 5. All Business Rules and Constraints

| # | Business Rule |
|---|---|
| 1 | Employees cannot be allocated outside their active employment period. |
| 2 | A confirmed allocation must have valid start and end dates. |
| 3 | Mandatory skills cannot be replaced by preferred skills. |
| 4 | Expired certifications must not satisfy mandatory certification requirements. |
| 5 | Allocation modifications must preserve historical versions. |
| 6 | Only authorized users can view personal, skill information. |
| 7 | Every approval must capture acting user and timestamp. |
| 8 | Bulk uploads must be validated before database updates. |
| 9 | Partial bulk processing may accept valid rows while reporting failed rows. |
| 10 | Resource matching must not expose restricted employee information. |

## 6. Proficiency Scale and Matching Weights

### Proficiency Scale

| Level | Description |
|---|---|
| 1 | Awareness |
| 2 | Beginner |
| 3 | Practitioner |
| 4 | Advanced |
| 5 | Expert |

### Illustrative Matching Weights (used by Allocation Engine)

| Matching Factor | Weight |
|---|---|
| Mandatory skill match | 30% |
| Proficiency match | 20% |
| Availability match | 20% |
| Relevant experience | 10% |
| Domain experience | 5% |
| Location / work-mode compatibility | 5% |
| Certification match | 5% |
| Employee preference | 5% |

**Total: 100%**

## 7. Role and Permission Requirements

### System Roles and Permissions
- **Employee**: View/own profile, update skills and preferences, view allocation opportunities, receive notifications
- **Project Manager**: Create projects, raise resource requests, shortlist employees, initiate allocations, view allocation history
- **Resource Manager**: Review demand, recommend resources, resolve conflicts, manage bench movement, view all allocations, approve/reject requests
- **Learning and Development**: Review skill gaps, recommend learning/certification plans, view certification expiry dates
- **Admin**: Full system access, user management, configuration, audit log management

### Permission Granularity
- JWT access and refresh tokens for authentication
- Permission-based authorization for API endpoints
- Socket.io gateway with role-based message routing
- Least-privilege access principle for all operations

## 8. Database Entities and Relationships

### Core Entities

| Entity | Purpose |
|---|---|
| **Employee** | Employee and organizational information |
| **Role/Permission** | System roles and fine-grained permissions |
| **Skill/EmployeeSkill** | Skill catalogue and employee proficiency mapping |
| **Certification** | Certification evidence, verification and expiry |
| **Project** | Project and customer information |
| **ResourceRequest** | Project workforce demand |
| **ResourceRequestSkill** | Mandatory and preferred skill requirements |
| **Allocation** | Confirmed employee assignments |
| **Notification** | User notifications and read status |
| **AuditLog** | Immutable change history |

### Relationship Overview
- **Employee** ↔ **Skill/EmployeeSkill**: Many-to-many (employee has multiple skills, skill applies to multiple employees with different proficiency levels)
- **Employee** ↔ **Certification**: One-to-many (employee has multiple certifications, certification has expiry date)
- **Employee** ↔ **Allocation**: One-to-many (employee has multiple allocations over time, allocation belongs to one employee)
- **Project** ↔ **ResourceRequest**: One-to-many (project has resource requests, resource request belongs to one project)
- **ResourceRequest** ↔ **ResourceRequestSkill**: One-to-many (resource request has multiple skill requirements, skill requirement belongs to one request)
- **ResourceRequest** ↔ **Allocation**: One-to-many (resource request leads to allocations, allocation satisfies one request)
- **Allocation** ↔ **AuditLog**: One-to-many (allocation changes generate audit log entries)

## 9. Functional and Non-Functional Requirements

### Functional Requirements
- Employee skill repository search and browsing
- Resource request creation and management
- Approval workflow execution with notifications
- Skill-based employee matching and allocation
- Utilization visualization and reporting
- Audit trail capture and immutable history
- Bulk upload validation and partial processing
- Certification expiry tracking and alerts

### Non-Functional Requirements

| Area | Requirement |
|---|---|
| **Performance** | Standard APIs within 2 seconds at the 95th percentile; Employee searches within 3 seconds for enterprise-scale datasets |
| **Availability** | Target at least 99.9% monthly availability |
| **Scalability** | Support horizontal application scaling |
| **Concurrency** | Prevent duplicate or conflicting simultaneous allocations |
| **Security** | TLS, SSO, token rotation and least-privilege access |
| **Auditability** | Record critical business and administrative actions |
| **Accessibility** | Target WCAG 2.1 AA compliance |
| **Data Protection** | Encrypt sensitive information in transit and at rest |
| **Observability** | Logs, metrics, tracing, alerting and correlation IDs |
| **Data Retention** | Configurable retention by record type |
| **Localization** | Locale-aware dates, time zones, numbers and currencies |

## 10. Security and LLM/API Key Guidelines

### Security Requirements
- API keys must never be hard-coded in application source code
- API keys must not be exposed in the React frontend
- API keys must not be committed to Git repositories
- API keys must not be included in screenshots or written to application logs
- Secrets must be stored using environment variables for development
- All LLM requests must be routed through the backend application
- Sensitive data must not be transmitted to an LLM unless explicitly authorized and required for the defined business use case
- LLM-generated recommendations must be treated as advisory and validated through application business rules and human review
- AI functionality must not bypass RBAC, approval workflows, allocation limits, security controls, or transactional validations
- Any exposed credential must be immediately revoked or rotated according to the applicable security process

### LLM/API Key Usage Guidelines
- Use only authorized LLM services and credentials
- Route all LLM requests through the backend (never from frontend)
- Validate LLM-generated recommendations through business rules and human review
- Never bypass RBAC or approval workflows using AI functionality
- Maintain audit of all LLM interactions
- Immediately revoke/rotate any exposed credentials

## 11. Expected Deliverables

| Deliverable | Description |
|---|---|
| **User Story & Acceptance Criteria** | UI to enter/paste User Story, Acceptance Criteria, business rules, and constraints |
| **Requirement Gap Analysis** | Analysis of missing, ambiguous, contradictory, or non-testable Acceptance Criteria |
| **Test Scenario Generation** | Positive, negative, boundary, validation, exception, and alternate-flow scenarios |
| **Test Data Generation** | Valid, invalid, boundary, null/blank, special-character, and other relevant datasets |
| **Execution Report** | Pass/fail status, errors, screenshots/traces where applicable |
| **Export Facility** | Completed source code can be exportable |

## 12. Evaluation Criteria with Exact Weightages

| # | Evaluation Criterion | Weightage |
|---|---|---|
| 1 | Requirement & Acceptance Criteria Analysis | 15% |
| 2 | Test Case Quality | 10% |
| 3 | Execution & Reporting | 10% |
| 4 | Application Design & Code Quality | 20% |
| 5 | Technology Understanding | 20% |
| 6 | Git & Documentation | 10% |
| 7 | Application Maintenance | 15% |
| **Total** | | **100%** |

## 13. Acceptance Criteria for Major Modules

### 5.1 Employee Skill Repository AC
- Employee can view and update their skill profile
- Primary and secondary skills displayed with proficiency level and years of experience
- Skill-profile completion score calculated and visible
- Certifications displayed with expiry dates, expired certifications flagged
- Resume upload functionality works correctly
- Search and filter by skills, proficiency, domain, location works

### 5.2 Resource Request Portal AC
- PM can create a resource request with all required fields
- Mandatory fields: project, role, mandatory skills, minimum proficiency, headcount, date range
- Optional fields: preferred skills, work mode, location, priority, billing status
- Request statuses transition: Draft → Fulfilled/Rejected/Cancelled/Expired
- Business justification is captured and visible
- Expected fulfilment date is validated

### 5.4 Allocation Engine AC
- Matching uses all factors: skills (30%), proficiency (20%), availability (20%), experience (10%), domain (5%), location/work-mode (5%), certification (5%), preference (5%)
- Mandatory skills must be satisfied before consideration
- Allocation cannot exceed employee capacity (100% business rule)
- Expired certifications rejected for mandatory requirements
- Historical versions preserved on allocation modification

### 5.5 Utilization Dashboard AC
- Resource manager sees availability, conflicts, approvals, ageing
- Employee sees allocations, profile completeness, opportunities, certification alerts
- Dashboard updates in real-time or near real-time
- Filters by location, work mode, time period, project work

### 5.6 Audit AC
- Every allocation modification captures actor, timestamp, IP, correlation ID
- Before/after values are recorded and distinguishable
- Audit log entries are immutable (cannot be deleted/edited)
- Retention policy configurable by record type
- Search and filter audit logs by entity, action, date range

## 14. Dependencies and Technical Constraints

### Technology Dependencies
- **Frontend**: React 18+ with TypeScript, Redux Toolkit, TanStack Query, Material UI, AG Grid, Recharts, React Hook Form with Zod/Yup, Socket.io, React Router
- **Backend**: Node.js 22 LTS, NestJS framework, REST APIs with OpenAPI docs, PostgreSQL 16+, Redis 7+, JWT tokens, BullMQ for background jobs
- **Database**: PostgreSQL as primary relational database with pgAdmin 4 for administration
- **Dev Tools**: Git 2.56.0, Node.js 22 LTS, npm, Visual Studio Code, Docker Desktop 4.99.0, Postman 12.35.4
- **Testing**: Vitest, React Testing Library, Playwright

### Infrastructure Constraints
- Docker Desktop for containerized deployment
- PostgreSQL 16+ as main relational database
- Redis 7+ for caching and distributed locks
- TLS encryption for data in transit
- SSO integration for authentication
- Token rotation policy for JWT access and refresh tokens

### Integration Constraints
- LLM services must be routed through backend (not exposed to frontend)
- All secrets via environment variables (never hard-coded)
- Git source control for all code changes
- OpenAPI documentation must be kept in sync with API changes

## 15. Risks, Ambiguities and Unresolved Decisions

### Major BRD Ambiguity: Pages 4–7 vs Page 8 Separation

**The Ambiguity:**
The BRD explicitly separates two distinct sections that could be misinterpreted as a single product workflow:

1. **Pages 4–7: Workforce Allocation and Skill Management** - Contains the core product functionality:
   - Product vision, business objectives, stakeholders
   - Functional modules (5.1-5.6): Employee Skill Repository, Resource Request Portal, Approval Workflow, Allocation Engine, Utilization Dashboard, Audit
   - Proficiency scale (1-5: Awareness to Expert)
   - Illustrative matching weights (summing to 100%)
   - Core business rules (10 rules)

2. **Page 8: User Story Analysis, Acceptance Criteria Gap Analysis, Test Scenario Generation, Test Data Generation, Execution Reporting and Source Code Export** - Contains testing and evaluation deliverables:
   - Section 13: Expected Deliverables (User Stories, Gap Analysis, Test Scenarios, Test Data, Execution Reports, Export Facility)
   - Section 14: Evaluation Criteria with weightages (100% total across 7 criteria)

**Possible Interpretations:**

**Interpretation A: Two-Separate Workstreams**
- Pages 4-7 define the **product** to be built (the workforce marketplace platform)
- Page 8 defines the **testing/evaluation framework** for assessing the delivered product
- The testing deliverables are independent of the product functionality and focus on quality assessment
- *This interpretation aligns with standard SDLC separation between product development and quality assurance*

**Interpretation B: Testing-First Product Development**
- The test-related deliverables (Section 13-14) influence the product design in Pages 4-7
- Acceptance criteria and test scenarios are defined upfront to shape the implementation
- The matching weights and business rules are designed to make them testable
- *This interpretation suggests a BDD/TDD-informed approach where testability is a first-class requirement*

**Interpretation C: Evaluation Framework for BRD Validation**
- The evaluation criteria (14.x) serve as a rubric for validating that the BRD itself is complete and consistent
- The deliverables (13.x) are acceptance criteria for BRD sign-off, not necessarily product development deliverables
- Pages 4-7 must satisfy the evaluation weightages for the BRD to be considered valid
- *This interpretation frames the BRD as being evaluated against the criteria before product development begins*

**Recommended Resolution:**
Document this as a deliberate BRD structure where:
- Pages 4-7 = Product Requirements Specification (what to build)
- Page 8 = Quality Assurance Sign-off Framework (how to validate it)
- The evaluation criteria (15% Requirement Analysis, 10% Test Case Quality, 10% Execution & Reporting, 20% Application Design & Code Quality, 20% Technology Understanding, 10% Git & Documentation, 15% Application Maintenance) serve as the BRD review rubric
- During implementation, the test-related deliverables (Section 13) should inform user story and acceptance criteria design in agile sprints, but should not merge into the product workflow documentation

### Minor Ambiguities
1. **Matching weights provenance**: The "Illustrative Matching Weights" are labeled as illustrative - their applicability to production matching algorithms should be validated.
2. **Technology Understanding dual 10%**: The technology understanding criterion appears to have two 10% sub-items; clarification on whether these are sequential or parallel evaluation dimensions is needed.
3. **Bulk upload partial processing**: The business rule states "Partial bulk processing may accept valid rows while reporting failed rows" - the exact validation logic (row-by-row vs batch-by-batch) is not specified.
4. **Concurrency prevention mechanism**: "Prevent duplicate or conflicting simultaneous allocations" - the specific locking mechanism (optimistic vs pessimistic, database-level vs application-level) is not specified.

### Unresolved Decisions
- Matching weights (illustrative vs production) validation
- Technology Understanding evaluation sub-item clarification
- Bulk upload partial processing logic detailed design
- Concurrency prevention mechanism selection (optimistic vs pessimistic locking)
---
*End of STEP1 BRD Analysis*

## Phase 25 implementation note (6 December 2026)

This historical BRD analysis is not an implementation-status report. The
current implementation now stores employee domain experience and employee
preferences, captures required/preferred domains on resource requests, and
activates the existing 5-point domain-experience and 5-point employee-
preference matching factors. These remain explainable bonuses and do not
replace mandatory-skill, certification-validity, experience, or capacity
eligibility rules. Resume upload, reimbursement, Redis/BullMQ, Socket.io,
auto-allocation, SSO, and managed AWS deployment remain outside Phase 25.

## Phase 26 implementation note (6 December 2026)

The certification-cost reimbursement requirement is now implemented. Employees
can create, update, submit, cancel, list, and inspect their own reimbursement
requests. Learning & Development users can list submitted requests, approve
or reject them with remarks, and mark approved requests as paid. The workflow
is persisted in PostgreSQL through an additive Prisma migration, protected by
backend permissions and ownership checks, audited transactionally, and linked
to employee notifications.

The implemented status lifecycle is `DRAFT`, `SUBMITTED`, `APPROVED`,
`REJECTED`, `PAID`, and `CANCELLED`. Resume upload, receipt attachments,
external payment-provider integration, Redis/BullMQ, Socket.io, auto-allocation,
SSO, and managed AWS deployment remain outside Phase 26.

## Phase 27 implementation note (6 December 2026)

The resume-upload requirement is now implemented through private employee
document metadata, an injectable storage abstraction, and a local filesystem
adapter. Employees can upload, list, download, replace, and delete their own
PDF/DOCX resumes. Authorized Project Managers can read employee resumes,
while Resource Managers and Administrators can manage them. L&D document
access is denied.

The implementation enforces a 5 MB limit, validates actual PDF/DOCX file
signatures, protects storage keys against traversal and collisions, never
stores binary content in PostgreSQL, never exposes public file URLs, and
audits upload/download/replacement/deletion operations. The additive Prisma
migration has not been executed in this phase. Redis/BullMQ, Socket.io,
auto-allocation, SSO, S3, and managed AWS deployment remain outside Phase 27.

## Related documentation

- [Project README](README.md)
- [Architecture](ARCHITECTURE.md)
- [Database and migration guide](docs/DATABASE.md)
- [Security guide](docs/SECURITY.md)
- [Planned deployment architecture](docs/DEPLOYMENT.md)

## Phase 28 � Resource-request lifecycle completion

Phase 28 completes the BRD customer-interview and expiry lifecycle. Resource
requests now persist interview requirement, status, scheduled date and
outcome with validated transitions. Submitted and approved requests can be
expired automatically after the configured fulfilment grace period or by an
authorized manual sweep; expiry preserves audit/history and prevents new
allocations.

## Phase 29 — L&D skill-gap analysis and learning recommendations

Phase 29 implements the BRD learning-and-development requirement. The
application compares employee skills and proficiency with skill demand from
active resource requests, identifies missing and under-proficient skills, and
returns a deterministic `LOW`, `MEDIUM`, or `HIGH` severity with a plain-text
explanation. Career interests and domain experience provide additional
context and can improve the suggested priority, but analysis does not modify
employee proficiency.

Learning & Development managers can assign a learning recommendation with a
target proficiency, activity, provider, optional HTTPS resource URL,
estimated hours, priority, target date, severity, explanation, and optional
source request. Employees can accept, update progress, complete, or dismiss
their own recommendation. The workflow is persisted through an additive
Prisma migration, protected by backend permissions and ownership checks,
audited transactionally, and linked to notifications. A partial unique index
prevents duplicate active recommendations for the same employee and skill.

The implemented status lifecycle is `RECOMMENDED`, `ACCEPTED`,
`IN_PROGRESS`, `COMPLETED`, and `DISMISSED`. Automated learning-provider
enrolment, certification issuance, Redis/BullMQ, Socket.io, auto-allocation,
SSO, and managed AWS deployment remain outside Phase 29.
## Phase 30 - Intelligent auto-allocation

Phase 30 implements the BRD requirement for Resource-Manager-reviewed
automatic allocation. The feature reuses the existing 100-point matching
algorithm and does not introduce a competing scoring model. It supports
multiple headcount, ranked recommendations, score and eligibility
explanations, candidate selection/deselection, manual percentage adjustment,
explicit confirmation, and partial fulfillment.

Generation excludes employees who fail mandatory skills, certification
validity, employment-date, capacity, or existing same-request allocation
rules. Confirmation locks employee rows in deterministic order and then the
resource request, revalidates all safeguards, and creates confirmed
allocations, allocation history, audit records, and an immutable
`AutoAllocationDecision` in one transaction. Any failed candidate rolls back
the complete batch. The additive Phase 30 migration was authored but was not
executed.

Redis/BullMQ, Socket.io, SSO, learning-provider enrolment, managed AWS
deployment, and any external optimizer remain outside Phase 30.

## Phase 31 - Final BRD compliance and submission preparation

Phase 31 re-audits the implementation through Phase 30 against the original
`Internal_Talent_Marketplace_React_BRD1.pdf`. The historical analysis above is
retained for traceability; the current implementation status is recorded in
the [final BRD compliance matrix](docs/BRD_COMPLIANCE_MATRIX.md).

The audit converts the BRD into 73 equally weighted checks: 19 functional
module checks, 10 business rules, 16 technology-stack checks, 10 core data
entities, 12 non-functional requirements, and 6 expected deliverables. The
result is 45 Complete, 23 Partial, and 5 Pending checks. With Complete = 1.0,
Partial = 0.5, and Pending = 0.0, weighted overall compliance is **77.4%**.
The functional-module subset is **86.8%**.

The current implementation includes Docker/NGINX production-routing
foundation, domain-experience and preference matching data, certification
reimbursement, private resume management, resource-request interview/expiry
lifecycle, L&D skill-gap analysis and learning recommendations, and
Resource-Manager-reviewed intelligent auto-allocation.

The principal remaining gaps are production-infrastructure evidence and
non-functional verification rather than missing core workflows. Redis,
BullMQ, Socket.io, SSO, S3 storage, AWS deployment, a dedicated
user-story/acceptance-criteria UI, Playwright end-to-end coverage, formal
accessibility and performance evidence, and a real multi-connection PostgreSQL
concurrency test remain incomplete. The richer workforce and employee dashboard
APIs are implemented but are not exposed as dedicated active frontend routes.

The Phase 25-30 migrations were authored but were not executed against any
user, production, or shared database. They must be reviewed and deployed to an
approved disposable or staging database before staging verification. The local
Docker foundation exists; the planned AWS ECS Fargate, ALB, CloudFront, RDS,
Secrets Manager, and GitHub Actions OIDC environment does not yet exist.

Academic submission materials are available in [SUBMISSION_README.md](SUBMISSION_README.md)
and [SUBMISSION_CHECKLIST.md](SUBMISSION_CHECKLIST.md).
