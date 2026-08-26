-- Booking customers are clients, not members of the business organization.
-- Keep their User and Appointment records; only remove the accidental staff membership.
DELETE FROM "BusinessMembership" membership
USING "Role" role
WHERE membership."roleId" = role."id"
  AND role."name" NOT IN ('ADMIN', 'WORKER')
  AND NOT EXISTS (
    SELECT 1
    FROM "Worker" worker
    WHERE worker."userId" = membership."userId"
      AND worker."businessId" = membership."businessId"
  );
