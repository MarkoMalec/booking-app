import assert from "node:assert/strict";
import test from "node:test";
import {
  confirmationTokenSchema,
  idempotencyKeySchema,
  publicAppointmentRequestSchema,
  publicAvailabilityQuerySchema,
  publicBusinessSlugSchema,
} from "../../src/lib/public-booking/contracts.js";
import { hashConfirmationToken } from "../../src/lib/public-booking/token.js";

void test("public booking schemas reject unsafe tenant and request input", () => {
  assert.equal(publicBusinessSlugSchema.safeParse("emm-beauty").success, true);
  assert.equal(
    publicBusinessSlugSchema.safeParse("../../other").success,
    false,
  );
  assert.equal(
    publicAvailabilityQuerySchema.safeParse({
      workerId: 1,
      serviceIds: "2",
      date: "2026-08-25",
      excludeAppointmentId: "hidden-control",
    }).success,
    false,
  );
  assert.equal(
    publicAppointmentRequestSchema.safeParse({
      workerId: 1,
      serviceIds: [2],
      segments: [],
      startTime: "2026-08-25T10:00:00.000Z",
      name: "Ana",
      phone: "+385991112222",
      roleId: 1,
    }).success,
    false,
  );
});

void test("availability accepts a safe explicit location without weakening strict input", () => {
  assert.equal(
    publicAvailabilityQuerySchema.safeParse({
      locationSlug: "emm-beauty-zagreb",
      workerId: 1,
      serviceIds: "2",
      date: "2026-08-25",
    }).success,
    true,
  );
  assert.equal(
    publicAvailabilityQuerySchema.safeParse({
      locationSlug: "Emm Beauty Zagreb",
      workerId: 1,
      serviceIds: "2",
      date: "2026-08-25",
    }).success,
    false,
  );
  assert.equal(
    publicAvailabilityQuerySchema.safeParse({
      locationSlug: "emm-beauty-zagreb",
      serviceIds: "2,2",
      date: "2026-08-25",
    }).success,
    false,
  );
});

void test("availability supports no worker preference without accepting unsafe worker values", () => {
  assert.equal(
    publicAvailabilityQuerySchema.safeParse({
      locationSlug: "emm-beauty-zagreb",
      serviceIds: "2",
      date: "2026-08-25",
    }).success,
    true,
  );
  assert.equal(
    publicAvailabilityQuerySchema.safeParse({
      workerId: "any",
      serviceIds: "2",
      date: "2026-08-25",
    }).success,
    false,
  );
  const appointment = publicAppointmentRequestSchema.safeParse({
    serviceIds: [2],
    startTime: "2026-08-25T10:00:00.000Z",
    segments: [
      {
        serviceId: 2,
        workerId: 4,
        startTime: "2026-08-25T10:00:00.000Z",
        endTime: "2026-08-25T10:30:00.000Z",
      },
    ],
    name: "Ana",
    phone: "+385991112222",
  });
  assert.equal(appointment.success, true);
  if (appointment.success) assert.equal(appointment.data.workerId, undefined);
  assert.equal(
    publicAppointmentRequestSchema.safeParse({
      workerId: 5,
      serviceIds: [2],
      startTime: "2026-08-25T10:00:00.000Z",
      segments: [
        {
          serviceId: 2,
          workerId: 4,
          startTime: "2026-08-25T10:00:00.000Z",
          endTime: "2026-08-25T10:30:00.000Z",
        },
      ],
      name: "Ana",
      phone: "+385991112222",
    }).success,
    false,
  );
});

void test("idempotency and opaque confirmation tokens use bounded safe values", () => {
  assert.equal(idempotencyKeySchema.safeParse("booking-1234").success, true);
  assert.equal(idempotencyKeySchema.safeParse("bad key").success, false);
  const token = "a".repeat(43);
  assert.equal(confirmationTokenSchema.safeParse(token).success, true);
  assert.equal(hashConfirmationToken(token).length, 64);
  assert.notEqual(hashConfirmationToken(token), token);
});
