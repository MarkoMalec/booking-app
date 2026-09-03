import "server-only";
import { cache } from "react";
import { hasPermission } from "~/lib/authorization/check";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import type {
  DashboardContext,
  DashboardLocation,
} from "~/lib/location/context";
import { prisma } from "~/lib/prisma";
import {
  isSetupWizardActive,
  setupWizardStateFrom,
  type SetupWizardState,
} from "./state.ts";
import {
  SETUP_STEPS,
  SETUP_TASK_STEPS,
  type SetupStep,
  type SetupStepId,
} from "./steps.ts";

/**
 * Progress is *measured*, never stored.
 *
 * An owner who adds their first service from the normal settings page has done
 * the step, and the guide has to agree with them the next time it is opened.
 * So every "done" below is a question asked of the real data.
 */

export type SetupStepStatus = {
  id: SetupStepId;
  done: boolean;
  /** Deliberately passed over. Only ever true for recommended steps. */
  skipped: boolean;
};

export type SetupWizardSummary = {
  /** Whether the guide belongs in the sidebar for this user. */
  active: boolean;
  state: SetupWizardState;
  steps: SetupStepStatus[];
  /** Required steps still open — what the sidebar badge counts. */
  requiredRemaining: number;
  /** Tasks resolved (done or skipped) out of every task. */
  resolvedTasks: number;
  totalTasks: number;
};

/**
 * The guide sets up one location at a time, so "Sve lokacije" has no meaningful
 * answer for opening hours or shifts. It falls back to the first location the
 * user can see, which for the brand-new business this exists for is the only
 * one there is.
 */
export function setupWizardLocation(
  context: DashboardContext,
): DashboardLocation | null {
  return context.activeLocation ?? context.locations[0] ?? null;
}

/**
 * Setting a business up is the owner's job: the guide walks through business
 * settings, the service catalogue and the team, and a receptionist can do none
 * of that. Showing it to them would be a menu entry full of locked pages.
 */
export function canUseSetupWizard(context: DashboardContext): boolean {
  return hasPermission(context.actor, PERMISSIONS.BUSINESS_SETTINGS_MANAGE, {
    businessId: context.business.id,
  });
}

type Facts = {
  openDays: number;
  serviceCount: number;
  workerCount: number;
  workersWithoutServices: number;
  workersWithoutShifts: number;
  hasContact: boolean;
  hasIdentity: boolean;
  publicBookingEnabled: boolean;
};

const NO_LOCATION_FACTS: Facts = {
  openDays: 0,
  serviceCount: 0,
  workerCount: 0,
  workersWithoutServices: 0,
  workersWithoutShifts: 0,
  hasContact: false,
  hasIdentity: false,
  publicBookingEnabled: false,
};

/** Workers who actually staff this location right now. */
export function activeWorkerWhere(businessId: string, locationId: string) {
  const now = new Date();
  return {
    businessId,
    status: "ACTIVE" as const,
    locationAssignments: {
      some: {
        locationId,
        startsAt: { lte: now },
        OR: [{ endsAt: null }, { endsAt: { gt: now } }],
      },
    },
  };
}

async function loadFacts(
  businessId: string,
  location: DashboardLocation | null,
): Promise<Facts> {
  if (!location) return NO_LOCATION_FACTS;

  const [openDays, serviceCount, workers, settings, locationRow] =
    await Promise.all([
      prisma.locationOpeningHour.count({
        where: { locationId: location.id, isClosed: false },
      }),
      prisma.service.count({ where: { businessId, archivedAt: null } }),
      prisma.worker.findMany({
        where: activeWorkerWhere(businessId, location.id),
        select: {
          id: true,
          _count: {
            select: {
              services: true,
              shifts: { where: { locationId: location.id } },
            },
          },
        },
      }),
      prisma.businessSettings.findUnique({
        where: { businessId },
        select: {
          contactEmail: true,
          contactPhone: true,
          brandColors: true,
          brandLogoUrl: true,
        },
      }),
      prisma.location.findUnique({
        where: { id: location.id },
        select: { publicBookingEnabled: true },
      }),
    ]);

  return {
    openDays,
    serviceCount,
    workerCount: workers.length,
    workersWithoutServices: workers.filter(
      (worker) => worker._count.services === 0,
    ).length,
    workersWithoutShifts: workers.filter((worker) => worker._count.shifts === 0)
      .length,
    hasContact: Boolean(settings?.contactEmail?.trim()),
    hasIdentity: Boolean(settings?.brandColors ?? settings?.brandLogoUrl),
    publicBookingEnabled: locationRow?.publicBookingEnabled ?? false,
  };
}

