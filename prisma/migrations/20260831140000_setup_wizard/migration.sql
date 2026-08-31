-- Dashboard setup guide ("Vodič za postavljanje").
--
-- A brand-new owner finishes registration with a business and one location and
-- is then dropped into a dashboard with a dozen entries and no idea which of
-- them stand between them and their first booking. The guide walks that path;
-- this column is the only thing it needs to remember about a business:
--
--   {
--     "dismissedAt":  ISO string | null,  -- hidden from the sidebar
--     "completedAt":  ISO string | null,  -- "Završi" was pressed
--     "skippedSteps": string[],           -- deliberately passed over
--     "lastStepId":   string | null       -- resume where they left off
--   }
--
-- NULL means a business that has never touched the guide -- exactly the state
-- in which it should be visible -- so every existing row keeps working and
-- every new row starts with the guide switched on.
ALTER TABLE "BusinessSettings"
  ADD COLUMN "setupWizard" JSONB;

-- Businesses that are already trading do not need to be walked through setup.
-- Anything that has a service, a worker and at least one shift has clearly
-- passed every required step, so the guide starts out completed for them and
-- stays out of their sidebar until they switch it back on in Postavke.
UPDATE "BusinessSettings" AS s
SET "setupWizard" = jsonb_build_object(
  'dismissedAt', NULL,
  'completedAt', to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
  'skippedSteps', '[]'::jsonb,
  'lastStepId', NULL
)
WHERE EXISTS (SELECT 1 FROM "Service" v WHERE v."businessId" = s."businessId")
  AND EXISTS (SELECT 1 FROM "Worker" w WHERE w."businessId" = s."businessId")
  AND EXISTS (SELECT 1 FROM "WorkerShift" h WHERE h."businessId" = s."businessId");
