-- Brand identity (colours, typography, logo) shared by the dashboard and e-mail templates,
-- plus the owner-editable e-mail template design and per-template options.
ALTER TABLE "BusinessSettings"
ADD COLUMN "brandFontFamily" TEXT NOT NULL DEFAULT 'POPPINS',
ADD COLUMN "brandLogoUrl" TEXT,
ADD COLUMN "brandColors" JSONB,
ADD COLUMN "emailDesign" JSONB,
ADD COLUMN "emailTemplates" JSONB;

ALTER TABLE "BusinessSettings"
ADD CONSTRAINT "BusinessSettings_brandFontFamily_check"
CHECK ("brandFontFamily" IN ('POPPINS', 'SYSTEM', 'SERIF')),
ADD CONSTRAINT "BusinessSettings_brandColors_check"
CHECK ("brandColors" IS NULL OR jsonb_typeof("brandColors") = 'array'),
ADD CONSTRAINT "BusinessSettings_emailDesign_check"
CHECK ("emailDesign" IS NULL OR jsonb_typeof("emailDesign") = 'object'),
ADD CONSTRAINT "BusinessSettings_emailTemplates_check"
CHECK ("emailTemplates" IS NULL OR jsonb_typeof("emailTemplates") = 'object');
