-- Persist Resource Manager candidate shortlists.
-- The compound unique index prevents duplicate shortlist entries for the
-- same resource request and employee.

CREATE TABLE "ResourceRequestShortlist" (
    "id" TEXT NOT NULL,
    "resourceRequestId" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "shortlistedById" TEXT NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ResourceRequestShortlist_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ResourceRequestShortlist_resourceRequestId_employeeId_key"
ON "ResourceRequestShortlist"("resourceRequestId", "employeeId");

CREATE INDEX "ResourceRequestShortlist_resourceRequestId_createdAt_idx"
ON "ResourceRequestShortlist"("resourceRequestId", "createdAt");

CREATE INDEX "ResourceRequestShortlist_shortlistedById_idx"
ON "ResourceRequestShortlist"("shortlistedById");

ALTER TABLE "ResourceRequestShortlist"
ADD CONSTRAINT "ResourceRequestShortlist_resourceRequestId_fkey"
FOREIGN KEY ("resourceRequestId") REFERENCES "ResourceRequest"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ResourceRequestShortlist"
ADD CONSTRAINT "ResourceRequestShortlist_employeeId_fkey"
FOREIGN KEY ("employeeId") REFERENCES "Employee"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ResourceRequestShortlist"
ADD CONSTRAINT "ResourceRequestShortlist_shortlistedById_fkey"
FOREIGN KEY ("shortlistedById") REFERENCES "User"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;
