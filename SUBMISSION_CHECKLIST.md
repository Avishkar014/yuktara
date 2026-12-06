# Yuktara Academic Submission Checklist

This checklist separates repository work that is complete from manual actions
that require a person, an approved environment, credentials, or institutional
submission materials.

## A. Repository and documentation

- [x] Compare the implementation with the original nine-page BRD.
- [x] Update the BRD analysis through Phase 30.
- [x] Create the final BRD compliance matrix.
- [x] Update the main README, submission abstract, and known limitations.
- [x] Document the Phase 23-30 modules.
- [x] Document required environment-variable names without secret values.
- [x] Document API, testing, database migration, Docker, security, and planned
  deployment instructions.
- [ ] Review every Phase 23-31 diff manually for accuracy and accidental
  inclusion of local data.
- [ ] Confirm no `.env` file, credential, database dump, uploaded resume, API
  key, access token, or private storage file is tracked or staged.
- [ ] Review the final Git commit history and add a concise, meaningful final
  submission commit if the academic workflow permits it.
- [ ] Push the reviewed branch to the required GitHub remote only after the
  checks above are complete.

## B. Database and migrations

- [x] Author additive Phase 25-30 Prisma migrations.
- [x] Validate the Prisma schema and generate Prisma Client.
- [ ] Review the complete migration history against the institution's
  existing database baseline.
- [ ] Back up the target database before applying any migration.
- [ ] Execute `npx prisma migrate status` against the approved disposable or
  staging database.
- [ ] Execute `npx prisma migrate deploy` against that approved database.
- [ ] Verify the Phase 25-30 tables, enums, indexes, constraints, permissions,
  and notification relations.
- [ ] Exercise matching, reimbursement, resume, expiry, learning, and
  auto-allocation workflows against the migrated staging database.
- [ ] Record the migration execution output in the submission evidence without
  including credentials.

## C. Local and staging verification

- [x] Backend and frontend Dockerfiles exist with multi-stage production
  builds.
- [x] NGINX provides SPA fallback and same-origin `/api` proxying.
- [x] Compose includes PostgreSQL, persistent storage, health checks, and a
  separate migration service.
- [x] Latest local backend/frontend tests, lint, builds, Prisma validation, and
  security checks are recorded.
- [ ] Re-run the documented test/build commands after the final documentation
  and source diff is frozen.
- [ ] Complete a clean Compose rehearsal from the documented commands.
- [ ] Verify browser upload, download, replacement, and deletion for PDF and
  DOCX resumes.
- [ ] Verify auto-allocation recommendation, deselection, confirmation,
  partial fulfillment, and rollback behavior in staging.
- [ ] Capture sanitized screenshots for login, dashboards, employee profile,
  resource request, matching, allocations, reimbursement, learning, and audit
  views.

## D. Planned AWS staging deployment

- [ ] Provision the approved AWS staging account and least-privilege IAM
  roles.
- [ ] Implement ECS Fargate services and task definitions.
- [ ] Implement the Application Load Balancer and HTTPS certificate.
- [ ] Implement CloudFront and same-origin `/api` routing.
- [ ] Provision RDS PostgreSQL with backups, encryption, and restricted
  network access.
- [ ] Store application secrets in Secrets Manager; do not place values in Git,
  images, logs, or screenshots.
- [ ] Configure GitHub Actions OIDC and the deployment/release workflow.
- [ ] Execute the migration release job before the application rollout.
- [ ] Configure health, readiness, smoke-test, and rollback gates.
- [ ] Perform a backup-and-restore rehearsal.
- [ ] Document deployed resource identifiers and verification evidence.

## E. Quality and academic evaluation evidence

- [ ] Add a formal BRD acceptance-criterion-to-test-case traceability matrix.
- [ ] Add or document representative positive, negative, boundary, validation,
  exception, and alternate-flow test scenarios.
- [ ] Produce a standalone execution report with commands, pass/fail counts,
  and sanitized evidence.
- [ ] Add Playwright end-to-end coverage for the highest-value workflows.
- [ ] Run an accessibility review against WCAG 2.1 AA and record remediation.
- [ ] Run API/search performance tests with representative data.
- [ ] Run a real multi-connection PostgreSQL allocation-concurrency test.
- [ ] Run dependency, secret, static-analysis, and container vulnerability
  scans required by the institution.
- [ ] Prepare the project report, architecture diagrams, demo script, and
  presentation using the verified implementation.
- [ ] Record any remaining limitations honestly; do not claim SSO, Redis,
  BullMQ, Socket.io, AWS deployment, or unexecuted migrations as complete.

## F. Final submission package

- [ ] Confirm the required repository name, visibility, branch, and remote.
- [ ] Confirm all final code and documentation are committed and pushed.
- [ ] Confirm the submitted repository builds from a clean checkout.
- [ ] Confirm the final GitHub link is accessible to evaluators.
- [ ] Submit the report, presentation, demo video/link, and test evidence
  through the required academic portal.
- [ ] Verify submission receipt, deadline timezone, and evaluator access.