/**
 * Whether one step's work is finished, given the facts above.
 *
 * Kept as a single function so the rule for a step is written exactly once and
 * the page, the sidebar badge and the finish button can never disagree.
 */
export function isStepDone(step: SetupStep, facts: Facts): boolean {
  switch (step.id) {
    case "dobrodoslica":
      return true;
    case "radno-vrijeme":
      return facts.openDays > 0;
    case "usluge":
      return facts.serviceCount > 0;
    case "djelatnici":
      return facts.workerCount > 0;
    // Both of these are "every worker", not "some worker": one member of the
    // team with no services or no shift is a person clients can never book.
    case "usluge-djelatnika":
      return facts.workerCount > 0 && facts.workersWithoutServices === 0;
    case "smjene":
      return facts.workerCount > 0 && facts.workersWithoutShifts === 0;
    case "kontakt":
      return facts.hasContact;
    case "izgled":
      return facts.hasIdentity;
    case "objava":
      return facts.publicBookingEnabled;
  }
}

function summarize(state: SetupWizardState, facts: Facts): SetupWizardSummary {
  const steps = SETUP_STEPS.map((step) => ({
    id: step.id,
    done: isStepDone(step, facts),
    skipped: state.skippedSteps.includes(step.id),
  }));
  const byId = new Map(steps.map((entry) => [entry.id, entry]));
  const resolved = (step: SetupStep) => {
    const entry = byId.get(step.id);
    return Boolean(entry?.done ?? false) || Boolean(entry?.skipped ?? false);
  };

  return {
    active: isSetupWizardActive(state),
    state,
    steps,
    requiredRemaining: SETUP_STEPS.filter(
      (step) => step.kind === "REQUIRED" && !resolved(step),
    ).length,
    resolvedTasks: SETUP_TASK_STEPS.filter(resolved).length,
    totalTasks: SETUP_TASK_STEPS.length,
  };
}

/**
 * Cached per request: the sidebar and the guide page both ask for this on the
 * same render, and neither should pay for the other's queries.
 */
export const getSetupWizardSummary = cache(
  async (context: DashboardContext): Promise<SetupWizardSummary | null> => {
    if (!canUseSetupWizard(context)) return null;

    const settings = await prisma.businessSettings.findUnique({
      where: { businessId: context.business.id },
      select: { setupWizard: true },
    });
    const state = setupWizardStateFrom(settings?.setupWizard);
    // Every dashboard page renders the sidebar, and for a business that
    // finished the guide months ago the answer never changes. Measuring the
    // steps would put five queries on every one of those page loads to
    // produce a badge nobody is going to see.
    if (!isSetupWizardActive(state)) {
      return {
        active: false,
        state,
        steps: SETUP_STEPS.map((step) => ({
          id: step.id,
          done: false,
          skipped: state.skippedSteps.includes(step.id),
        })),
        requiredRemaining: 0,
        resolvedTasks: 0,
        totalTasks: SETUP_TASK_STEPS.length,
      };
    }

    const facts = await loadFacts(
      context.business.id,
      setupWizardLocation(context),
    );
    return summarize(state, facts);
  },
);

/**
 * The measured summary, whether or not the guide is switched on.
 *
 * The guide page itself always needs real progress: it is reachable from the
 * settings toggle even while dismissed, and showing every step as unfinished
 * there would be a lie.
 */
export const getSetupWizardBoard = cache(
  async (context: DashboardContext): Promise<SetupWizardSummary | null> => {
    if (!canUseSetupWizard(context)) return null;

    const [settings, facts] = await Promise.all([
      prisma.businessSettings.findUnique({
        where: { businessId: context.business.id },
        select: { setupWizard: true },
      }),
      loadFacts(context.business.id, setupWizardLocation(context)),
    ]);
    return summarize(setupWizardStateFrom(settings?.setupWizard), facts);
  },
);

export { SETUP_WIZARD_PATH } from "./paths.ts";
