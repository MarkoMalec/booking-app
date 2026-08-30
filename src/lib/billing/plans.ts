/**
 * Plan catalog.
 *
 * Plans live in code, not in the database, because they change with pricing
 * decisions rather than with customer data. A `Subscription` row only stores
 * which `planKey` applies plus any per-business overrides, so re-pricing is a
 * code change and moving one customer is a single column update.
 *
 * The shape below deliberately supports both pricing models that are planned:
 *
 *  - tiered packages (each `Plan` carries its own limits and features), and
 *  - base price + per-location add-on (`pricePerExtraLocation`, combined with
 *    a per-subscription `locationLimit` override).
 *
 * Prices are informational for now: nothing charges money yet.
 */

export type PlanKey = "demo" | "starter" | "standard" | "pro";

/** `null` means unlimited. */
export type PlanLimits = {
  locations: number | null;
  workers: number | null;
  services: number | null;
  /** Rolling total of appointments the business may hold, all time. */
  appointments: number | null;
};

export type PlanFeatures = {
  /** Clients may submit bookings through the public page / embed / API. */
  publicBooking: boolean;
  /** Transactional e-mail (confirmations, changes, cancellations, reminders). */
  emailSending: boolean;
  /** Clients may join a waiting list and be offered slots that free up. */
  waitlist: boolean;
};

export type Plan = {
  key: PlanKey;
  /** Customer-facing name. */
  name: string;
  description: string;
  /** Monthly price in EUR. `0` for the free demo. */
  pricePerMonth: number;
  /** Reserved for the base-price + per-location model. */
  pricePerExtraLocation: number | null;
  limits: PlanLimits;
  features: PlanFeatures;
};

const UNLIMITED: PlanLimits = {
  locations: null,
  workers: null,
  services: null,
  appointments: null,
};

export const PLANS: Record<PlanKey, Plan> = {
  demo: {
    key: "demo",
    name: "Demo",
    description:
      "Besplatan prikaz svih mogućnosti. Javne rezervacije i e-mail obavijesti su isključeni.",
    pricePerMonth: 0,
    pricePerExtraLocation: null,
    limits: {
      locations: 2,
      workers: 5,
      services: 25,
      appointments: 100,
    },
    features: {
      publicBooking: false,
      emailSending: false,
      waitlist: false,
    },
  },
  starter: {
    key: "starter",
    name: "Starter",
    description: "Jedna lokacija, mali tim.",
    pricePerMonth: 25,
    pricePerExtraLocation: null,
    limits: { locations: 1, workers: 5, services: null, appointments: null },
    features: { publicBooking: true, emailSending: true, waitlist: true },
  },
  standard: {
    key: "standard",
    name: "Standard",
    description: "Više lokacija i veći tim.",
    pricePerMonth: 50,
    pricePerExtraLocation: null,
    limits: { locations: 3, workers: 20, services: null, appointments: null },
    features: { publicBooking: true, emailSending: true, waitlist: true },
  },
  pro: {
    key: "pro",
    name: "Pro",
    description: "Bez ograničenja.",
    pricePerMonth: 70,
    pricePerExtraLocation: null,
    limits: UNLIMITED,
    features: { publicBooking: true, emailSending: true, waitlist: true },
  },
};

export const DEFAULT_PLAN_KEY: PlanKey = "demo";

/** Catalog order, for operator tooling and help text. */
export const PLAN_KEYS = Object.keys(PLANS) as PlanKey[];

export function isPlanKey(value: string): value is PlanKey {
  return Object.prototype.hasOwnProperty.call(PLANS, value);
}

/** Falls back to the demo plan so an unknown key can never widen access. */
export function planForKey(key: string | null | undefined): Plan {
  return key && isPlanKey(key) ? PLANS[key] : PLANS[DEFAULT_PLAN_KEY];
}
