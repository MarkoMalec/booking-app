import type { AppointmentStatus } from "@prisma/client";

/**
 * The overview page contract.
 *
 * Kept apart from the loader so a card can state what it renders without
 * reaching through a module that opens a database connection.
 */

export type AttentionTone = "urgent" | "warning" | "info";

export type AttentionIcon =
  | "pending"
  | "offer"
  | "waiting"
  | "transfer"
  | "absence"
  | "unreachable"
  | "noShow";

export type AttentionItem = {
  id: string;
  tone: AttentionTone;
  icon: AttentionIcon;
  count: number;
  title: string;
  detail: string;
  href: string;
  actionLabel: string;
};

export type OverviewVisit = {
  id: string;
  clientName: string;
  phone: string;
  hasEmail: boolean;
  serviceNames: string[];
  workerNames: string[];
  startTime: string;
  endTime: string;
  status: AppointmentStatus;
  price: number;
  locationId: string;
  locationName: string;
};

export type OverviewTeamMember = {
  workerId: number;
  name: string;
  image: string | null;
  color: string | null;
  /** Null when this location keeps no roster for the day, or across locations. */
  shiftLabel: string | null;
  rosteredMinutes: number | null;
  bookedMinutes: number;
  visits: number;
  nextStart: string | null;
  absenceLabel: string | null;
  href: string;
};

export type OverviewLoadDay = {
  date: string;
  weekday: string;
  dayLabel: string;
  visits: number;
  isToday: boolean;
  isWeekend: boolean;
};

export type OverviewLocationRow = {
  id: string;
  name: string;
  href: string;
  visits: number;
  remaining: number;
  revenue: number;
  waitlistOpen: number;
};

export type OverviewAutomation = {
  remindersSentToday: number;
  remindersQueued: number;
  onlineBookingsToday: number;
  offersSentToday: number;
  waitlistFilled30d: number;
  newClients7d: number;
  reminderEnabled: boolean;
  reminderLead: string;
  confirmationEnabled: boolean;
  waitlistEnabled: boolean | null;
  waitlistModeLabel: string | null;
  emailSettingsHref: string;
  waitlistSettingsHref: string;
};

export type DashboardOverview = {
  timezone: string;
  currency: string;
  now: string;
  todayDate: string;
  base: string;
  scopeName: string;
  isAllLocations: boolean;
  /** A worker who only ever sees their own column gets the personal wording. */
  isPersonalView: boolean;
  can: {
    viewAllAppointments: boolean;
    viewWaitlist: boolean;
    viewSchedules: boolean;
    viewClients: boolean;
    viewWorkers: boolean;
    manageServices: boolean;
    approveTransfers: boolean;
  };
  today: {
    visits: number;
    remaining: number;
    completed: number;
    cancelled: number;
    noShow: number;
    revenue: number;
    bookedMinutes: number;
    rosteredMinutes: number | null;
    occupancy: number | null;
    lastWeekVisits: number;
    tomorrowVisits: number;
    isClosed: boolean;
    openingLabel: string | null;
  };
  /** What is still ahead today, or the next days when today is done. */
  agenda: OverviewVisit[];
  agendaIsToday: boolean;
  attention: AttentionItem[];
  automation: OverviewAutomation;
  team: OverviewTeamMember[];
  load: OverviewLoadDay[];
  locations: OverviewLocationRow[];
};
