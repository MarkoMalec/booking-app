import assert from "node:assert/strict";
import test from "node:test";
import {
  getPublicBookingAllowedOrigins,
  isPublicBookingOriginAllowed,
  resolvePublicEmbedParentOrigin,
} from "../../src/lib/public-booking/origins.js";

void test("public booking CORS accepts only explicitly configured origins", () => {
  const previous = process.env.PUBLIC_BOOKING_ALLOWED_ORIGINS;
  process.env.PUBLIC_BOOKING_ALLOWED_ORIGINS =
    "https://www.emmbeauty.example,http://localhost:3000";
  try {
    assert.deepEqual(getPublicBookingAllowedOrigins(), [
      "https://www.emmbeauty.example",
      "http://localhost:3000",
    ]);
    assert.equal(
      isPublicBookingOriginAllowed("https://www.emmbeauty.example"),
      true,
    );
    assert.equal(
      isPublicBookingOriginAllowed("https://attacker.example"),
      false,
    );
    assert.equal(
      isPublicBookingOriginAllowed(
        "http://localhost:3001",
        "http://localhost:3001",
      ),
      true,
    );
    assert.equal(
      isPublicBookingOriginAllowed(
        "https://attacker.example",
        "https://booking.example",
      ),
      false,
    );
    assert.equal(isPublicBookingOriginAllowed(null), true);
  } finally {
    if (previous === undefined) {
      delete process.env.PUBLIC_BOOKING_ALLOWED_ORIGINS;
    } else {
      process.env.PUBLIC_BOOKING_ALLOWED_ORIGINS = previous;
    }
  }
});

void test("embed parent origin is accepted from any site that frames the widget", () => {
  assert.equal(
    resolvePublicEmbedParentOrigin("https://any-customer.example"),
    "https://any-customer.example",
  );
  assert.equal(
    resolvePublicEmbedParentOrigin("https://client.example/booking"),
    undefined,
  );
  assert.equal(resolvePublicEmbedParentOrigin(undefined), undefined);
});
