-- Replace the nullable "hiddenFromCustomerAt" timestamp with a plain
-- boolean "removed" flag, carrying over the existing hidden rows' state
-- instead of dropping the column outright (which would silently un-hide
-- them).
ALTER TABLE "Errand" ADD COLUMN "removed" BOOLEAN NOT NULL DEFAULT false;

UPDATE "Errand" SET "removed" = true WHERE "hiddenFromCustomerAt" IS NOT NULL;

ALTER TABLE "Errand" DROP COLUMN "hiddenFromCustomerAt";
