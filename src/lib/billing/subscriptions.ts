import type { SubscriptionStatus } from "@prisma/client";
import { prisma } from "../prisma.ts";
import { isPlanKey, PLAN_KEYS, planForKey, type PlanKey } from "./plans.ts";
import {
  resolveEntitlements,
  SUBSCRIPTION_SELECT,
  type Entitlements,
} from "./entitlements.ts";

/*
 * The only supported way to change what a business is entitled to.
 *
 * Everything here is deliberately free of Next.js, React and request context:
 * it is called today by `scripts/subscription.ts` and is meant to be called
 * tomorrow by an operator console server action, which adds authentication on
 * top and nothing else. See `SUBSCRIPTIONS.md` in this folder.
 *
 * Two rules make it safe to run against a live customer:
 *
 *  1. A plan key is validated against the catalog before it is ever written.
 *     Writing an unknown key would silently resolve back to the demo plan --
 *     a paying customer with public booking and e-mail quietly switched off.
 *  2. Every change writes a `SubscriptionEvent` in the same transaction as the
 *     change itself, so the audit trail cannot drift from reality.
 */

/** Who is making the change, as it will be recorded. */
export type OperatorActor = {
  /** Free-form identity, e.g. "cli:marko" or an operator's e-mail. */
  label: string;
  /** Set when a signed-in user did it; null for CLI and system changes. */
  userId?: string | null;
};

/** Per-business escape hatches. `null` clears an override back to the plan. */
export type SubscriptionOverrides = {
  locationLimit?: number | null;
  workerLimit?: number | null;
  serviceLimit?: number | null;
  appointmentLimit?: number | null;
  publicBookingEnabled?: boolean | null;
  emailSendingEnabled?: boolean | null;
};

export const OVERRIDE_LIMIT_FIELDS = [
  "locationLimit",
  "workerLimit",
  "serviceLimit",
  "appointmentLimit",
] as const;

export const OVERRIDE_FEATURE_FIELDS = [
  "publicBookingEnabled",
  "emailSendingEnabled",
] as const;

/**
 * What an operator can do. Modelled as data rather than as one function per
 * verb so the CLI, and later an HTTP form, can hand the same value straight in.
 */
export type SubscriptionCommand =
  /** Time-boxed evaluation on a real plan. */
  | { kind: "trial"; planKey: string; days: number }
  /** Sold. Full plan capability with no end date unless one is given. */
  | { kind: "activate"; planKey: string; periodEnd?: Date | null }
  /** Payment is late; stays fully operational during the grace period. */
  | { kind: "past-due" }
  /** Frozen by us. Read-only. */
  | { kind: "suspend" }
  /** Ended by the customer. Read-only, data retained. */
  | { kind: "cancel" }
  /** Back to the free self-service tier. */
  | { kind: "demo" }
  /** Adjust one business without inventing a plan for it. */
  | { kind: "override"; overrides: SubscriptionOverrides };

export type SubscriptionView = {
  businessId: string;
  businessSlug: string;
  status: SubscriptionStatus;
  /** Exactly what is stored, which may not be a catalog key. */
  storedPlanKey: string;
  trialEndsAt: Date | null;
  currentPeriodEnd: Date | null;
  activatedAt: Date | null;
  activatedBy: string | null;
  note: string | null;
  overrides: SubscriptionOverrides;
  /** What the business may actually do right now. */
  entitlements: Entitlements;
  /** Data problems worth an operator's attention. Empty when healthy. */
  warnings: string[];
};

export type SubscriptionChange = {
  before: SubscriptionView;
  after: SubscriptionView;
  eventId: string;
};

export type SubscriptionResult<T> =
  { ok: true; value: T } | { ok: false; error: string };

const MAX_TRIAL_DAYS = 365;

function fail(error: string): { ok: false; error: string } {
  return { ok: false, error };
}

/** Validates the plan key at the only point where one is written. */
function parsePlanKey(value: string): SubscriptionResult<PlanKey> {
  const key = value.trim();
  if (!isPlanKey(key)) {
    return fail(
      `Unknown plan "${value}". Known plans: ${PLAN_KEYS.join(", ")}.`,
    );
  }
  return { ok: true, value: key };
}

function parseTrialDays(days: number): SubscriptionResult<number> {
  if (!Number.isInteger(days) || days < 1 || days > MAX_TRIAL_DAYS) {
    return fail(
      `Trial length must be a whole number of days, 1-${MAX_TRIAL_DAYS}.`,
    );
  }
  return { ok: true, value: days };
}

function parseOverrides(
  overrides: SubscriptionOverrides,
): SubscriptionResult<SubscriptionOverrides> {
  const clean: SubscriptionOverrides = {};
  for (const field of OVERRIDE_LIMIT_FIELDS) {
    const value = overrides[field];
    if (value === undefined) continue;
    if (value !== null && (!Number.isInteger(value) || value < 0)) {
      return fail(
        `${field} must be a non-negative whole number, or null to clear it.`,
      );
    }
    clean[field] = value;
  }
  for (const field of OVERRIDE_FEATURE_FIELDS) {
    const value = overrides[field];
    if (value === undefined) continue;
    if (value !== null && typeof value !== "boolean") {
      return fail(`${field} must be true, false, or null to clear it.`);
    }
    clean[field] = value;
  }
  if (Object.keys(clean).length === 0) {
    return fail("No overrides given; nothing to change.");
  }
  return { ok: true, value: clean };
}

