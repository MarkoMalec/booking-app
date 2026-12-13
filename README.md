# Booking App

Independent Next.js booking product extracted from the Emm Beauty website.
This repository owns Prisma, database migrations, Auth.js staff sessions,
scheduling, clients, workers, services, appointments, the dashboard, and the
public booking API.

## Local development

1. Copy `.env.example` to `.env` and supply the current booking/database values.
2. Run `npm ci`.
3. Run `npm run db:migrate` when the pending migrations are approved for the
   target database.
4. Run `npx prisma generate` after applying a schema migration.
5. Run `npm run dev` and open `http://localhost:3001`.

Keep the Syncfusion key out of Git. For clean installs and deployments, set
`SYNCFUSION_LICENSE` as a private build-time environment variable. The
`postinstall` activation step registers it without placing the raw key in the
browser environment.

The Emm Beauty website runs separately at `http://localhost:3000` and is
allowed by the default local CORS/embed configuration.

## Main routes

- `/` — generic product landing page
- `/prijava` — staff login
- `/admin/**` — authenticated dashboard
- `/book/[businessSlug]` — hosted booking; selects Location first when needed
- `/embed/[businessSlug]` — iframe booking surface with the same Location rules
- `/admin/postavke/booking` — Owner-only public booking appearance editor
- `/admin/postavke/widget` — Owner installation builder with visual options,
  responsive preview, and copy-ready script code
- `/confirmation?token=...` — token-protected confirmation
- `/lista-cekanja/ponuda?token=...` — waiting-list offer: claim or decline
- `/lista-cekanja/zahtjev?token=...` — the client's own waiting-list request
- `/api/v1/public/**` — versioned public booking contract
- `/api/admin/**` — same-origin authenticated dashboard API

The OpenAPI description is available at `/openapi-v1.json`.

## Install the booking widget on any website

The booking app serves a framework-independent installer at
`/booking-widget.js`. The dashboard (Postavke → Widget za rezervacije) gives a
one-line snippet; every option (mode, button, position per screen size) is
saved there and fetched from `/api/v1/public/businesses/[slug]/widget`:

```html
<script data-no-optimize="1" data-no-defer="1" data-cfasync="false" src="https://booking.example.com/booking-widget.js" data-key="your-business-slug" async></script>
```

The older attribute-based form below still works for existing installs:

```html
<script
  src="https://booking.example.com/booking-widget.js"
  data-business="your-business-slug"
></script>
```

When a Business has multiple public Locations, the customer chooses one in the
first step. To preselect a Location, add `data-location="location-slug"`.

An explicit mount target and desktop starting height are optional:

```html
<div id="booking-widget"></div>
<script
  src="https://booking.example.com/booking-widget.js"
  data-business="your-business-slug"
  data-location="zagreb-centar"
  data-target="#booking-widget"
  data-height="720"
></script>
```

The installer creates an origin-checked iframe, uses the full dynamic viewport
on screens below 768px, and applies authenticated resize messages on larger
screens. A completed booking dispatches `emm-booking:success` on the generated
widget element.

The same script can also create an isolated floating button. Its styles live in
a shadow root, so WordPress themes and host-page CSS cannot accidentally change
the button or booking overlay:

```html
<script
  src="https://booking.example.com/booking-widget.js"
  data-business="your-business-slug"
  data-mode="floating"
  data-position="bottom-right"
  data-button-text="Rezerviraj termin"
  data-button-style="icon-text"
  data-color="#18181B"
  data-opening="fullscreen"
></script>
```

`data-opening` accepts `modal`, `side-panel`, or `fullscreen`. Full-screen mode
expands a circle from the clicked button before revealing the booking form and
automatically honors the visitor's reduced-motion preference.

To use a site's existing button, set its link to `#emm-booking` and use
`data-mode="custom"` on the installer. JavaScript-created buttons are supported
because the installer listens for clicks through event delegation. Advanced
integrations may instead provide a selector with `data-trigger`.

Programmatic installations may call:

```js
const widget = window.EmmBookingWidget.mount({
  target: document.querySelector("#booking-widget"),
  business: "your-business-slug",
  location: "zagreb-centar", // optional
  onSuccess: ({ confirmationToken }) => {
    console.log(confirmationToken);
  },
});

// Overlay modes also expose widget.open() and widget.close().

// Later, if needed:
widget.destroy();
```

The widget is framable from any website: no `frame-ancestors` restriction is
served for `/embed/*` or `/confirmation`, so a business can paste the snippet and
it works immediately, with no per-customer configuration or redeploy.

Sites with a restrictive Content Security Policy of their own must still allow
the booking origin in their `script-src` and `frame-src`.
`PUBLIC_BOOKING_ALLOWED_ORIGINS` is unrelated to embedding — it only gates CORS
for websites that call the public API directly instead of using the widget.

## Scheduled jobs

Three cron endpoints, all authorised with `Authorization: Bearer $CRON_SECRET`
and all scheduled in `vercel.json`:

| Route | Cadence | Purpose |
| --- | --- | --- |
| `/api/cron/booking-reminders` | every 10 minutes | the reminder sweep |
| `/api/cron/waitlist` | every 5 minutes | expire waiting-list offers, hand slots to the next client, close lapsed requests |
| `/api/cron/notification-retries` | every 5 minutes | retry notifications that failed to send |

Both cadences are floors set by what a location is allowed to configure, not
preferences.

The waiting-list route's interval *is* the accuracy of the response deadline:
in `SEQUENTIAL` mode nothing hands the slot to the next client except an
expiring offer, and `MIN_WAITLIST_RESPONSE_MINUTES` lets a location set that
deadline as low as 5 minutes.

The reminder route claims bookings starting within the configured lead time, so
running it less often than the shortest lead leaves a gap nothing ever fills.
`MIN_REMINDER_LEAD_MINUTES` is 15, and 10 minutes keeps a margin for a late or
slow run.

Any scheduler works — every step is idempotent and claim-based, so overlapping
runs cannot double-send.

See `src/lib/waitlist/README.md` for how the waiting list decides who is
offered what.

## Verification

```bash
npm run typecheck
npm test
npx prisma validate
npm run build
```

This app is the sole owner of `prisma/` and `npm run db:migrate`.
