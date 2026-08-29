import assert from "node:assert/strict";
import test from "node:test";
import type { AuthorizationActor } from "../../src/lib/authorization/actor.js";
import {
  canManageAppointment,
  hasPermission,
} from "../../src/lib/authorization/check.js";
import { PERMISSIONS } from "../../src/lib/authorization/permissions.js";

function actor(
  overrides: Partial<AuthorizationActor> = {},
): AuthorizationActor {
  return {
    userId: "user-a",
    businessId: "business-a",
    membershipId: "membership-a",
    businessRole: "MEMBER",
    membershipStatus: "ACTIVE",
    locationMemberships: [],
    permissionOverrides: [],
    workerId: null,
    workerLocationIds: [],
    ...overrides,
  };
}

void test("owner has business-wide control and can also be a worker", () => {
  const owner = actor({
    businessRole: "OWNER",
    workerId: 4,
    workerLocationIds: ["location-a"],
  });
  assert.equal(
    hasPermission(owner, PERMISSIONS.BUSINESS_LEGAL_MANAGE, {
      businessId: "business-a",
    }),
    true,
  );
  assert.equal(
    canManageAppointment(owner, {
      businessId: "business-a",
      locationId: "location-b",
      workerId: 12,
    }),
    true,
  );
});

void test("manager manages all appointments and workers only at managed location", () => {
  const manager = actor({
    locationMemberships: [
      { locationId: "location-a", role: "MANAGER", status: "ACTIVE" },
    ],
  });
  assert.equal(
    canManageAppointment(manager, {
      businessId: "business-a",
      locationId: "location-a",
      workerId: 22,
    }),
    true,
  );
  assert.equal(
    hasPermission(manager, PERMISSIONS.WORKERS_MANAGE, {
      businessId: "business-a",
      locationId: "location-a",
    }),
    true,
  );
  assert.equal(
    hasPermission(manager, PERMISSIONS.BOOKING_INTERVALS_MANAGE, {
      businessId: "business-a",
      locationId: "location-a",
    }),
    true,
  );
  assert.equal(
    canManageAppointment(manager, {
      businessId: "business-a",
      locationId: "location-b",
      workerId: 22,
    }),
    false,
  );
  assert.equal(
    hasPermission(manager, PERMISSIONS.APPOINTMENTS_VIEW_ALL, {
      businessId: "business-a",
      locationId: "location-b",
    }),
    true,
  );
  assert.equal(
    hasPermission(manager, PERMISSIONS.APPOINTMENTS_OVERRIDE_CONFLICTS, {
      businessId: "business-a",
      locationId: "location-a",
      workerId: 22,
    }),
    true,
  );
  assert.equal(
    hasPermission(manager, PERMISSIONS.APPOINTMENTS_OVERRIDE_CONFLICTS, {
      businessId: "business-a",
      locationId: "location-b",
      workerId: 22,
    }),
    false,
  );
});

void test("worker manages only own appointments by default", () => {
  const worker = actor({ workerId: 7, workerLocationIds: ["location-a"] });
  assert.equal(
    canManageAppointment(worker, {
      businessId: "business-a",
      locationId: "location-a",
      workerId: 7,
    }),
    true,
  );
  assert.equal(
    canManageAppointment(worker, {
      businessId: "business-a",
      locationId: "location-a",
      workerId: 8,
    }),
    false,
  );
  assert.equal(
    hasPermission(worker, PERMISSIONS.CLIENTS_MANAGE, {
      businessId: "business-a",
      locationId: "location-a",
    }),
    false,
  );
  assert.equal(
    hasPermission(worker, PERMISSIONS.APPOINTMENTS_OVERRIDE_CONFLICTS, {
      businessId: "business-a",
      locationId: "location-a",
      workerId: 7,
    }),
    false,
  );
});

void test("an owner can explicitly delegate conflict override authority", () => {
  const worker = actor({
    workerId: 7,
    workerLocationIds: ["location-a"],
    permissionOverrides: [
      {
        locationId: "location-a",
        permission: PERMISSIONS.APPOINTMENTS_OVERRIDE_CONFLICTS,
        scope: "LOCATION",
        effect: "ALLOW",
      },
    ],
  });

  assert.equal(
    hasPermission(worker, PERMISSIONS.APPOINTMENTS_OVERRIDE_CONFLICTS, {
      businessId: "business-a",
      locationId: "location-a",
      workerId: 7,
    }),
    true,
  );
});

void test("scoped allow can let a worker manage other appointments", () => {
  const worker = actor({
    workerId: 7,
    workerLocationIds: ["location-a"],
    permissionOverrides: [
      {
        locationId: "location-a",
        permission: PERMISSIONS.APPOINTMENTS_MANAGE_ALL,
        scope: "LOCATION",
        effect: "ALLOW",
      },
    ],
  });
  assert.equal(
    canManageAppointment(worker, {
      businessId: "business-a",
      locationId: "location-a",
      workerId: 8,
    }),
    true,
  );
  assert.equal(
    hasPermission(worker, PERMISSIONS.LOCATION_VIEW, {
      businessId: "business-a",
      locationId: "location-a",
    }),
    true,
  );
  assert.equal(
    canManageAppointment(worker, {
      businessId: "business-a",
      locationId: "location-b",
      workerId: 8,
    }),
    false,
  );
});

void test("a delegated location permission also exposes that location context", () => {
  const delegatedWorker = actor({
    workerId: 7,
    workerLocationIds: ["location-a"],
    permissionOverrides: [
      {
        locationId: "location-b",
        permission: PERMISSIONS.APPOINTMENTS_MANAGE_ALL,
        scope: "LOCATION",
        effect: "ALLOW",
      },
    ],
  });
  assert.equal(
    hasPermission(delegatedWorker, PERMISSIONS.LOCATION_VIEW, {
      businessId: "business-a",
      locationId: "location-b",
    }),
    true,
  );
});

void test("explicit deny wins over manager defaults", () => {
  const manager = actor({
    locationMemberships: [
      { locationId: "location-a", role: "MANAGER", status: "ACTIVE" },
    ],
    permissionOverrides: [
      {
        locationId: "location-a",
        permission: PERMISSIONS.APPOINTMENTS_MANAGE_ALL,
        scope: "LOCATION",
        effect: "DENY",
      },
    ],
  });
  assert.equal(
    canManageAppointment(manager, {
      businessId: "business-a",
      locationId: "location-a",
      workerId: 8,
    }),
    false,
  );
});