const SUBSCRIPTION_VIEW_SELECT = {
  ...SUBSCRIPTION_SELECT,
  currentPeriodEnd: true,
  activatedAt: true,
  activatedBy: true,
  note: true,
} as const;

type BusinessWithSubscription = {
  id: string;
  slug: string;
  subscription: {
    planKey: string;
    status: SubscriptionStatus;
    locationLimit: number | null;
    workerLimit: number | null;
    serviceLimit: number | null;
    appointmentLimit: number | null;
    publicBookingEnabled: boolean | null;
    emailSendingEnabled: boolean | null;
    trialEndsAt: Date | null;
    currentPeriodEnd: Date | null;
    activatedAt: Date | null;
    activatedBy: string | null;
    note: string | null;
  } | null;
};

function toView(
  business: BusinessWithSubscription,
  now: Date = new Date(),
): SubscriptionView {
  const subscription = business.subscription;
  const entitlements = resolveEntitlements(subscription, now);
  const warnings: string[] = [];

  if (!subscription) {
    warnings.push(
      "No subscription row: the business is locked to demo until one is written.",
    );
  } else if (!isPlanKey(subscription.planKey)) {
    warnings.push(
      `Stored plan "${subscription.planKey}" is not in the catalog, so entitlements fall back to the demo plan.`,
    );
  }

  if (
    subscription?.status === "TRIAL" &&
    (!subscription.trialEndsAt ||
      subscription.trialEndsAt.getTime() <= now.getTime())
  ) {
    warnings.push("Trial has lapsed; the business is running as a demo.");
  }

  return {
    businessId: business.id,
    businessSlug: business.slug,
    status: subscription?.status ?? "DEMO",
    storedPlanKey: subscription?.planKey ?? "demo",
    trialEndsAt: subscription?.trialEndsAt ?? null,
    currentPeriodEnd: subscription?.currentPeriodEnd ?? null,
    activatedAt: subscription?.activatedAt ?? null,
    activatedBy: subscription?.activatedBy ?? null,
    note: subscription?.note ?? null,
    overrides: {
      locationLimit: subscription?.locationLimit ?? null,
      workerLimit: subscription?.workerLimit ?? null,
      serviceLimit: subscription?.serviceLimit ?? null,
      appointmentLimit: subscription?.appointmentLimit ?? null,
      publicBookingEnabled: subscription?.publicBookingEnabled ?? null,
      emailSendingEnabled: subscription?.emailSendingEnabled ?? null,
    },
    entitlements,
    warnings,
  };
}

/** Accepts a slug or an id, so operators can paste whichever they have. */
async function findBusiness(
  ref: string,
): Promise<SubscriptionResult<BusinessWithSubscription>> {
  const value = ref.trim();
  if (!value) return fail("Give a business slug or id.");

  const business = await prisma.business.findFirst({
    where: { OR: [{ slug: value }, { id: value }] },
    select: {
      id: true,
      slug: true,
      subscription: { select: SUBSCRIPTION_VIEW_SELECT },
    },
  });
  if (!business) return fail(`No business matches "${ref}".`);
  return { ok: true, value: business };
}

export async function getSubscription(
  ref: string,
): Promise<SubscriptionResult<SubscriptionView>> {
  const found = await findBusiness(ref);
  return found.ok ? { ok: true, value: toView(found.value) } : found;
}

export async function listSubscriptions(options?: {
  status?: SubscriptionStatus;
}): Promise<SubscriptionView[]> {
  const businesses = await prisma.business.findMany({
    where: options?.status ? { subscription: { status: options.status } } : {},
    orderBy: { slug: "asc" },
    select: {
      id: true,
      slug: true,
      subscription: { select: SUBSCRIPTION_VIEW_SELECT },
    },
  });
  const now = new Date();
  return businesses.map((business) => toView(business, now));
}

export type SubscriptionEventView = {
  at: Date;
  actorLabel: string;
  command: string;
  fromStatus: SubscriptionStatus | null;
  toStatus: SubscriptionStatus;
  fromPlanKey: string | null;
  toPlanKey: string;
  note: string | null;
};

export async function getSubscriptionHistory(
  ref: string,
  limit = 20,
): Promise<SubscriptionResult<SubscriptionEventView[]>> {
  const found = await findBusiness(ref);
  if (!found.ok) return found;

  const events = await prisma.subscriptionEvent.findMany({
    where: { businessId: found.value.id },
    orderBy: { at: "desc" },
    take: limit,
    select: {
      at: true,
      actorLabel: true,
      command: true,
      fromStatus: true,
      toStatus: true,
      fromPlanKey: true,
      toPlanKey: true,
      note: true,
    },
  });
  return { ok: true, value: events };
}

