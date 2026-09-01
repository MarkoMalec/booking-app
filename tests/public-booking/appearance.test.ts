import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_BOOKING_APPEARANCE,
  bookingAppearanceSchema,
  bookingThemeVariables,
  contrastRatio,
  hexToHslChannels,
  readableForeground,
  readableMuted,
} from "../../src/lib/public-booking/appearance.js";

void test("booking appearance accepts safe bounded customization", () => {
  const result = bookingAppearanceSchema.safeParse({
    primaryColor: "#B76E79",
    backgroundColor: "#FFF8F8",
    surfaceColor: "#FFFFFF",
    borderColor: "#E6D9DB",
    summaryColor: "#FCEDEF",
    textColor: "#2B1D20",
    cornerRadius: 18,
    fontFamily: "POPPINS",
    density: "COMFORTABLE",
    showLocationContact: true,
    showWorkerImages: true,
    cardShadow: true,
  });
  assert.equal(result.success, true);
});

void test("booking appearance rejects unreadable text combinations", () => {
  const result = bookingAppearanceSchema.safeParse({
    primaryColor: "#E5B585",
    backgroundColor: "#FFFFFF",
    surfaceColor: "#FFFFFF",
    borderColor: "#E4E4E7",
    summaryColor: "#FFFFFF",
    textColor: "#FAFAFA",
    cornerRadius: 16,
    fontFamily: "SYSTEM",
    density: "COMPACT",
    showLocationContact: true,
    showWorkerImages: false,
    cardShadow: false,
  });
  assert.equal(result.success, false);
});

void test("booking color helpers produce usable theme tokens", () => {
  assert.equal(hexToHslChannels("#FFFFFF"), "0 0% 100%");
  assert.equal(readableForeground("#111111"), "#FFFFFF");
  assert.equal(readableForeground("#F8FAFC"), "#18181B");
  assert.ok(contrastRatio("#18181B", "#FFFFFF") > 10);
});

void test("theme variables carry the business primary onto every public page", () => {
  const variables = bookingThemeVariables({
    ...DEFAULT_BOOKING_APPEARANCE,
    primaryColor: "#B76E79",
    cornerRadius: 18,
  });
  assert.equal(variables["--primary"], hexToHslChannels("#B76E79"));
  assert.equal(variables["--ring"], hexToHslChannels("#B76E79"));
  assert.equal(variables["--radius"], "18px");
});

void test("muted text stays readable on a dark brand surface", () => {
  for (const surface of ["#FFFFFF", "#183126", "#0B0B0C", "#F3ECDD"]) {
    const muted = readableMuted(readableForeground(surface), surface);
    assert.ok(
      contrastRatio(muted, surface) >= 4.5,
      `${muted} is unreadable on ${surface}`,
    );
  }
});
