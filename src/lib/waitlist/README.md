# Lista čekanja (waiting list)

A standing request to be told when a slot frees up, and the machinery that
fills the freed slot without anybody picking up the phone.

```
src/lib/waitlist/
  contracts.ts    zod schemas + the pure window predicates
  settings.ts     per-location configuration and its Croatian labels
  entries.ts      create / close one request; the self-service token
  matching.ts     (entry x date) -> concrete bookable slots
  engine.ts       who is offered what, for how long; the expiry sweeps
  offers.ts       claim, decline and the client's own manage link
  dispatch.ts     sends what a run produced
  triggers.ts     the cancellation hook and the catch-all sweep
  adminAccess.ts  "may this user act on this entry?" for the admin routes
```

## What makes an offer correct

A waiting-list request is a **window**, never a fixed time: a date range, an
optional set of weekdays, and an optional bound on when the appointment may
start. Matching therefore runs through `generatePublicSlots` — the very same
slot generator the public booking form uses — so an offer is always a slot the
client could have booked themselves.

That is the whole reason this is not "an appointment was cancelled, e-mail
everyone": a freed 30-minute gap is worthless to somebody waiting for a
two-hour treatment, and the salon's own rules about qualifications, shifts,
breaks, closures, lead time and which starts to expose online all still apply.

## The three modes

Set per location under **Postavke → Radno vrijeme i dostupnost → Lista čekanja**.

| Mode | Who hears about a freed slot | Slot held? |
| --- | --- | --- |
| `ALL_AT_ONCE` | up to `waitlistMaxOffersPerSlot` matching clients at once | no — fastest wins |
| `SEQUENTIAL` | one client, then the next when the deadline passes | yes, for the response window |
| `MANUAL` | nobody automatically; staff choose | only once staff make an offer |

`waitlistResponseMinutes` is the deadline in every mode. In `SEQUENTIAL` it is
also a **hold**: while the offer is pending, `generatePublicSlots` hides that
window, so "we are keeping it for you for 30 minutes" is a promise the system
can actually keep. Staff never see holds — `generateSlots` does not query them —
and the client claiming an offer passes `excludeWaitlistOfferId` so their own
hold cannot block them.

## Three rules the engine runs on

1. **An entry holds at most one open offer.** It leaves the queue (`OFFERED`)
   while it decides and returns (`ACTIVE`) if it does not answer, so a client is
   never tied up by a slot they are ignoring.
2. **`ACTIVE -> OFFERED` is the claim.** Two runs racing over the same entry
   cannot both notify it, without a lock being held across slot generation.
3. **A slot is offered to one entry at most once, ever.** Silence is an answer.

Queue order is `priority DESC, createdAt ASC` — staff-boosted first, then
longest waiting — and the dashboard lists rows in exactly that order, so the top
row genuinely is next.

## Racing for one slot

`ALL_AT_ONCE` notifies several people about the same slot on purpose. The race
is settled inside `createPublicAppointment`: the offer is claimed in the same
transaction as the booking, behind the same per-employee advisory lock every
public booking takes. Whoever loses gets `TAKEN`, their offer becomes
`SUPERSEDED` and their entry goes back to `ACTIVE`. Nobody is e-mailed about
losing — the claim page says so, and four "you lost" e-mails per freed slot is
how a salon comes to switch the feature off.

## What starts a run

| Trigger | Where |
| --- | --- |
| An appointment is cancelled | `DELETE /api/appointments/delete` → `refillFromWaitlist` |
| An appointment is moved, or leaves a blocking status | `PATCH /api/appointments/modify` |
| A client declines or claims an offer | `POST /api/v1/public/waitlist/offers/[token]` |
| Everything else (new shifts, removed closures, the horizon rolling forward) | `GET /api/cron/waitlist` |

All of it runs in `after()`: cancelling an appointment must never wait on slot
generation, let alone on Resend.

### The sweep

```
curl -H "Authorization: Bearer $CRON_SECRET" https://…/api/cron/waitlist
```

`vercel.json` runs it every 5 minutes. **The cadence of this route is the
accuracy of the response deadline staff configured** — in `SEQUENTIAL` mode it
is what moves a slot on to the next person. Any scheduler works; every step is
idempotent and claim-based, so overlapping runs are safe.

It expires unanswered offers, re-runs the list for the days those offers just
freed, sweeps for availability that changed without a cancellation, and closes
requests whose period has run out.

## E-mails

Three templates, all in `src/emails/templates/waitlist-*.tsx`:

| Template | Trigger | Controlled by |
| --- | --- | --- |
| `WAITLIST_JOINED` | a request is created | `emailAutomation.sendWaitlistJoined` |
| `WAITLIST_OFFER` | an offer is made | never suppressed — it *is* the feature |
| `WAITLIST_CLOSED` | the request stops being open | `emailAutomation.sendWaitlistClosed` |

Tokens are generated once and stored hashed, exactly like booking confirmation
tokens, so links only exist inside the e-mail that carried them. The offer link
is `/lista-cekanja/ponuda?token=…` (append `&odgovor=ne` to arrive on the
decline path); the entry's own link is `/lista-cekanja/zahtjev?token=…`.

An online request therefore **requires an e-mail address** — unlike a booking,
where it is optional. There is no other channel, and an entry nobody can be
told about is dead weight in the queue. Staff may record a request without one;
the dashboard then shows "bez e-maila" and only the direct-booking action.

## Entitlement

`PlanFeatures.waitlist` gates the feature, and resolves false wherever
`emailSending` is false: an offer nobody receives is a slot held for nothing.
It is checked at the public join endpoint, when the setting is switched on, and
inside `loadLocationContext` — so a plan that lapses stops the engine rather
than leaving it holding slots.

## Permissions

`waitlist.view` and `waitlist.manage`, both location-scoped and manager
delegable. Admin routes resolve the entry first and check the permission **at
the entry's own location**, not at whichever location is active in the
dashboard.