/** The column changes a command implies, once it has been validated. */
type SubscriptionPatch = {
  status: SubscriptionStatus;
  planKey: string;
  trialEndsAt?: Date | null;
  currentPeriodEnd?: Date | null;
  activatedAt?: Date | null;
  activatedBy?: string | null;
  overrides?: SubscriptionOverrides;
};

function buildPatch(
  command: SubscriptionCommand,
  current: SubscriptionView,
  actor: OperatorActor,
  now: Date,
): SubscriptionResult<SubscriptionPatch> {
  switch (command.kind) {
    case "trial": {
      const plan = parsePlanKey(command.planKey);
      if (!plan.ok) return plan;
      const days = parseTrialDays(command.days);
      if (!days.ok) return days;
      if (plan.value === "demo") {
        return fail(
          'A trial on the "demo" plan grants nothing. Pick a paid plan to trial.',
        );
      }
      return {
        ok: true,
        value: {
          status: "TRIAL",
          planKey: plan.value,
          trialEndsAt: new Date(
            now.getTime() + days.value * 24 * 60 * 60 * 1000,
          ),
        },
      };
    }
    case "activate": {
      const plan = parsePlanKey(command.planKey);
      if (!plan.ok) return plan;
      if (plan.value === "demo") {
        return fail(
          'Activating on "demo" would leave public booking and e-mail off. Use the `demo` command if that is the intent.',
        );
      }
      return {
        ok: true,
        value: {
          status: "ACTIVE",
          planKey: plan.value,
          // A converted trial has no end date left to run.
          trialEndsAt: null,
          currentPeriodEnd: command.periodEnd ?? null,
          activatedAt: now,
          activatedBy: actor.label,
        },
      };
    }
    case "past-due":
      if (!current.entitlements.isPaid) {
        return fail(
          "Only an activated subscription can fall past due; activate it first.",
        );
      }
      return {
        ok: true,
        value: { status: "PAST_DUE", planKey: current.storedPlanKey },
      };
    case "suspend":
      return {
        ok: true,
        value: { status: "SUSPENDED", planKey: current.storedPlanKey },
      };
    case "cancel":
      return {
        ok: true,
        value: { status: "CANCELED", planKey: current.storedPlanKey },
      };
    case "demo":
      return {
        ok: true,
        value: {
          status: "DEMO",
          planKey: "demo",
          trialEndsAt: null,
          currentPeriodEnd: null,
        },
      };
    case "override": {
      const overrides = parseOverrides(command.overrides);
      if (!overrides.ok) return overrides;
      return {
        ok: true,
        value: {
          status: current.status,
          planKey: current.storedPlanKey,
          overrides: overrides.value,
        },
      };
    }
  }
}

/**
 * Applies one command and records it, atomically.
 *
 * The subscription row is upserted rather than updated: a business created
 * before subscriptions existed has no row, and refusing to serve it would be a
 * worse outcome than healing it on first write.
 */
export async function applySubscriptionChange(input: {
  business: string;
  command: SubscriptionCommand;
  actor: OperatorActor;
  note?: string | null;
  now?: Date;
}): Promise<SubscriptionResult<SubscriptionChange>> {
  const now = input.now ?? new Date();

  const found = await findBusiness(input.business);
  if (!found.ok) return found;
  const before = toView(found.value, now);

  const patch = buildPatch(input.command, before, input.actor, now);
  if (!patch.ok) return patch;

  // A blank note is the same as no note; never store an empty string.
  const trimmedNote = input.note?.trim() ?? "";
  const note = trimmedNote.length > 0 ? trimmedNote : null;
  const { overrides, ...columns } = patch.value;

  const updated = await prisma.$transaction(async (tx) => {
    const subscription = await tx.subscription.upsert({
      where: { businessId: found.value.id },
      create: {
        businessId: found.value.id,
        ...columns,
        ...overrides,
        note,
      },
      update: {
        ...columns,
        ...overrides,
        ...(note === null ? {} : { note }),
      },
      select: SUBSCRIPTION_VIEW_SELECT,
    });

    const event = await tx.subscriptionEvent.create({
      data: {
        businessId: found.value.id,
        actorLabel: input.actor.label,
        actorUserId: input.actor.userId ?? null,
        command: input.command.kind,
        fromStatus: found.value.subscription ? before.status : null,
        toStatus: subscription.status,
        fromPlanKey: found.value.subscription ? before.storedPlanKey : null,
        toPlanKey: subscription.planKey,
        note,
        at: now,
      },
      select: { id: true },
    });

    return { subscription, eventId: event.id };
  });

  return {
    ok: true,
    value: {
      before,
      after: toView(
        {
          id: found.value.id,
          slug: found.value.slug,
          subscription: updated.subscription,
        },
        now,
      ),
      eventId: updated.eventId,
    },
  };
}

/** Plan catalog as data, for CLI help text and the future operator console. */
export function planCatalog() {
  return PLAN_KEYS.map((key) => planForKey(key));
}
