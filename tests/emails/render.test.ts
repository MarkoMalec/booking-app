import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_EMAIL_TEMPLATE_SETTINGS,
  EMAIL_LAYOUTS,
  EMAIL_TEMPLATE_TYPES,
  emailTemplateSettingsFromSettings,
} from "../../src/lib/email/design.ts";
import { renderBookingEmail } from "../../src/emails/render.tsx";
import { bookingEmailPreviewData } from "../../src/emails/preview-data.ts";

const data = bookingEmailPreviewData();

void test("every template renders in every layout", () => {
  for (const type of EMAIL_TEMPLATE_TYPES) {
    for (const layout of EMAIL_LAYOUTS) {
      const settings = {
        ...DEFAULT_EMAIL_TEMPLATE_SETTINGS,
        templates: {
          ...DEFAULT_EMAIL_TEMPLATE_SETTINGS.templates,
          [type]: { layout, includeCalendarLink: true },
        },
      };
      const email = renderBookingEmail(type, data, settings);

      assert.ok(email.subject.includes("Emm Beauty"), `${type}/${layout} subject`);
      assert.ok(
        email.html.startsWith("<!DOCTYPE html><html"),
        `${type}/${layout} doctype`,
      );
      assert.ok(email.html.includes("Ana"), `${type}/${layout} customer name`);
      assert.ok(
        email.html.includes("Zagreb Centar"),
        `${type}/${layout} location`,
      );
      assert.ok(email.text.length > 100, `${type}/${layout} plain text`);
      assert.ok(
        !email.html.includes("undefined") && !email.html.includes("NaN"),
        `${type}/${layout} has no unresolved values`,
      );
    }
  }
});

void test("the calendar toggle controls the Google Calendar link", () => {
  for (const type of ["BOOKING_CONFIRMED", "BOOKING_CHANGED", "BOOKING_REMINDER"] as const) {
    const withLink = renderBookingEmail(type, data, {
      ...DEFAULT_EMAIL_TEMPLATE_SETTINGS,
      templates: {
        ...DEFAULT_EMAIL_TEMPLATE_SETTINGS.templates,
        [type]: { layout: "NEW_YORK", includeCalendarLink: true },
      },
    });
    const withoutLink = renderBookingEmail(type, data, {
      ...DEFAULT_EMAIL_TEMPLATE_SETTINGS,
      templates: {
        ...DEFAULT_EMAIL_TEMPLATE_SETTINGS.templates,
        [type]: { layout: "NEW_YORK", includeCalendarLink: false },
      },
    });

    assert.ok(withLink.html.includes("google.com/calendar/render"), type);
    assert.ok(withLink.text.includes("google.com/calendar/render"), type);
    assert.ok(!withoutLink.html.includes("google.com/calendar/render"), type);
    assert.ok(!withoutLink.text.includes("google.com/calendar/render"), type);
  }
});

void test("stored design overrides the brand-derived defaults", () => {
  const settings = emailTemplateSettingsFromSettings({
    brandColors: [
      { id: "primary", label: "Primarna", value: "#1D3557" },
      { id: "accent", label: "Naglasak", value: "#E76F51" },
      { id: "surface", label: "Podloga", value: "#F1FAEE" },
    ],
    brandFontFamily: "SERIF",
    brandLogoUrl: null,
    emailDesign: { buttonRadius: 26 },
    emailTemplates: { BOOKING_REMINDER: { layout: "MILANO" } },
  });

  assert.equal(settings.design.headerBackground, "#1D3557");
  assert.equal(settings.design.accentColor, "#E76F51");
  assert.equal(settings.design.pageBackground, "#F1FAEE");
  assert.equal(settings.design.fontFamily, "SERIF");
  assert.equal(settings.design.buttonRadius, 26);
  assert.equal(settings.templates.BOOKING_REMINDER.layout, "MILANO");
  assert.equal(settings.templates.BOOKING_REMINDER.includeCalendarLink, true);
  assert.equal(settings.templates.BOOKING_CONFIRMED.layout, "NEW_YORK");
});

void test("invalid stored values fall back instead of throwing", () => {
  const settings = emailTemplateSettingsFromSettings({
    brandColors: "not-an-array",
    brandFontFamily: "COMIC",
    brandLogoUrl: null,
    emailDesign: { accentColor: "red", cardRadius: 900 },
    emailTemplates: { BOOKING_CONFIRMED: { layout: "PARIS" } },
  });

  assert.equal(settings.design.accentColor, "#D86F3D");
  assert.equal(settings.templates.BOOKING_CONFIRMED.layout, "NEW_YORK");
});
