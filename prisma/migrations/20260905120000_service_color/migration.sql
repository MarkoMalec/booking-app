-- The colour a service paints its appointments on the calendar.
--
-- Until now the board coloured events from a hard-coded palette indexed by the
-- service's position in the catalog query. That made the colour a property of
-- the render rather than of the service: adding, renaming or retiring one
-- service reshuffled the colours of the others, and nobody could choose them.
-- Storing the colour on the row makes it stable and owned by the salon.
--
-- NOT NULL with a default rather than nullable: every event has to be painted
-- something, and a column that can be absent only moves that decision into
-- every read. The default matches DEFAULT_SERVICE_COLOR in src/lib/colors.ts.
ALTER TABLE "Service" ADD COLUMN "color" TEXT NOT NULL DEFAULT '#2563EB';

-- Existing catalogs keep a spread of colours instead of turning uniformly blue.
-- Ordered by id -- the order an unordered scan practically returned, so a board
-- that is already open looks roughly the way it did before this migration --
-- and partitioned per business so every tenant starts at the top of the palette.
WITH ordered AS (
    SELECT
        "id",
        (row_number() OVER (PARTITION BY "businessId" ORDER BY "id") - 1) AS position
    FROM "Service"
)
UPDATE "Service" AS s
SET "color" = (ARRAY[
        '#2563EB', '#0891B2', '#0F766E', '#15803D', '#4D7C0F', '#B45309',
        '#EA580C', '#BE123C', '#C026D3', '#7C3AED', '#4F46E5', '#475569'
    ])[(ordered.position % 12) + 1]
FROM ordered
WHERE ordered."id" = s."id";

-- The colour is read straight into `<input type="color">` and into inline
-- styles, both of which silently misbehave on anything but full `#rrggbb`.
-- Rejecting the shorthand at the column keeps that normalisation out of every
-- consumer instead of spreading it across them.
ALTER TABLE "Service"
ADD CONSTRAINT "Service_color_hex_check"
CHECK ("color" ~ '^#[0-9A-Fa-f]{6}$');
