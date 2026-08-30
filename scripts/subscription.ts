/**
 * Operator CLI for subscriptions.
 *
 *   npm run subscription -- status   --business=emm-beauty
 *   npm run subscription -- trial    --business=emm-beauty --plan=standard --days=14
 *   npm run subscription -- activate --business=emm-beauty --plan=standard --note="Invoice #14"
 *   npm run subscription -- suspend  --business=emm-beauty --yes
 *   npm run subscription -- history  --business=emm-beauty
 *
 * All decisions live in `src/lib/billing/subscriptions.ts`; this file only
 * parses arguments and prints. An operator console added later calls the same
 * functions, so the two can never disagree. See src/lib/billing/SUBSCRIPTIONS.md.
 */
import { parseArgs } from "node:util";
import os from "node:os";
import type { SubscriptionStatus } from "@prisma/client";
import { prisma } from "../src/lib/prisma.ts";
import { formatLimit } from "../src/lib/billing/entitlements.ts";
import {
  applySubscriptionChange,
  getSubscription,
  getSubscriptionHistory,
  listSubscriptions,
  planCatalog,
  type SubscriptionCommand,
  type SubscriptionOverrides,
  type SubscriptionView,
} from "../src/lib/billing/subscriptions.ts";

const COMMANDS = [
  "status",
  "list",
  "history",
  "plans",
  "trial",
  "activate",
  "past-due",
  "suspend",
  "cancel",
  "demo",
  "override",
] as const;
type Command = (typeof COMMANDS)[number];

/** Commands that take capability away, so they need an explicit --yes. */
const DESTRUCTIVE: ReadonlySet<Command> = new Set([
  "suspend",
  "cancel",
  "demo",
]);

const USAGE = `
Subscription operator CLI

  npm run subscription -- <command> [options]

Inspect
  status    --business=<slug|id>        Current plan, entitlements, usage
  list      [--status=<STATUS>]         Every business and where it stands
  history   --business=<slug|id>        Audit trail, newest first
  plans                                 The plan catalog

Change
  trial     --business= --plan= [--days=14]     Time-boxed evaluation
  activate  --business= --plan= [--period-end=YYYY-MM-DD]
  past-due  --business=                          Late payment, stays usable
  suspend   --business= --yes                    Freeze: read-only
  cancel    --business= --yes                    Ended by customer: read-only
  demo      --business= --yes                    Back to the free tier
  override  --business= [--locations=N|null] [--workers=N|null]
                        [--services=N|null] [--appointments=N|null]
                        [--public-booking=true|false|null]
                        [--email=true|false|null]

Common options
  --note="..."     Recorded in the audit trail. Worth writing.
  --actor=<label>  Defaults to cli:<current unix user>.
  --yes            Required for suspend, cancel and demo.
`.trimStart();

const { values, positionals } = parseArgs({
  allowPositionals: true,
  strict: true,
  options: {
    business: { type: "string" },
    plan: { type: "string" },
    days: { type: "string" },
    note: { type: "string" },
    actor: { type: "string" },
    status: { type: "string" },
    "period-end": { type: "string" },
    locations: { type: "string" },
    workers: { type: "string" },
    services: { type: "string" },
    appointments: { type: "string" },
    "public-booking": { type: "string" },
    email: { type: "string" },
    limit: { type: "string" },
    yes: { type: "boolean" },
    help: { type: "boolean" },
  },
});

function die(message: string): never {
  console.error(`\n  ${message}\n`);
  process.exitCode = 1;
  void prisma.$disconnect();
  process.exit(1);
}

function requireBusiness(): string {
  if (!values.business) die("Missing --business=<slug|id>.");
  return values.business;
}

function requirePlan(): string {
  if (!values.plan) {
    die(
      `Missing --plan=<key>. Known: ${planCatalog()
        .map((p) => p.key)
        .join(", ")}.`,
    );
  }
  return values.plan;
}

/** `null` clears an override; anything else must be a non-negative integer. */
function parseLimitFlag(raw: string | undefined, flag: string) {
  if (raw === undefined) return undefined;
  if (raw === "null") return null;
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < 0) {
    die(
      `--${flag} must be a non-negative whole number, or "null" to clear it.`,
    );
  }
  return parsed;
}

