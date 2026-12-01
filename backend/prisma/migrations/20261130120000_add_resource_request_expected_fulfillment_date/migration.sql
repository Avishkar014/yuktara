-- Persist the expected fulfilment date used by operational dashboard reporting.
-- Nullable so existing requests and data are preserved.

ALTER TABLE "ResourceRequest"
  ADD COLUMN "expectedFulfillmentDate" TIMESTAMP(3);
