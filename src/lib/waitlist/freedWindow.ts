/**
 * Does a bookable slot sit inside a window a cancellation freed, with the same
 * worker? Only then is it "the slot that just opened" rather than any slot.
 */
export function slotFitsFreedWindow(
  slot: { startTime: string; workerId: number },
  freed: { startTime: Date; endTime: Date; workerId: number },
) {
  const start = new Date(slot.startTime).getTime();
  return (
    slot.workerId === freed.workerId &&
    start >= freed.startTime.getTime() &&
    start < freed.endTime.getTime()
  );
}

const later = (a: string | null, b: string) => (a && a > b ? a : b);
const earlier = (a: string | null, b: string) => (a && a < b ? a : b);

/**
 * The part of a request that the freed window could satisfy: its start bounds
 * clamped to the window (local `HH:mm`, end exclusive) and pinned to the
 * freed worker. Null when the request cannot use the window at all.
 */
export function narrowToFreedWindow<
  T extends {
    workerId: number | null;
    earliestTime: string | null;
    latestTime: string | null;
  },
>(
  entry: T,
  freed: { firstStart: string; lastStart: string; workerId: number },
): T | null {
  if (entry.workerId !== null && entry.workerId !== freed.workerId) return null;
  const earliestTime = later(entry.earliestTime, freed.firstStart);
  const latestTime = earlier(entry.latestTime, freed.lastStart);
  if (earliestTime > latestTime) return null;
  return { ...entry, workerId: freed.workerId, earliestTime, latestTime };
}
