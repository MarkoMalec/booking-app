-- Two-step sign-in: an authenticator app (encrypted key) or a code by e-mail.
ALTER TABLE "User" ADD COLUMN "twoFactorEnabledAt" TIMESTAMP(3),
ADD COLUMN "totpSecret" TEXT,
ADD COLUMN "totpLastStep" INTEGER;
