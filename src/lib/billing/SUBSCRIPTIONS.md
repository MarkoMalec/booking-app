# Subscriptions: how entitlements work and how to sell an account

Everything a business is allowed to do resolves from one `Subscription` row.
This document covers the model, the operator CLI, and how to grow the CLI into
an in-app operator console without rewriting anything.

---

## 1. The model

Three layers, deliberately separated:

| Layer | Lives in | Why there |
|---|---|---|
| **Plan catalog** | `plans.ts` (code) | Pricing changes with business decisions, not customer data. Re-pricing is a code change and a deploy, not a migration. |
| **Subscription row** | `Subscription` (database) | Which plan applies to one business, plus per-business overrides. Every nullable limit/feature column means "inherit the plan". |
| **Resolver** | `entitlements.ts` (pure function) | Collapses plan + overrides + status into one flat capability object. No I/O, fully unit-tested. |

`getBusinessEntitlements(businessId)` is request-cached, so the many callers
that need to know a business' capabilities cost one query per request.

### Why business logic never checks the plan

Enforcement happens at **chokepoints**, never at call sites. The complete list:

| What | Where | Covers |
|---|---|---|
| Read-only statuses block writes | `subscriptionWriteBlock`, inside `requireBusinessPermission` / `requireLocationPermission` | Every authenticated admin write |
| Plan caps | `planLimitBlock` at the four endpoints that create capped resources | locations, workers, services, appointments |
| Outbound e-mail | `lib/email/send.ts` | Every transactional e-mail |
| Public booking | `lib/billing/publicAccess.ts` | The public booking write endpoint |
| Owner-facing status | `components/billing/PlanStatusBanner.tsx` | Dashboard banner |

Adding a plan, or a per-location price tier, means editing `plans.ts` and
possibly using an existing override column. It does **not** mean touching
business logic. Keep it that way: if you find yourself writing `if (isDemo)`
inside a feature, the check belongs at one of the chokepoints above instead.

---

## 2. Statuses

| Status | Writable | Real plan | Public booking + e-mail | Meaning |
|---|---|---|---|---|
| `DEMO` | yes | no (demo caps) | no | Free self-service tier. The default for every new signup. |
| `TRIAL` | yes | **yes** | **yes** | Time-boxed evaluation granted by an operator. |
| `ACTIVE` | yes | yes | yes | Sold and paid. |
| `PAST_DUE` | yes | yes | yes | Payment late; deliberately still fully operational. |
| `SUSPENDED` | **no** | — | no | Frozen by us. Everything visible, nothing editable. |
| `CANCELED` | **no** | — | no | Ended by the customer. Data retained. |

Two invariants worth knowing:

- **A missing `Subscription` row resolves to `DEMO`.** Absence can never grant
  access.
- **An unknown `planKey` falls back to the demo plan.** Failing closed is
  correct, but it means a typo would silently strip a paying customer of public
  booking and e-mail. This is why `planKey` is validated against the catalog on
  every write, and why `status`/`list` print a warning if a stored key is not a
  catalog key. Never write `planKey` by hand in SQL.

### Trial expiry needs nothing scheduled

A trial ends by arithmetic, not by a job. `resolveEntitlements` compares
`trialEndsAt` to now on every read, and a lapsed trial resolves as `DEMO` from
that instant. There is no sweep to run, and therefore none to miss or to
double-run. A `TRIAL` row with a null `trialEndsAt` is treated as **already
over**, not as unlimited.

---

## 3. The operator CLI

```
npm run subscription -- <command> [options]
```

Run it with no arguments for full usage. It reads the same `.env` the app does,
so it acts on whatever `DATABASE_URL` points at — check that before running it.

### Selling to a customer

```bash
# 1. See where they stand.
npm run subscription -- status --business=emm-beauty

# 2. Let them evaluate for real: booking and e-mail on, 14 days.
npm run subscription -- trial --business=emm-beauty --plan=standard --days=14 \
  --note="Evaluation agreed with Ana, 2026-08-30"

# 3. They bought.
npm run subscription -- activate --business=emm-beauty --plan=standard \
  --note="Invoice #14, paid 2026-09-12"

# 4. They didn't, or they stopped paying.
npm run subscription -- suspend --business=emm-beauty --yes --note="No response since 2026-10"
```

