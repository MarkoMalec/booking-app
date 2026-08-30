import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_EMAIL_AUTOMATION,
  emailAutomationFromSettings,
  reminderLeadLabel,
} from "../../src/lib/email/automation.ts";
import { DEFAULT_EMAIL_TEMPLATE_SETTINGS } from "../../src/lib/email/design.ts";
import { renderBookingEmail } from "../../src/emails/render.tsx";
import { bookingEmailPreviewData } from "../../src/emails/preview-data.ts";

void test("automation defaults keep confirmation and reminder on", () => {
  const automation = emailAutomationFromSettings({ emailAutomation: null });
  assert.deepEqual(automation, DEFAULT_EMAIL_AUTOMATION);
  assert.equal(automation.sendBookingConfirmed, true);
  assert.equal(automation.sendBookingReminder, true);
  assert.equal(automation.reminderLeadMinutes, 120);
});

void test("stored automation overrides only what it sets", () => {
  const automation = emailAutomationFromSettings({
    emailAutomation: { sendBookingConfirmed: false, reminderLeadMinutes: 45 },
  });
  assert.equal(automation.sendBookingConfirmed, false);
  assert.equal(automation.reminderLeadMinutes, 45);
  assert.equal(automation.sendBookingReminder, true);
});

void test("out-of-range automation falls back instead of throwing", () => {
  assert.deepEqual(
    emailAutomationFromSettings({ emailAutomation: { reminderLeadMinutes: 5 } }),
    DEFAULT_EMAIL_AUTOMATION,
  );
  assert.deepEqual(
    emailAutomationFromSettings({ emailAutomation: "nope" }),
    DEFAULT_EMAIL_AUTOMATION,
  );
});

void test("reminder lead labels read naturally", () => {
  assert.equal(reminderLeadLabel(30), "30 min prije");
  assert.equal(reminderLeadLabel(60), "1 sat prije");
  assert.equal(reminderLeadLabel(120), "2 sata prije");
  assert.equal(reminderLeadLabel(300), "5 sati prije");
  assert.equal(reminderLeadLabel(1440), "1 dan prije");
});

void test("the change e-mail contrasts the previous window with the new one", () => {
  const data = bookingEmailPreviewData();
  const email = renderBookingEmail(
    "BOOKING_CHANGED",
    data,
    DEFAULT_EMAIL_TEMPLATE_SETTINGS,
  );
  assert.ok(email.html.includes("Prijašnji termin"));
  assert.ok(email.html.includes("Novi termin"));
  assert.ok(email.text.includes("Prijašnji termin"));

  const withoutPrevious = renderBookingEmail(
    "BOOKING_CHANGED",
    { ...data, previous: null },
    DEFAULT_EMAIL_TEMPLATE_SETTINGS,
  );
  assert.ok(!withoutPrevious.html.includes("Prijašnji termin"));
});

void test("the cancellation e-mail carries an explicit reason", () => {
  const email = renderBookingEmail(
    "BOOKING_CANCELLED",
    {
      ...bookingEmailPreviewData(),
      cancellationReason: "Kvar na instalacijama.",
    },
    DEFAULT_EMAIL_TEMPLATE_SETTINGS,
  );
  assert.ok(email.html.includes("Kvar na instalacijama."));
  assert.ok(email.text.includes("Kvar na instalacijama."));
});
