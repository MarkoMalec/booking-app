import assert from "node:assert/strict";
import test from "node:test";
import { fromZonedTime } from "date-fns-tz";
import {
  generatePublicSlots,
  generateSlots,
} from "../../src/lib/scheduling/slotGenerator.js";

/**
 * A SEQUENTIAL waiting-list offer promises one client that the slot is theirs
 * for the response window. These tests pin down what that promise costs: the
 * window disappears from public availability, stays visible to staff, and comes
 * back to the client who is claiming it.
 */

const BUSINESS_ID = "business-a";
const LOCATION_ID = "location-a";
const SERVICE_ID = 3;
const WORKER_ID = 2;
const DATE = "2026-08-25";
const TIMEZONE = "Europe/Zagreb";

const local = (time: string) => fromZonedTime(`${DATE}T${time}`, TIMEZONE);

function schedulingDatabase(input: {
  holds?: Array<{ startTime: Date; endTime: Date }>;
  onHoldQuery?: (args: { where: Record<string, unknown> }) => void;
}) {
  return {
    location: {
      findFirst: async () => ({
        id: LOCATION_ID,
        timezone: TIMEZONE,
        settings: {
          bookingHorizonDays: 14,
          minimumLeadMinutes: 0,
          slotIntervalMinutes: 60,
          onlineBookingSlotMode: "ALL",
          multiServiceBookingMode: "SINGLE_SERVICE",
          maxInterServiceWaitMinutes: 0,
        },
        openingHours: [
          { dayOfWeek: 2, opensAt: "09:00", closesAt: "13:00", isClosed: false },
        ],
      }),
    },
    workerService: {
      findMany: async (args: {
        where: { serviceId?: { in?: number[] } };
      }) => {
        if (args.where.serviceId?.in) {
          return [{ workerId: WORKER_ID, serviceId: SERVICE_ID }];
        }
        return [
          {
            serviceId: SERVICE_ID,
            customDuration: 60,
            customPrice: null,
            locationSettings: [],
            service: {
              duration: 60,
              price: 20,
              locations: [
                {
                  enabled: true,
                  durationOverride: null,
                  priceOverride: null,
                  slotIntervalMinutes: null,
                },
              ],
            },
          },
        ];
      },
    },
    workerLocationAssignment: {
      findFirst: async () => ({
        id: "assignment-a",
        startsAt: local("00:00"),
        endsAt: null,
      }),
    },
    workerTransfer: { findFirst: async () => null },
    workerShift: {
      findMany: async () => [{ startsAt: "09:00", endsAt: "13:00" }],
    },
    workerBreak: { findMany: async () => [] },
    workerScheduleException: { findMany: async () => [] },
    locationClosure: { findMany: async () => [] },
    appointment: { findMany: async () => [] },
    waitlistOffer: {
      findMany: async (args: { where: Record<string, unknown> }) => {
        input.onHoldQuery?.(args);
        return input.holds ?? [];
      },
    },
  };
}

const startsOf = (slots: Array<{ startTime: string }>) =>
  new Set(slots.map((slot) => slot.startTime));

void test("a pending sequential offer hides its window from the booking form", async () => {
  const database = schedulingDatabase({
    holds: [{ startTime: local("10:00"), endTime: local("11:00") }],
  });
  const slots = await generatePublicSlots({
    businessId: BUSINESS_ID,
    locationId: LOCATION_ID,
    serviceIds: [SERVICE_ID],
    date: DATE,
    ignoreBookingWindow: true,
    database: database as never,
  });

  const starts = startsOf(slots);
  assert.ok(starts.has(local("09:00").toISOString()), "09:00 stays bookable");
  assert.ok(
    !starts.has(local("10:00").toISOString()),
    "the held window is withheld",
  );
  assert.ok(starts.has(local("11:00").toISOString()), "11:00 stays bookable");
});

void test("holds never hide anything from staff", async () => {
  const database = schedulingDatabase({
    holds: [{ startTime: local("10:00"), endTime: local("11:00") }],
  });
  const slots = await generateSlots({
    businessId: BUSINESS_ID,
    locationId: LOCATION_ID,
    workerId: WORKER_ID,
    serviceId: SERVICE_ID,
    date: DATE,
    ignoreBookingWindow: true,
    database: database as never,
  });

  assert.ok(
    startsOf(slots).has(local("10:00").toISOString()),
    "the scheduler still offers the held window",
  );
});

void test("the client claiming an offer is not blocked by their own hold", async () => {
  const seen: Array<Record<string, unknown>> = [];
  const database = schedulingDatabase({
    holds: [],
    onHoldQuery: (args) => seen.push(args.where),
  });
  await generatePublicSlots({
    businessId: BUSINESS_ID,
    locationId: LOCATION_ID,
    serviceIds: [SERVICE_ID],
    date: DATE,
    ignoreBookingWindow: true,
    excludeWaitlistOfferId: "offer-1",
    database: database as never,
  });

  assert.ok(seen.length > 0, "holds are queried on the public path");
  for (const where of seen) {
    assert.deepEqual(where.id, { not: "offer-1" });
    assert.equal(where.status, "PENDING");
    assert.equal(where.holdsSlot, true);
  }
});

void test("staff slot generation does not even ask about holds", async () => {
  let asked = false;
  const database = schedulingDatabase({
    holds: [],
    onHoldQuery: () => {
      asked = true;
    },
  });
  await generateSlots({
    businessId: BUSINESS_ID,
    locationId: LOCATION_ID,
    workerId: WORKER_ID,
    serviceId: SERVICE_ID,
    date: DATE,
    ignoreBookingWindow: true,
    database: database as never,
  });
  assert.equal(asked, false);
});