function parseBooleanFlag(raw: string | undefined, flag: string) {
  if (raw === undefined) return undefined;
  if (raw === "null") return null;
  if (raw === "true") return true;
  if (raw === "false") return false;
  die(`--${flag} must be true, false, or "null" to clear it.`);
}

function parseDate(raw: string | undefined, flag: string): Date | null {
  if (raw === undefined || raw === "null") return null;
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) die(`--${flag} is not a valid date.`);
  return parsed;
}

const fmtDate = (value: Date | null) =>
  value ? value.toISOString().replace(".000Z", "Z") : "—";

function describe(view: SubscriptionView): string[] {
  const e = view.entitlements;
  const rows = [
    `status        ${view.status}${e.status !== view.status ? `  (resolves as ${e.status})` : ""}`,
    `plan          ${view.storedPlanKey}  →  ${e.planName}`,
    `capabilities  publicBooking=${e.features.publicBooking}  emailSending=${e.features.emailSending}`,
    `limits        locations=${formatLimit(e.limits.locations)}  workers=${formatLimit(e.limits.workers)}  services=${formatLimit(e.limits.services)}  appointments=${formatLimit(e.limits.appointments)}`,
  ];
  if (view.trialEndsAt) rows.push(`trial ends    ${fmtDate(view.trialEndsAt)}`);
  if (view.currentPeriodEnd)
    rows.push(`period ends   ${fmtDate(view.currentPeriodEnd)}`);
  if (view.activatedAt) {
    rows.push(
      `activated     ${fmtDate(view.activatedAt)} by ${view.activatedBy ?? "—"}`,
    );
  }
  const setOverrides = Object.entries(view.overrides).filter(
    ([, value]) => value !== null,
  );
  if (setOverrides.length) {
    rows.push(
      `overrides     ${setOverrides.map(([k, v]) => `${k}=${String(v)}`).join("  ")}`,
    );
  }
  if (view.note) rows.push(`note          ${view.note}`);
  return rows;
}

function printWarnings(view: SubscriptionView) {
  for (const warning of view.warnings) console.log(`  !  ${warning}`);
}

/** One line per field that the change actually moved. */
function printDiff(before: SubscriptionView, after: SubscriptionView) {
  const pairs: Array<[string, string, string]> = [
    ["status", before.status, after.status],
    ["plan", before.entitlements.planName, after.entitlements.planName],
    [
      "publicBooking",
      String(before.entitlements.features.publicBooking),
      String(after.entitlements.features.publicBooking),
    ],
    [
      "emailSending",
      String(before.entitlements.features.emailSending),
      String(after.entitlements.features.emailSending),
    ],
    ["trialEndsAt", fmtDate(before.trialEndsAt), fmtDate(after.trialEndsAt)],
  ];
  for (const kind of [
    "locations",
    "workers",
    "services",
    "appointments",
  ] as const) {
    pairs.push([
      kind,
      formatLimit(before.entitlements.limits[kind]),
      formatLimit(after.entitlements.limits[kind]),
    ]);
  }
  const changed = pairs.filter(([, from, to]) => from !== to);
  if (!changed.length) {
    console.log("  (no effective change)");
    return;
  }
  const width = Math.max(...changed.map(([label]) => label.length));
  for (const [label, from, to] of changed) {
    console.log(`  ${label.padEnd(width)}  ${from}  →  ${to}`);
  }
}

async function runChange(command: SubscriptionCommand, business: string) {
  const kind = command.kind as Command;
  if (DESTRUCTIVE.has(kind) && !values.yes) {
    die(
      `\`${kind}\` removes capability from a live business. Re-run with --yes.`,
    );
  }

  const result = await applySubscriptionChange({
    business,
    command,
    note: values.note ?? null,
    actor: { label: values.actor ?? `cli:${os.userInfo().username}` },
  });

  if (!result.ok) die(result.error);

  const { before, after, eventId } = result.value;
  console.log(
    `\n✓ ${after.businessSlug}  ${before.status} → ${after.status}\n`,
  );
  printDiff(before, after);
  printWarnings(after);
  console.log(`\n  audit event ${eventId}\n`);
}

