-- Bulk import duplicate protection (BRD 5.1/5.2): one certification name
-- per employee, enforced at the database level so concurrent imports
-- cannot create duplicates.

CREATE UNIQUE INDEX "Certification_employeeId_name_key"
  ON "Certification"("employeeId", "name");