`suspend`, `cancel` and `demo` remove capability from a live business, so they
require an explicit `--yes`.

### Adjusting one business without inventing a plan

```bash
npm run subscription -- override --business=emm-beauty --workers=30 \
  --note="Agreed 30 seats at standard pricing"

npm run subscription -- override --business=emm-beauty --workers=null  # back to plan
```

This is the mechanism behind "base price plus per-location add-on": sell the
base plan, then raise `--locations` for that one customer. No new plan needed.

### Audit trail

Every change writes a `SubscriptionEvent` in the **same transaction** as the
change, so the trail cannot drift from reality.

```bash
npm run subscription -- history --business=emm-beauty
```

`--note` is free-form and is the only place the commercial reason survives.
Write one on every change; future you will want it.

### Actor

Defaults to `cli:<unix username>`. Override with `--actor=you@example.com` when
acting on someone's behalf.

---

## 4. Growing this into an operator console

The CLI is deliberately a thin shell. All decisions live in `subscriptions.ts`,
which imports no Next.js, no React and no request context. A console is
therefore additive — **do not reimplement any logic in the UI layer.**

What already exists and needs no change:

- `listSubscriptions()` — the table
- `getSubscription(ref)` — the detail panel, including `warnings`
- `getSubscriptionHistory(ref)` — the audit log view
- `planCatalog()` — the plan dropdown
- `applySubscriptionChange({ business, command, actor, note })` — every button
- `SubscriptionCommand` — a discriminated union that a form can post directly

What has to be built:

1. **A superadmin concept.** None exists today; `BusinessMembership.OWNER` is
   per-tenant and is *not* the same thing. The cheapest correct version is an
   env allowlist:

   ```ts
   // src/lib/billing/operator.ts
   const OPERATORS = (process.env.OPERATOR_EMAILS ?? "")
     .split(",").map((entry) => entry.trim().toLowerCase()).filter(Boolean);

   export function isOperator(email: string | null | undefined): boolean {
     return !!email && OPERATORS.includes(email.toLowerCase());
   }
   ```

   Deliberately not a `User` column: an allowlist cannot be granted by anything
   that compromises a normal account, and it is revoked by a redeploy.

2. **A server action wrapping the service**, adding authentication and nothing
   else:

   ```ts
   "use server";
   export async function operatorSubscriptionAction(
     business: string,
     command: SubscriptionCommand,
     note?: string,
   ) {
     const session = await auth();
     if (!isOperator(session?.user?.email)) throw new Error("Not an operator.");
     return applySubscriptionChange({
       business,
       command,
       note,
       actor: { label: session!.user!.email!, userId: session!.user!.id },
     });
   }
   ```

   `actor.userId` exists on `OperatorActor` and on `SubscriptionEvent` precisely
   for this: CLI changes record a label only, console changes record both.

3. **A route,** e.g. `/operator`, gated in `middleware.ts` the same way `/admin`
   is, plus the matcher entry.

4. **The destructive-action guard.** `--yes` is a CLI affordance; the console
   needs its own confirmation step. The service intentionally does not enforce
   it, because "are you sure" is a presentation concern.

---

## 5. Operational notes

- **Migration.** `TRIAL` and `SubscriptionEvent` ship in
  `20260830140000_subscription_trial_and_audit`. Apply with `npm run db:migrate`
  (`prisma migrate deploy`). It is additive: a new enum value and a new table,
  no destructive statements.
- **Postgres version.** `ALTER TYPE ... ADD VALUE` cannot run inside a
  transaction on Postgres < 12. Supabase is well past that, and the migration
  does not use the new value, so it applies cleanly.
- **Where the money isn't.** Nothing charges anyone. `pricePerMonth` is
  informational, and `currentPeriodEnd` is recorded but not enforced — an
  `ACTIVE` subscription stays active until someone changes it. When billing is
  automated, the webhook handler should call `applySubscriptionChange` with a
  `system` actor rather than writing columns directly.
- **`isPaid` excludes trials on purpose.** A trial is entitled but is not
  revenue; anything counting customers should use `isPaid`, not `!isDemo`.
