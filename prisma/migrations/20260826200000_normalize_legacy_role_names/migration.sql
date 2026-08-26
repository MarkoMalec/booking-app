-- Normalize the legacy global Role catalog to the internal compatibility keys
-- expected by the application. User-facing labels remain localized in the UI.
--
-- Some existing databases use DJELATNIK/KLIJENT, while the current application
-- expects WORKER/CUSTOMER. If both variants exist, repoint every foreign key to
-- the canonical row before removing the duplicate. If only the Croatian row
-- exists, rename it in place so its ID and existing relationships are preserved.

-- Merge a duplicate DJELATNIK row into WORKER when both exist.
UPDATE "User" AS app_user
SET "roleId" = canonical."id"
FROM "Role" AS legacy, "Role" AS canonical
WHERE legacy."name" = 'DJELATNIK'
  AND canonical."name" = 'WORKER'
  AND app_user."roleId" = legacy."id";

UPDATE "BusinessMembership" AS membership
SET "roleId" = canonical."id"
FROM "Role" AS legacy, "Role" AS canonical
WHERE legacy."name" = 'DJELATNIK'
  AND canonical."name" = 'WORKER'
  AND membership."roleId" = legacy."id";

DELETE FROM "Role" AS legacy
WHERE legacy."name" = 'DJELATNIK'
  AND EXISTS (
    SELECT 1
    FROM "Role" AS canonical
    WHERE canonical."name" = 'WORKER'
  );

-- In the normal legacy case, retain role ID 2 and rename it in place.
UPDATE "Role"
SET "name" = 'WORKER'
WHERE "name" = 'DJELATNIK';

-- Merge a duplicate KLIJENT row into CUSTOMER when both exist.
UPDATE "User" AS app_user
SET "roleId" = canonical."id"
FROM "Role" AS legacy, "Role" AS canonical
WHERE legacy."name" = 'KLIJENT'
  AND canonical."name" = 'CUSTOMER'
  AND app_user."roleId" = legacy."id";

UPDATE "BusinessMembership" AS membership
SET "roleId" = canonical."id"
FROM "Role" AS legacy, "Role" AS canonical
WHERE legacy."name" = 'KLIJENT'
  AND canonical."name" = 'CUSTOMER'
  AND membership."roleId" = legacy."id";

DELETE FROM "Role" AS legacy
WHERE legacy."name" = 'KLIJENT'
  AND EXISTS (
    SELECT 1
    FROM "Role" AS canonical
    WHERE canonical."name" = 'CUSTOMER'
  );

-- In the normal legacy case, retain role ID 3 and rename it in place.
UPDATE "Role"
SET "name" = 'CUSTOMER'
WHERE "name" = 'KLIJENT';

-- Make fresh and partially initialized databases usable as well.
INSERT INTO "Role" ("name", "description")
VALUES
  ('ADMIN', 'Administrator compatibility role.'),
  ('WORKER', 'Worker compatibility role.'),
  ('CUSTOMER', 'Customer compatibility role.')
ON CONFLICT ("name") DO NOTHING;
