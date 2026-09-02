-- "Mjesto za međutermin": a stretch inside a service where the client keeps the
-- chair but the worker is free, so a short visit can be booked in between.
--
-- The window is configured on the service as an offset plus a length, and
-- snapshotted onto every appointment. The snapshot is what makes a later catalog
-- edit unable to rewrite what an existing appointment occupies, and it lets the
-- overlap trigger below compare occupancy without joining the catalog.

ALTER TABLE "Service"
ADD COLUMN "unattendedOffsetMinutes" INTEGER,
ADD COLUMN "unattendedDurationMinutes" INTEGER;

ALTER TABLE "Service"
ADD CONSTRAINT "Service_unattended_window_check"
CHECK (
    ("unattendedOffsetMinutes" IS NULL) = ("unattendedDurationMinutes" IS NULL)
    AND (
        "unattendedOffsetMinutes" IS NULL
        OR (
            "unattendedOffsetMinutes" >= 5
            AND "unattendedDurationMinutes" >= 5
            AND "unattendedOffsetMinutes" + "unattendedDurationMinutes" <= "duration" - 5
        )
    )
);

ALTER TABLE "Appointment"
ADD COLUMN "unattendedStartsAt" TIMESTAMPTZ(3),
ADD COLUMN "unattendedEndsAt" TIMESTAMPTZ(3);

ALTER TABLE "Appointment"
ADD CONSTRAINT "Appointment_unattended_window_check"
CHECK (
    ("unattendedStartsAt" IS NULL) = ("unattendedEndsAt" IS NULL)
    AND (
        "unattendedStartsAt" IS NULL
        OR (
            "startTime" < "unattendedStartsAt"
            AND "unattendedStartsAt" < "unattendedEndsAt"
            AND "unattendedEndsAt" < "endTime"
        )
    )
);

-- The minutes an appointment actually needs its worker. Without a window that is
-- the whole visit; with one it is the work on either side of it.
CREATE OR REPLACE FUNCTION appointment_worker_occupancy(
    start_time TIMESTAMPTZ,
    end_time TIMESTAMPTZ,
    unattended_start TIMESTAMPTZ,
    unattended_end TIMESTAMPTZ
) RETURNS tstzmultirange AS $$
    SELECT CASE
        WHEN unattended_start IS NULL
          OR unattended_end IS NULL
          OR unattended_start <= start_time
          OR unattended_end >= end_time
          OR unattended_end <= unattended_start
        THEN tstzmultirange(tstzrange(start_time, end_time, '[)'))
        ELSE tstzmultirange(
            tstzrange(start_time, unattended_start, '[)'),
            tstzrange(unattended_end, end_time, '[)')
        )
    END;
$$ LANGUAGE sql IMMUTABLE;

-- Two appointments may now share a range on purpose, so the guard compares
-- worker occupancy rather than the raw start/end range. The cheap bounding-box
-- predicate stays in front of it so the (workerId, startTime, endTime) index
-- still selects the candidate rows.
CREATE OR REPLACE FUNCTION prevent_blocking_appointment_overlap()
RETURNS trigger AS $$
BEGIN
    IF NEW."status" IN ('pending', 'confirmed', 'checked_in', 'in_progress') THEN
        IF TG_OP = 'UPDATE'
           AND OLD."status" IN ('pending', 'confirmed', 'checked_in', 'in_progress')
           AND OLD."workerId" IS NOT DISTINCT FROM NEW."workerId"
           AND OLD."startTime" IS NOT DISTINCT FROM NEW."startTime"
           AND OLD."endTime" IS NOT DISTINCT FROM NEW."endTime"
           AND OLD."unattendedStartsAt" IS NOT DISTINCT FROM NEW."unattendedStartsAt"
           AND OLD."unattendedEndsAt" IS NOT DISTINCT FROM NEW."unattendedEndsAt" THEN
            RETURN NEW;
        END IF;

        PERFORM pg_advisory_xact_lock(20260825, NEW."workerId");

        IF COALESCE(current_setting('app.allow_appointment_overlap', TRUE), 'off') <> 'on'
           AND EXISTS (
              SELECT 1
              FROM "Appointment" existing
              WHERE existing."workerId" = NEW."workerId"
                AND existing."id" <> NEW."id"
                AND existing."status" IN ('pending', 'confirmed', 'checked_in', 'in_progress')
                AND existing."startTime" < NEW."endTime"
                AND existing."endTime" > NEW."startTime"
                AND appointment_worker_occupancy(
                        existing."startTime",
                        existing."endTime",
                        existing."unattendedStartsAt",
                        existing."unattendedEndsAt"
                    ) && appointment_worker_occupancy(
                        NEW."startTime",
                        NEW."endTime",
                        NEW."unattendedStartsAt",
                        NEW."unattendedEndsAt"
                    )
           ) THEN
            RAISE EXCEPTION 'appointment overlaps a blocking appointment'
                USING ERRCODE = '23P01';
        END IF;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- The trigger must also fire when only the window moves, otherwise shrinking a
-- window could strand a "međutermin" that was booked inside it.
DROP TRIGGER IF EXISTS "Appointment_prevent_overlap" ON "Appointment";

CREATE TRIGGER "Appointment_prevent_overlap"
BEFORE INSERT OR UPDATE OF
    "workerId", "startTime", "endTime", "status",
    "unattendedStartsAt", "unattendedEndsAt"
ON "Appointment"
FOR EACH ROW EXECUTE FUNCTION prevent_blocking_appointment_overlap();
