# Booking e-mail templates

Seven booking templates plus the platform account-verification template,
rendered to e-mail-safe HTML and sent with Resend. They are plain React
components (`.tsx`) using table layout and inline styles — no React Email
dependency — so they render consistently in Gmail, Outlook, Apple Mail and
mobile clients.

```
src/emails/
  account-verification.tsx fixed Sloth-branded account confirmation
  templates/           the seven e-mails
  components/          table-based building blocks (layout + content)
  theme.ts             design tokens + layout preset -> resolved theme
  shared.tsx           booking summary, itinerary, calendar link
  format.ts            locale/time-zone aware date, time, price, duration
  render.tsx           renderBookingEmail() -> { subject, html, text }
  preview-data.ts      realistic sample booking
  types.ts             BookingEmailData payload
```

## Sending

Account verification is rendered by `renderEmailVerification()` and sent by
`sendEmailVerification()` in `~/lib/email/account`. It intentionally uses the
fixed Sloth landing/dashboard palette rather than a business owner's editable
branding. The mascot URL is resolved against the public verification URL so it
is absolute in real inboxes.

Booking messages use the configurable path below.

```ts
import { sendBookingEmail } from "~/lib/email/send";

const result = await sendBookingEmail({
  businessId: booking.businessId,
  type: "BOOKING_CONFIRMED", // or BOOKING_CHANGED / BOOKING_CANCELLED / BOOKING_REMINDER
  to: booking.email,
  data: {
    business: {
      name,
      timezone,
      currency,
      contactPhone,
      contactEmail,
      websiteUrl,
    },
    location: { name, address, contactPhone },
    booking: {
      reference,
      customerName,
      startTime,
      endTime,
      totalPrice,
      note,
      segments: [{ serviceName, workerName, startTime, endTime, price }],
    },
    previous: { startTime, endTime }, // BOOKING_CHANGED only
    cancellationReason, // BOOKING_CANCELLED only
    waitlist: {
      window,
      serviceNames,
      workerName,
      respondBy,
      exclusive,
      closedReason,
      actionUrl,
      declineUrl,
    }, // WAITLIST_* only
    manageUrl,
    rebookUrl, // BOOKING_CANCELLED and WAITLIST_CLOSED
  },
});

if (!result.ok) console.error("E-mail not sent:", result.reason, result.error);
```

`sendBookingEmail` never throws — a failed send must not fail a booking. It
loads the business' saved design itself, so callers pass only the booking data.

To render without sending (queues, previews, tests):

```ts
import { renderBookingEmail } from "~/emails";
import { loadEmailTemplateSettings } from "~/lib/email/send";

const settings = await loadEmailTemplateSettings(businessId);
const { subject, html, text } = renderBookingEmail(
  "BOOKING_REMINDER",
  data,
  settings,
);
```

All timestamps are ISO strings; every date is formatted in
`business.timezone` with `locale` (default `hr-HR`).

## When each e-mail is sent

| Template                         | Trigger                                                                 | Controlled by                                                                                           |
| -------------------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Confirmed                        | A booking is created — public booking form or staff-created appointment | `emailAutomation.sendBookingConfirmed` (default on)                                                     |
| Cancelled                        | Staff tick "Obavijesti klijenta" in the cancel dialog                   | Per action; the tick starts on/off per `notifyOnCancelByDefault`                                        |
| Reminder                         | The sweep at `/api/cron/booking-reminders`                              | `emailAutomation.sendBookingReminder` + `reminderLeadMinutes` (default 120)                             |
| Changed                          | Only the explicit "Obavijesti klijenta o promjeni" action               | Never automatic                                                                                         |
| Lista čekanja — prijava          | A client joins the waiting list                                         | `emailAutomation.sendWaitlistJoined` (default on)                                                       |
| Lista čekanja — oslobođen termin | A waiting-list offer is made                                            | Never suppressed — it _is_ the feature. Whether offers are made at all is the location's `waitlistMode` |
| Lista čekanja — zatvoreno        | A waiting-list request stops being open                                 | `emailAutomation.sendWaitlistClosed` (default on)                                                       |

`~/lib/email/notifications` is the single entry point for all seven; it resolves
the booking (or the waiting-list entry), applies the owner's rules and never
throws, so a failed e-mail can never fail the action that triggered it.

The three `WAITLIST_*` templates take the same `BookingEmailData` with a
`waitlist` block added: the window the client asked for, the response deadline,
and whether the slot is held for them alone. `WAITLIST_OFFER` also fills
`booking` with the concrete offered slot, so it reuses `BookingSummary`
untouched; the other two describe a request that has no slot yet and render
`WaitlistRequestSummary` instead. `~/lib/email/waitlistEmailData` builds it, and
the self-service links are only present when the caller still holds the raw
token — which is correct: a closed request has nothing left to manage. See
`~/lib/waitlist/README.md`.