async function main() {
  const command = (positionals[0] ?? "") as Command;
  if (values.help || !command) {
    console.log(USAGE);
    return;
  }
  if (!COMMANDS.includes(command)) {
    die(`Unknown command "${command}". Run with --help.`);
  }

  switch (command) {
    case "plans": {
      console.log();
      for (const plan of planCatalog()) {
        console.log(
          `  ${plan.key.padEnd(9)} ${String(plan.pricePerMonth).padStart(3)} EUR/mo  ` +
            `locations=${formatLimit(plan.limits.locations)} workers=${formatLimit(plan.limits.workers)} ` +
            `services=${formatLimit(plan.limits.services)} appointments=${formatLimit(plan.limits.appointments)} ` +
            `booking=${plan.features.publicBooking} email=${plan.features.emailSending}`,
        );
      }
      console.log();
      return;
    }

    case "status": {
      const result = await getSubscription(requireBusiness());
      if (!result.ok) die(result.error);
      console.log(
        `\n  ${result.value.businessSlug}  (${result.value.businessId})`,
      );
      for (const row of describe(result.value)) console.log(`  ${row}`);
      printWarnings(result.value);
      console.log();
      return;
    }

    case "list": {
      const status = values.status as SubscriptionStatus | undefined;
      const views = await listSubscriptions(status ? { status } : undefined);
      if (!views.length) {
        console.log("\n  No businesses match.\n");
        return;
      }
      const width = Math.max(...views.map((v) => v.businessSlug.length));
      console.log();
      for (const view of views) {
        const e = view.entitlements;
        console.log(
          `  ${view.businessSlug.padEnd(width)}  ${view.status.padEnd(8)} ` +
            `${e.planName.padEnd(9)} booking=${String(e.features.publicBooking).padEnd(5)} ` +
            `email=${String(e.features.emailSending).padEnd(5)}` +
            (view.warnings.length ? `  ! ${view.warnings.length}` : ""),
        );
      }
      console.log();
      return;
    }

    case "history": {
      const result = await getSubscriptionHistory(
        requireBusiness(),
        values.limit ? Number(values.limit) : 20,
      );
      if (!result.ok) die(result.error);
      if (!result.value.length) {
        console.log("\n  No recorded changes.\n");
        return;
      }
      console.log();
      for (const event of result.value) {
        console.log(
          `  ${fmtDate(event.at)}  ${event.command.padEnd(9)} ` +
            `${event.fromStatus ?? "—"} → ${event.toStatus}  ` +
            `${event.fromPlanKey ?? "—"} → ${event.toPlanKey}  by ${event.actorLabel}`,
        );
        if (event.note) console.log(`      ${event.note}`);
      }
      console.log();
      return;
    }

    case "trial":
      await runChange(
        {
          kind: "trial",
          planKey: requirePlan(),
          days: values.days ? Number(values.days) : 14,
        },
        requireBusiness(),
      );
      return;

    case "activate":
      await runChange(
        {
          kind: "activate",
          planKey: requirePlan(),
          periodEnd: parseDate(values["period-end"], "period-end"),
        },
        requireBusiness(),
      );
      return;

    case "past-due":
    case "suspend":
    case "cancel":
    case "demo":
      await runChange({ kind: command }, requireBusiness());
      return;

    case "override": {
      const overrides: SubscriptionOverrides = {};
      const locations = parseLimitFlag(values.locations, "locations");
      const workers = parseLimitFlag(values.workers, "workers");
      const services = parseLimitFlag(values.services, "services");
      const appointments = parseLimitFlag(values.appointments, "appointments");
      const publicBooking = parseBooleanFlag(
        values["public-booking"],
        "public-booking",
      );
      const emailSending = parseBooleanFlag(values.email, "email");
      if (locations !== undefined) overrides.locationLimit = locations;
      if (workers !== undefined) overrides.workerLimit = workers;
      if (services !== undefined) overrides.serviceLimit = services;
      if (appointments !== undefined) overrides.appointmentLimit = appointments;
      if (publicBooking !== undefined)
        overrides.publicBookingEnabled = publicBooking;
      if (emailSending !== undefined)
        overrides.emailSendingEnabled = emailSending;
      await runChange({ kind: "override", overrides }, requireBusiness());
      return;
    }
  }
}

main()
  .catch((error) => {
    console.error("\n  Subscription command failed:\n", error);
    process.exitCode = 1;
  })
  .finally(() => {
    void prisma.$disconnect();
  });
