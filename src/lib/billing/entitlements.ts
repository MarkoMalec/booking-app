import type { Subscription, SubscriptionStatus } from "@prisma/client";
import {
  planForKey,
  type Plan,
  type PlanFeatures,
  type PlanKey,
  type PlanLimits,
} from "./plans.ts";

/**
 * What a business is actually allowed to do right now.
 *
 * Resolved from its `Subscription` row: the plan supplies defaults, the
 * subscription's nullable columns override them, and the status decides whether
 * the workspace is writable at all. A business with no subscription row resolves
 * to a locked-down demo, so a missing row can never grant access.
 */
export type Entitlements = {
  planKey: PlanKey;
  planName: string;
  status: SubscriptionStatus;
  /** Free, self-service workspace: full dashboard, no outward effect. */
  isDemo: boolean;
  /** Paying and operational (includes the past-due grace period). */
  isPaid: boolean;
  /** Frozen: everything is visible, nothing can be modified. */
  isReadOnly: boolean;
  /** Payment is late but the workspace still works. */
  isPastDue: boolean;
  /** Inside a live evaluation window: full plan capabilities, time-boxed. */
  isTrial: boolean;
  /** When the current trial lapses. Null unless `isTrial`. */
  trialEndsAt: Date | null;
  limits: PlanLimits;
  features: PlanFeatures;
};

/** Applied when a business has no subscription row at all. */
export const FALLBACK_STATUS: SubscriptionStatus = "DEMO";

export type SubscriptionSnapshot = Pick<
  Subscription,
  | "planKey"
  | "status"
  | "locationLimit"
  | "workerLimit"
  | "serviceLimit"
  | "appointmentLimit"
  | "publicBookingEnabled"
  | "emailSendingEnabled"
  | "trialEndsAt"
>;

export const SUBSCRIPTION_SELECT = {
  planKey: true,
  status: true,
  locationLimit: true,
  workerLimit: true,
  serviceLimit: true,
  appointmentLimit: true,
  publicBookingEnabled: true,
  emailSendingEnabled: true,
  trialEndsAt: true,
} as const;

/** A read-only status keeps every capability off; nothing outward may happen. */
const READ_ONLY_STATUSES: ReadonlySet<SubscriptionStatus> = new Set([
  "SUSPENDED",
  "CANCELED",
]);

/** Commercially paying. A trial is entitled but is not revenue. */
const PAID_STATUSES: ReadonlySet<SubscriptionStatus> = new Set([
  "ACTIVE",
  "PAST_DUE",
]);

/**
 * Statuses that resolve against the business' real plan rather than the demo
 * plan. A trial buys the plan's capabilities without being a sale, which is the
 * whole point of granting one.
 */
const ENTITLED_STATUSES: ReadonlySet<SubscriptionStatus> = new Set([
  "ACTIVE",
  "PAST_DUE",
  "TRIAL",
]);

function override<T>(value: T | null | undefined, fallback: T): T {
  return value ?? fallback;
}

/**
 * A trial that has run out resolves as DEMO from the moment it lapses, on read.
 * Expiry therefore needs nothing scheduled: no sweep to run, none to miss, and
 * a stored TRIAL row with no end date is treated as already over rather than as
 * an unlimited one.
 */
function effectiveStatus(
  subscription: SubscriptionSnapshot | null | undefined,
  now: Date,
): SubscriptionStatus {
  const stored = subscription?.status ?? FALLBACK_STATUS;
  if (stored !== "TRIAL") return stored;
  const endsAt = subscription?.trialEndsAt;
  return endsAt && endsAt.getTime() > now.getTime() ? "TRIAL" : "DEMO";
}

export function resolveEntitlements(
  subscription: SubscriptionSnapshot | null | undefined,
  now: Date = new Date(),
): Entitlements {
  const status = effectiveStatus(subscription, now);
  const isReadOnly = READ_ONLY_STATUSES.has(status);
  const isPaid = PAID_STATUSES.has(status);
  const isEntitled = ENTITLED_STATUSES.has(status);

  // A demo workspace is always evaluated against the demo plan, whatever plan
  // key happens to be stored, so an unpaid business can never inherit paid
  // limits by having its planKey set ahead of activation.
  const plan: Plan = isEntitled
    ? planForKey(subscription?.planKey)
    : planForKey("demo");

  const limits: PlanLimits = {
    locations: override(subscription?.locationLimit, plan.limits.locations),
    workers: override(subscription?.workerLimit, plan.limits.workers),
    services: override(subscription?.serviceLimit, plan.limits.services),
    appointments: override(
      subscription?.appointmentLimit,
      plan.limits.appointments,
    ),
  };

  const features: PlanFeatures = isReadOnly
    ? { publicBooking: false, emailSending: false, waitlist: false }
    : {
        publicBooking: override(
          subscription?.publicBookingEnabled,
          plan.features.publicBooking,
        ),
        emailSending: override(
          subscription?.emailSendingEnabled,
          plan.features.emailSending,
        ),
        // The waiting list reaches clients only by e-mail, so it can never be
        // entitled where e-mail is not: an offer nobody receives is a slot
        // held for nothing.
        waitlist:
          plan.features.waitlist &&
          override(
            subscription?.emailSendingEnabled,
            plan.features.emailSending,
          ),
      };

  return {
    planKey: plan.key,
    planName: plan.name,
    status,
    isDemo: !isEntitled && !isReadOnly,
    isPaid,
    isReadOnly,
    isPastDue: status === "PAST_DUE",
    isTrial: status === "TRIAL",
    trialEndsAt:
      status === "TRIAL" ? (subscription?.trialEndsAt ?? null) : null,
    limits,
    features,
  };
}

export function isUnlimited(limit: number | null): limit is null {
  return limit === null;
}

/** Human-readable cap for the UI: `null` renders as "neograničeno". */
export function formatLimit(limit: number | null): string {
  return limit === null ? "neograničeno" : String(limit);
}
