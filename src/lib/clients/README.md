# Klijenti (client identity)

One person, one row — and the machinery that repairs it when that stops being
true.

```
src/lib/clients/
  clientIdentity.ts  normalize phone/e-mail; match or create on every booking
  contracts.ts       zod schemas for merging and bulk archiving
  merge.ts           what a merge will look like, and the writes that do it
  mergePreview.ts    how much history each duplicate is carrying
  archive.ts         soft-delete + release the identifiers + close the queue
  reliability.ts     where a client's cancellations and no-shows land
```

## How duplicates happen

`upsertClientFromContact` matches a booking to an existing profile on
`normalizedPhone` or `normalizedEmail`, and `Client` carries a unique index on
each. That is enough to stop the same phone number producing two rows — but not
enough to stop the same *person* producing two:

- they book once with a phone number and once with an e-mail address, and
  neither profile carries both;
- the number is written `+385 91 …` one time and `0038591 …` the next;
- reception types the profile in by hand while an online booking is in flight.

Nothing here is a bug to be fixed upstream. Two profiles is the correct answer
until a human says otherwise, which is what merging is for.

## What a merge does

Staff tick the duplicates on **Klijenti**, choose which profile stays, and the
rest is mechanical:

| Moves to the survivor | Stays where it is |
| --- | --- |
| appointments, bookings, waiting-list requests | the archived profile's row, marked `mergedIntoId` |
| internal notes, appended under their source | the contact details recorded on *past* visits |
| whichever phone / e-mail / name the admin picks | |

Three details are worth knowing before changing any of this.

**The write order is load-bearing.** Duplicates are archived — which nulls their
`normalizedPhone` and `normalizedEmail` — *before* the survivor is updated. The
survivor can then adopt a number one of them was holding without tripping the
unique index.

**"Spent" is not a payments table.** There is none; money lives on the
appointment. Totals are the sum of `price` over appointments that actually
happened -- the visit is over and was not cancelled or a no-show, which is what
`completedAppointmentWhere` in `lib/scheduling/appointmentStatus` expresses.
That is the same basis the dashboard uses, so moving appointments moves the
money with them. It is deliberately not `status = COMPLETED`: nothing writes
that status any more, because "the visit is over" is a fact about the clock
rather than something staff should have to click.

**Future visits get re-addressed, past ones do not.** Reminders and
confirmations are sent to the contact details copied onto the visit, not to the
profile, so a merged-away e-mail address on tomorrow's appointment would go on
quietly mailing the wrong person. Everything the survivor owns that has not
happened yet is brought in line; what already happened stays as it was booked.

## Why archive rather than delete

`deletedAt` plus `mergedIntoId` costs one row and buys three things: an old
link or bookmark to the duplicate redirects to the surviving profile instead of
404-ing, the merge is auditable after the fact, and a merge performed in error
can be unpicked by hand. The duplicate has no dependent rows left once its
history has moved, so this is a choice, not a constraint.

Merging and bulk deletion are both **owner-only**, matching the single-client
delete on the profile page. Merging archives profiles, so any weaker gate would
be a way around that rule rather than a separate capability.
