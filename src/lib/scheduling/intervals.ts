export type Interval = { start: Date; end: Date };

export function isValidBusinessDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsed = new Date(Date.UTC(year, month - 1, day));

  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

export function mergeIntervals(intervals: Interval[]): Interval[] {
  const sorted = [...intervals].sort(
    (left, right) => left.start.getTime() - right.start.getTime(),
  );
  const merged: Interval[] = [];

  for (const interval of sorted) {
    if (interval.end <= interval.start) continue;
    const previous = merged.at(-1);
    if (!previous || interval.start > previous.end) {
      merged.push({
        start: new Date(interval.start),
        end: new Date(interval.end),
      });
      continue;
    }
    if (interval.end > previous.end) previous.end = new Date(interval.end);
  }

  return merged;
}

export function intersectIntervals(
  left: Interval[],
  right: Interval[],
): Interval[] {
  const intersections: Interval[] = [];
  for (const first of left) {
    for (const second of right) {
      const start = new Date(
        Math.max(first.start.getTime(), second.start.getTime()),
      );
      const end = new Date(Math.min(first.end.getTime(), second.end.getTime()));
      if (start < end) intersections.push({ start, end });
    }
  }
  return mergeIntervals(intersections);
}

export function subtractIntervals(
  source: Interval[],
  exclusions: Interval[],
): Interval[] {
  let result = mergeIntervals(source);

  for (const exclusion of mergeIntervals(exclusions)) {
    const next: Interval[] = [];
    for (const interval of result) {
      if (exclusion.end <= interval.start || exclusion.start >= interval.end) {
        next.push(interval);
        continue;
      }
      if (exclusion.start > interval.start) {
        next.push({ start: interval.start, end: exclusion.start });
      }
      if (exclusion.end < interval.end) {
        next.push({ start: exclusion.end, end: interval.end });
      }
    }
    result = next;
  }

  return result;
}