### Notifying from the dashboard

`AppointmentNotificationProvider` is mounted once in the admin layout. Any
button, anywhere with an appointment id, can use the hook:

```tsx
const { confirmCancel, notifyChange } = useAppointmentNotifications();

// Ask before cancelling, then run your own delete.
confirmCancel({
  appointmentId,
  summary: "Manikura · 31.08. 15:00",
  onConfirm: () => deleteAppointment(),
});

// Send the "booking changed" e-mail on purpose.
notifyChange({ appointmentId });
```

`confirmCancel` only asks the question — each caller keeps its own delete so
optimistic scheduler state and page refreshes stay where they already are.

Callers never send the e-mail themselves and never pass a `notifyClient` flag to
`/api/appointments/delete`: both dialogs post to
`POST /api/admin/appointments/notify` and hand the result to the task centre, so
the staff member watches the message reach the client instead of being told it
was sent the moment the appointment disappears. See "Undelivered notifications"
below.

### Undelivered notifications

Every send that nobody is watching — `after()` callbacks, both cron sweeps —
goes through `reportNotification`, which records a real delivery failure in
`NotificationFailure` and deletes that record as soon as the same message gets
through. Successful sends write nothing; `DISABLED`, `PLAN_RESTRICTED` and
`NO_RECIPIENT` are rules working, not faults, and are neither logged nor
recorded.

Staff see what is left at `/admin/<business>/<location>/obavijesti`, with a
badge in the sidebar until the page is opened.
`GET /api/cron/notification-retries` replays what it can every five minutes;
`~/lib/notifications/policy.ts` holds the rules for what may be replayed and
when, including the two cases nothing may replay from stored data — a change
e-mail typed by hand, and any waiting-list link, which exists only as a hash.

### Reminder sweep

`GET /api/cron/booking-reminders` with `Authorization: Bearer $CRON_SECRET`.
`vercel.json` schedules it daily; any scheduler works as long as it runs at
least as often as the shortest lead time you configure. Each booking is claimed
by stamping `reminderSentAt` before sending, so overlapping runs cannot
double-send.

The waiting list has its own, more frequent sweep at `/api/cron/waitlist`.

## Configuration

| Env              | Purpose                                                                          |
| ---------------- | -------------------------------------------------------------------------------- |
| `RESEND_API_KEY` | Resend API key. Missing key → `{ ok: false, reason: "NOT_CONFIGURED" }`.         |
| `EMAIL_FROM`     | Sender on a domain verified in Resend, e.g. `Emm Beauty <termini@emmbeauty.hr>`. |
| `EMAIL_REPLY_TO` | Optional default reply-to.                                                       |
| `APP_URL`        | Absolute origin for links inside e-mails (falls back to `AUTH_URL`).             |
| `CRON_SECRET`    | Shared secret for the reminder and waiting-list sweeps.                          |

## Owner-editable design

Business owners edit these under **Postavke poslovanja → Identitet** (brand
colours, font, logo) and **→ E-mail predlošci** (per-template layout preset and
Google Calendar toggle, shared colours, type sizes, spacing, radii, button and
logo, plus the "Automatske poruke" rules).

Stored on `BusinessSettings`: `brandColors`, `brandFontFamily`, `brandLogoUrl`,
`emailDesign`, `emailTemplates`, `emailAutomation`. Unsaved values fall back to the brand identity,
and the brand identity falls back to the Sloth dashboard palette, so a template
always renders.

Layout presets — `NEW_YORK` (editorial band), `OSLO` (airy minimal), `KYOTO`
(centred calm card), `MILANO` (accent block, two-column details) — decide
structure: header style, alignment, detail layout, button width and spacing
scale. Adding a preset means adding one entry to `LAYOUT_PRESETS` in
`theme.ts`, its label in `EMAIL_LAYOUT_LABELS`, and its name to `EMAIL_LAYOUTS`;
templates need no changes.

## Previewing

- Live, inside the dashboard: the editor's preview panel posts the draft to
  `/api/admin/settings/email-templates/preview` and renders the real template.
- On disk: `npm run emails:preview` writes the account-verification email and
  every booking template × layout to `email-preview/` with an `index.html`
  gallery. Add a layout name to render only that booking layout, e.g.
  `npm run emails:preview -- kyoto`.

## Notes

- `render.tsx` imports `react-dom/server.browser` because Next.js blocks
  `react-dom/server` in the app-router module graph; it is the same synchronous
  renderer.
- The Google Calendar link is built by `~/lib/calendar/google`, shared with the
  public confirmation page. On the cancellation e-mail the toggle shows a
  "remove it from your calendar" note instead, since there is no event to add.
- Plain text is generated from the booking data, not scraped from the HTML.
