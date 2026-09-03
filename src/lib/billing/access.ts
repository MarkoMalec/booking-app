import { cache } from "react";
import { prisma } from "../prisma.ts";
import {
  resolveEntitlements,
  SUBSCRIPTION_SELECT,
  type Entitlements,
} from "./entitlements.ts";

/**
 * Entitlement lookup and cap enforcement.
 *
 * `getBusinessEntitlements` is request-cached, so the many call sites that need
 * to know whether a business is a demo cost one query per request.
 */
export const getBusinessEntitlements = cache(
  async (businessId: string): Promise<Entitlements> => {
    const subscription = await prisma.subscription.findUnique({
      where: { businessId },
      select: SUBSCRIPTION_SELECT,
    });
    return resolveEntitlements(subscription);
  },
);

export type LimitKind = "locations" | "workers" | "services" | "appointments";

const LIMIT_MESSAGES: Record<LimitKind, (limit: number) => string> = {
  locations: (limit) =>
    `Demo račun podržava najviše ${limit} ${limit === 1 ? "lokaciju" : "lokacije"}. Aktivirajte pretplatu za više.`,
  workers: (limit) =>
    `Demo račun podržava najviše ${limit} ${limit === 1 ? "djelatnika" : "djelatnika"}. Aktivirajte pretplatu za više.`,
  services: (limit) =>
    `Demo račun podržava najviše ${limit} usluga. Aktivirajte pretplatu za više.`,
  appointments: (limit) =>
    `Demo račun podržava najviše ${limit} termina. Aktivirajte pretplatu za nastavak rada.`,
};

async function currentCount(
  businessId: string,
  kind: LimitKind,
): Promise<number> {
  switch (kind) {
    case "locations":
      return prisma.location.count({
        where: { businessId, status: "ACTIVE" },
      });
    case "workers":
      return prisma.worker.count({ where: { businessId, status: "ACTIVE" } });
    case "services":
      return prisma.service.count({
        where: { businessId, archivedAt: null },
      });
    case "appointments":
      return prisma.appointment.count({ where: { businessId } });
  }
}

export type LimitCheck =
  | { ok: true }
  | {
      ok: false;
      kind: LimitKind;
      limit: number;
      used: number;
      message: string;
    };

/**
 * Checks whether one more record of `kind` fits inside the business' plan.
 * Callers must run this immediately before creating the record.
 */
export async function checkLimit(
  businessId: string,
  kind: LimitKind,
  additional = 1,
): Promise<LimitCheck> {
  const entitlements = await getBusinessEntitlements(businessId);
  const limit = entitlements.limits[kind];
  if (limit === null) return { ok: true };

  const used = await currentCount(businessId, kind);
  if (used + additional <= limit) return { ok: true };

  return {
    ok: false,
    kind,
    limit,
    used,
    message: LIMIT_MESSAGES[kind](limit),
  };
}

/** Snapshot of every cap and its current usage, for the dashboard banner. */
export async function getUsageSummary(businessId: string) {
  const entitlements = await getBusinessEntitlements(businessId);
  const kinds: LimitKind[] = [
    "locations",
    "workers",
    "services",
    "appointments",
  ];
  const counts = await Promise.all(
    kinds.map(async (kind) =>
      entitlements.limits[kind] === null
        ? null
        : await currentCount(businessId, kind),
    ),
  );
  return {
    entitlements,
    usage: Object.fromEntries(
      kinds.map((kind, index) => [
        kind,
        { used: counts[index], limit: entitlements.limits[kind] },
      ]),
    ) as Record<LimitKind, { used: number | null; limit: number | null }>,
  };
}
