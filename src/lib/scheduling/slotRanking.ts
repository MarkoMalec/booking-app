export const ONLINE_BOOKING_SLOT_MODES = [
  "ALL",
  "REDUCE_GAPS",
  "ELIMINATE_GAPS",
] as const;

export type OnlineBookingSlotMode = (typeof ONLINE_BOOKING_SLOT_MODES)[number];

export type SlotQuality = {
  unfillableFragmentCount: number;
  unfillableMinutes: number;
  boundaryTouches: number;
  busyBoundaryTouches: number;
  bookedMinutes: number;
  hasOptimizationAnchor: boolean;
  startTimeMs: number;
  workerId: number;
};

export function measureSlotQuality(input: {
  intervalStart: Date;
  intervalEnd: Date;
  start: Date;
  end: Date;
  shortestServiceMinutes: number;
  bookedMinutes: number;
  hasOptimizationAnchor: boolean;
  intervalStartsAfterBlock?: boolean;
  intervalEndsBeforeBlock?: boolean;
  workerId: number;
}): SlotQuality {
  const leftMinutes = Math.round(
    (input.start.getTime() - input.intervalStart.getTime()) / 60_000,
  );
  const rightMinutes = Math.round(
    (input.intervalEnd.getTime() - input.end.getTime()) / 60_000,
  );
  const fragments = [leftMinutes, rightMinutes].filter(
    (minutes) => minutes > 0,
  );
  const unfillableFragments = fragments.filter(
    (minutes) => minutes < input.shortestServiceMinutes,
  );

  return {
    unfillableFragmentCount: unfillableFragments.length,
    unfillableMinutes: unfillableFragments.reduce(
      (total, minutes) => total + minutes,
      0,
    ),
    boundaryTouches: Number(leftMinutes === 0) + Number(rightMinutes === 0),
    busyBoundaryTouches:
      Number(leftMinutes === 0 && input.intervalStartsAfterBlock === true) +
      Number(rightMinutes === 0 && input.intervalEndsBeforeBlock === true),
    bookedMinutes: input.bookedMinutes,
    hasOptimizationAnchor: input.hasOptimizationAnchor,
    startTimeMs: input.start.getTime(),
    workerId: input.workerId,
  };
}

export function compareSlotQuality(a: SlotQuality, b: SlotQuality): number {
  return (
    a.unfillableFragmentCount - b.unfillableFragmentCount ||
    a.unfillableMinutes - b.unfillableMinutes ||
    b.boundaryTouches - a.boundaryTouches ||
    a.bookedMinutes - b.bookedMinutes ||
    a.startTimeMs - b.startTimeMs ||
    a.workerId - b.workerId
  );
}

export function shouldExposeOnlineSlot(
  mode: OnlineBookingSlotMode,
  quality: SlotQuality,
): boolean {
  if (mode !== "ELIMINATE_GAPS" || !quality.hasOptimizationAnchor) {
    return true;
  }

  return quality.busyBoundaryTouches > 0;
}
