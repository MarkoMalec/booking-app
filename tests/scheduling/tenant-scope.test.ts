import assert from "node:assert/strict";
import test from "node:test";
import { generateSlots } from "../../src/lib/scheduling/slotGenerator.js";

void test("availability scopes location settings, qualification, assignments and appointments", async () => {
  const businessId = "business-a";
  const locationId = "location-a";
  const database = {
    location: {
      findFirst: async (args: {
        where: { id: string; businessId: string; status: string };
      }) => {
        assert.equal(args.where.businessId, businessId);
        assert.equal(args.where.id, locationId);
        return {
          id: locationId,
          timezone: "Europe/Zagreb",
          settings: {
            bookingHorizonDays: 14,
            minimumLeadMinutes: 0,
            slotIntervalMinutes: 15,
          },
          openingHours: [
            {
              dayOfWeek: 2,
              opensAt: "09:00",
              closesAt: "10:00",
              isClosed: false,
            },
          ],
        };
      },
    },
    workerService: {
      findMany: async (args: {
        where: {
          worker: { businessId: string };
          service: { businessId: string };
        };
      }) => {
        assert.equal(args.where.worker.businessId, businessId);
        assert.equal(args.where.service.businessId, businessId);
        return [
          {
            serviceId: 3,
            customDuration: null,
            service: {
              duration: 60,
              price: 35,
              locations: [{ durationOverride: null, priceOverride: null }],
            },
          },
        ];
      },
    },
    workerLocationAssignment: {
      findFirst: async (args: {
        where: { businessId: string; locationId: string };
      }) => {
        assert.equal(args.where.businessId, businessId);
        assert.equal(args.where.locationId, locationId);
        return { id: "assignment-a" };
      },
    },
    workerTransfer: { findFirst: async () => null },
    workerShift: {
      findMany: async (args: {
        where: { businessId: string; locationId: string };
      }) => {
        assert.equal(args.where.businessId, businessId);
        assert.equal(args.where.locationId, locationId);
        return [{ startsAt: "09:00", endsAt: "10:00" }];
      },
    },
    workerBreak: { findMany: async () => [] },
    workerScheduleException: { findMany: async () => [] },
    locationClosure: {
      findMany: async (args: { where: { locationId: string } }) => {
        assert.equal(args.where.locationId, locationId);
        return [];
      },
    },
    appointment: {
      findMany: async (args: { where: { businessId: string } }) => {
        assert.equal(args.where.businessId, businessId);
        return [];
      },
    },
    waitlistOffer: { findMany: async () => [] },
  };

  const slots = await generateSlots({
    businessId,
    locationId,
    workerId: 2,
    serviceId: 3,
    date: "2026-08-25",
    ignoreBookingWindow: true,
    database: database as never,
  });

  assert.equal(slots.length, 1);
  assert.equal(slots[0]?.timeZone, "Europe/Zagreb");
});
