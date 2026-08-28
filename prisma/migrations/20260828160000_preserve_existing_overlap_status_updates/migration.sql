-- Existing intentional overlaps must still allow ordinary transitions between
-- blocking lifecycle statuses when their worker and time range do not change.
CREATE OR REPLACE FUNCTION prevent_blocking_appointment_overlap()
RETURNS trigger AS $$
BEGIN
    IF NEW."status" IN ('pending', 'confirmed', 'checked_in', 'in_progress') THEN
        IF TG_OP = 'UPDATE'
           AND OLD."status" IN ('pending', 'confirmed', 'checked_in', 'in_progress')
           AND OLD."workerId" IS NOT DISTINCT FROM NEW."workerId"
           AND OLD."startTime" IS NOT DISTINCT FROM NEW."startTime"
           AND OLD."endTime" IS NOT DISTINCT FROM NEW."endTime" THEN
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
           ) THEN
            RAISE EXCEPTION 'appointment overlaps a blocking appointment'
                USING ERRCODE = '23P01';
        END IF;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;
