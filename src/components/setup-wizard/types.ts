import type { BrandIdentity } from "~/lib/branding/identity";
import type { SetupStepStatus } from "~/lib/setup-wizard/status";
import type { SetupWizardState } from "~/lib/setup-wizard/state";

export type WizardOpeningHour = {
  dayOfWeek: number;
  opensAt: string;
  closesAt: string;
  isClosed: boolean;
};

export type WizardService = {
  id: number;
  name: string;
  duration: number;
  price: number;
};

export type WizardWorker = {
  id: number;
  name: string;
  email: string | null;
  image: string | null;
  /** Whether this worker is the signed-in user, so the guide can say "vi". */
  isSelf: boolean;
  /**
   * The worker's existing service links. Any per-worker duration or price
   * override rides along so the guide's simple on/off list can save through
   * the full endpoint without quietly discarding them.
   */
  services: {
    serviceId: number;
    customDuration: number | null;
    customPrice: number | null;
  }[];
  /**
   * The worker's weekly shift at this location, as seven open/closed rows.
   * Derived from their `WEEKLY` shifts so the guide can show the same control
   * it uses for the location's hours.
   */
  week: WizardOpeningHour[];
  shiftCount: number;
  /**
   * True when the real schedule cannot be expressed by seven rows -- repeating
   * every other week, date-limited, or two shifts in one day. The guide then
   * refuses to touch it and sends the owner to the planner instead of
   * flattening work somebody has already done.
   */
  hasAdvancedSchedule: boolean;
};

export type WizardProfile = {
  businessName: string;
  businessType: string;
  contactEmail: string;
  contactPhone: string;
  address: string;
  currency: string;
  legalName: string;
  oib: string;
  vatId: string;
  registeredAddress: string;
  billingAddress: string;
};

/**
 * Every field `businessSettingsSchema` demands except the two the working-hours
 * step edits. The step spreads this in so it can save through the same endpoint
 * the settings page uses without inventing a second, laxer contract.
 */
export type WizardSchedulingBase = Record<string, unknown>;

export type WizardData = {
  businessName: string;
  currency: string;
  location: {
    id: string;
    name: string;
    slug: string;
    publicBookingEnabled: boolean;
  };
  /**
   * Every field `locationSchema` demands, so the last step can switch public
   * booking on through the same endpoint the Lokacije page uses without
   * blanking the address somebody typed during registration.
   */
  locationBase: Record<string, unknown>;
  /** Public booking path; the origin is read from the browser. */
  bookingPath: string;
  openingHours: WizardOpeningHour[];
  schedulingBase: WizardSchedulingBase;
  services: WizardService[];
  workers: WizardWorker[];
  /** False once the signed-in user already has a worker profile here. */
  canAddSelf: boolean;
  profile: WizardProfile;
  identity: BrandIdentity;
};

export type SetupWizardProps = {
  data: WizardData;
  steps: SetupStepStatus[];
  state: SetupWizardState;
  /** `/admin/{business}/{location}` prefix for "where this lives later" links. */
  adminBase: string;
  /**
   * False when the guide has been finished or closed. The page is still
   * reachable — the settings toggle links straight to it — so it says so and
   * offers to put it back in the menu rather than pretending nothing changed.
   */
  active: boolean;
};

/** What every step panel receives from the wizard shell. */
export type WizardStepProps = {
  data: WizardData;
  /** Whether this step's work is already finished, measured server-side. */
  done: boolean;
  /** Call after a successful save so the server recomputes what is done. */
  onSaved: () => void;
  adminBase: string;
};
