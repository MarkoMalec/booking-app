import { z } from "zod";
import { isSetupStepId, SETUP_STEP_IDS, type SetupStepId } from "./steps.ts";

/**
 * What the guide remembers about a business, stored as one JSON column on
 * `BusinessSettings`.
 *
 * Deliberately tiny: progress itself is never stored, because it is derived
 * from the actual data (`status.ts`). Anything cached here would go stale the
 * moment an owner adds a service from the normal settings page instead of from
 * the guide.
 */
export const setupWizardStateSchema = z
  .object({
    /** Set when the owner closed the guide without finishing it. */
    dismissedAt: z.string().datetime().nullable().default(null),
    /** Set when "Završi" was pressed on the last step. */
    completedAt: z.string().datetime().nullable().default(null),
    /** Steps the owner deliberately passed over. */
    skippedSteps: z
      .array(z.enum(SETUP_STEP_IDS))
      .max(SETUP_STEP_IDS.length)
      .default([]),
    /** Where to resume. */
    lastStepId: z.enum(SETUP_STEP_IDS).nullable().default(null),
  })
  .strict();

export type SetupWizardState = z.infer<typeof setupWizardStateSchema>;

export const EMPTY_SETUP_WIZARD_STATE: SetupWizardState = {
  dismissedAt: null,
  completedAt: null,
  skippedSteps: [],
  lastStepId: null,
};

/**
 * Reads the stored column.
 *
 * NULL — a business that has never touched the guide — and anything that no
 * longer parses both fall back to the empty state, i.e. the guide is on. A
 * setup guide that fails open is a mild annoyance; one that fails closed
 * silently strands the very people it exists for.
 */
export function setupWizardStateFrom(value: unknown): SetupWizardState {
  const parsed = setupWizardStateSchema.safeParse(value);
  if (parsed.success) return parsed.data;
  // Renamed or removed step ids must not wedge the whole state; keep whatever
  // still makes sense and drop the rest.
  if (value && typeof value === "object" && !Array.isArray(value)) {
    const raw = value as Record<string, unknown>;
    return {
      dismissedAt: isoOrNull(raw.dismissedAt),
      completedAt: isoOrNull(raw.completedAt),
      skippedSteps: Array.isArray(raw.skippedSteps)
        ? raw.skippedSteps.filter(
            (entry): entry is SetupStepId =>
              typeof entry === "string" && isSetupStepId(entry),
          )
        : [],
      lastStepId:
        typeof raw.lastStepId === "string" && isSetupStepId(raw.lastStepId)
          ? raw.lastStepId
          : null,
    };
  }
  return EMPTY_SETUP_WIZARD_STATE;
}

function isoOrNull(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/**
 * Whether the guide belongs in the sidebar.
 *
 * Finishing and closing are the same outcome on purpose — the owner asked for
 * it to go away — and the settings toggle is what brings it back, by clearing
 * both marks at once.
 */
export function isSetupWizardActive(state: SetupWizardState): boolean {
  return state.dismissedAt === null && state.completedAt === null;
}

/** The actions the guide can take on its own state. */
export const setupWizardActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("skip"), stepId: z.enum(SETUP_STEP_IDS) }),
  z.object({ action: z.literal("unskip"), stepId: z.enum(SETUP_STEP_IDS) }),
  z.object({ action: z.literal("progress"), stepId: z.enum(SETUP_STEP_IDS) }),
  z.object({ action: z.literal("dismiss") }),
  z.object({ action: z.literal("complete") }),
  z.object({ action: z.literal("reopen") }),
]);

export type SetupWizardAction = z.infer<typeof setupWizardActionSchema>;

export function applySetupWizardAction(
  state: SetupWizardState,
  action: SetupWizardAction,
  now = new Date(),
): SetupWizardState {
  const at = now.toISOString();
  switch (action.action) {
    case "skip":
      return {
        ...state,
        skippedSteps: state.skippedSteps.includes(action.stepId)
          ? state.skippedSteps
          : [...state.skippedSteps, action.stepId],
      };
    case "unskip":
      return {
        ...state,
        skippedSteps: state.skippedSteps.filter((id) => id !== action.stepId),
      };
    case "progress":
      return { ...state, lastStepId: action.stepId };
    case "dismiss":
      return { ...state, dismissedAt: at };
    case "complete":
      return {
        ...state,
        completedAt: state.completedAt ?? at,
        dismissedAt: null,
      };
    // Turning the guide back on clears both marks; a half-cleared state would
    // leave the sidebar entry hidden with no way to reach it again.
    case "reopen":
      return { ...state, dismissedAt: null, completedAt: null };
  }
}
