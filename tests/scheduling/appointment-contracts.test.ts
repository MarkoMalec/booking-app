import assert from "node:assert/strict";
import test from "node:test";
import {
  availabilityQuerySchema,
  businessProfileSchema,
  clientSchema,
  createAdminAppointmentSchema,
  createAppointmentSchema,
  modifyAppointmentSchema,
  serviceSchema,
  workerServicesSchema,
} from "../../src/lib/scheduling/contracts.js";

const schedulingFields = {
  workerId: 2,
  serviceId: 3,
  startTime: "2026-08-25T10:15:00.000Z",
  name: "Armina",
};

void test("admin calendar creation only requires a client name beyond scheduling context", () => {
  const result = createAdminAppointmentSchema.safeParse(schedulingFields);

  assert.equal(result.success, true);
  if (result.success) {
    assert.equal(result.data.phone, "");
    assert.equal(result.data.description, "");
  }
});

void test("public booking still requires a usable phone number", () => {
  assert.equal(
    createAppointmentSchema.safeParse(schedulingFields).success,
    false,
  );
});

void test("public booking accepts a safe business slug", () => {
  const appointment = createAppointmentSchema.safeParse({
    ...schedulingFields,
    phone: "+385991112222",
    businessSlug: "studio-armina",
  });
  const availability = availabilityQuerySchema.safeParse({
    businessSlug: "studio-armina",
    workerId: 2,
    serviceId: 3,
    date: "2026-08-25",
  });

  assert.equal(appointment.success, true);
  assert.equal(availability.success, true);
  assert.equal(
    availabilityQuerySchema.safeParse({
      businessSlug: "../../other-business",
      workerId: 2,
      serviceId: 3,
      date: "2026-08-25",
    }).success,
    false,
  );
});

void test("admin calendar updates allow empty optional contact fields", () => {
  const result = modifyAppointmentSchema.safeParse({
    ...schedulingFields,
    id: "cm7w3pdo0006128v6vn1s8z5",
  });

  assert.equal(result.success, true);
});

void test("staff appointment updates accept lifecycle status changes", () => {
  const result = modifyAppointmentSchema.safeParse({
    ...schedulingFields,
    id: "cm7w3pdo0006128v6vn1s8z5",
    status: "CONFIRMED",
  });

  assert.equal(result.success, true);
});

void test("staff appointment updates can explicitly de-assign a client", () => {
  const result = modifyAppointmentSchema.safeParse({
    ...schedulingFields,
    id: "cm7w3pdo0006128v6vn1s8z5",
    clientId: null,
  });

  assert.equal(result.success, true);
  if (result.success) assert.equal(result.data.clientId, null);
});

void test("staff appointment updates accept an explicit resized end time", () => {
  const result = modifyAppointmentSchema.safeParse({
    ...schedulingFields,
    id: "cm7w3pdo0006128v6vn1s8z5",
    endTime: "2026-08-25T11:30:00.000Z",
  });

  assert.equal(result.success, true);
  if (result.success) {
    assert.equal(
      result.data.endTime?.toISOString(),
      "2026-08-25T11:30:00.000Z",
    );
  }
});

void test("admin appointment contracts accept an explicit overlap override", () => {
  const result = modifyAppointmentSchema.safeParse({
    ...schedulingFields,
    id: "cm7w3pdo0006128v6vn1s8z5",
    allowOverlap: true,
    overlapReason: "Manual scheduler overlap override",
  });

  assert.equal(result.success, true);
  if (result.success) assert.equal(result.data.allowOverlap, true);
});

void test("public appointment contracts cannot request an overlap override", () => {
  const result = createAppointmentSchema.safeParse({
    ...schedulingFields,
    phone: "+385991112222",
    allowOverlap: true,
  });

  assert.equal(result.success, false);
});

void test("admin calendar creation requires the client name", () => {
  const result = createAdminAppointmentSchema.safeParse({
    ...schedulingFields,
    name: " ",
  });

  assert.equal(result.success, false);
});

void test("client records require a name and at least one stable identifier", () => {
  assert.equal(
    clientSchema.safeParse({
      name: "Ana Horvat",
      phone: "+385 91 234 5678",
      email: "",
      notes: "",
    }).success,
    true,
  );
  assert.equal(
    clientSchema.safeParse({ name: "Ana Horvat", phone: "", email: "" })
      .success,
    false,
  );
});

void test("service catalog validates duration and pricing", () => {
  assert.equal(
    serviceSchema.safeParse({
      name: "Gel manikura",
      description: "",
      duration: 60,
      price: 35,
      categoryId: null,
    }).success,
    true,
  );
  assert.equal(
    serviceSchema.safeParse({
      name: "Gel manikura",
      duration: 0,
      price: -1,
    }).success,
    false,
  );
});

void test("worker service assignment accepts safe individual duration, price and interval", () => {
  assert.equal(
    workerServicesSchema.safeParse({
      services: [
        {
          serviceId: 3,
          enabled: true,
          customDuration: 45,
          customPrice: 42.5,
          slotIntervalMinutes: 20,
        },
        { serviceId: 4, enabled: false, customDuration: null },
      ],
    }).success,
    true,
  );
  assert.equal(
    workerServicesSchema.safeParse({
      services: [{ serviceId: 3, enabled: true, customDuration: 2 }],
    }).success,
    false,
  );
  assert.equal(
    workerServicesSchema.safeParse({
      services: [
        {
          serviceId: 3,
          enabled: true,
          customDuration: 45,
          customPrice: -1,
        },
      ],
    }).success,
    false,
  );
  assert.equal(
    workerServicesSchema.safeParse({
      services: [
        {
          serviceId: 3,
          enabled: true,
          customDuration: null,
          slotIntervalMinutes: 121,
        },
      ],
    }).success,
    false,
  );
});

void test("business profile supports multiple salon business types", () => {
  assert.equal(
    businessProfileSchema.safeParse({
      businessName: "Studio Primjer",
      businessType: "BARBER_SHOP",
      contactEmail: "",
      contactPhone: "",
      address: "",
      currency: "EUR",
    }).success,
    true,
  );
});
