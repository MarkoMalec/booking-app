import type {
  WaitlistEntryStatus,
  WaitlistSource,
} from "@prisma/client";

/** One row of the waiting list, flattened for the client components. */
export type WaitlistRow = {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  note: string | null;
  status: WaitlistEntryStatus;
  source: WaitlistSource;
  priority: number;
  serviceNames: string[];
  workerName: string | null;
  earliestDate: string;
  latestDate: string;
  daysOfWeek: number[];
  earliestTime: string | null;
  latestTime: string | null;
  notifiedCount: number;
  lastNotifiedAt: string | null;
  createdAt: string;
  closedReason: string | null;
  pendingOffer: {
    id: string;
    startTime: string;
    expiresAt: string;
    holdsSlot: boolean;
  } | null;
};

export type WaitlistServiceOption = { id: number; name: string };
export type WaitlistWorkerOption = { id: number; name: string };

export const WEEKDAY_OPTIONS = [
  { value: 1, label: "Pon" },
  { value: 2, label: "Uto" },
  { value: 3, label: "Sri" },
  { value: 4, label: "Čet" },
  { value: 5, label: "Pet" },
  { value: 6, label: "Sub" },
  { value: 0, label: "Ned" },
];

export const WEEKDAY_NAMES = [
  "ned",
  "pon",
  "uto",
  "sri",
  "čet",
  "pet",
  "sub",
];

/** "Termin počinje" bounds, phrased the way the request was made. */
export function windowTimeLabel(
  earliestTime: string | null,
  latestTime: string | null,
) {
  if (earliestTime && latestTime) return `${earliestTime}–${latestTime}`;
  if (earliestTime) return `od ${earliestTime}`;
  if (latestTime) return `do ${latestTime}`;
  return "bilo kada";
}

export function formatCalendarDate(value: string) {
  return new Intl.DateTimeFormat("hr-HR", {
    day: "numeric",
    month: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${value}T00:00:00.000Z`));
}

/** "3 dana" / "danas" — how long this person has been waiting. */
export function waitingLabel(createdAt: string, now = Date.now()) {
  const days = Math.floor(
    (now - new Date(createdAt).getTime()) / (24 * 60 * 60_000),
  );
  if (days <= 0) return "danas";
  if (days === 1) return "1 dan";
  return `${days} dana`;
}
