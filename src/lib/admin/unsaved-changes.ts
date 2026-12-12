import { plural } from "../dashboard/labels.ts";

const same = (a: unknown, b: unknown) =>
  JSON.stringify(a) === JSON.stringify(b);

/** Changed fields; in a list (the week's hours, closures) each changed row counts. */
export function countChanges(before: object, after: object) {
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  let total = 0;
  for (const key of keys) {
    const a = (before as Record<string, unknown>)[key];
    const b = (after as Record<string, unknown>)[key];
    if (Array.isArray(a) && Array.isArray(b)) {
      for (let index = 0; index < Math.max(a.length, b.length); index++) {
        if (!same(a[index], b[index])) total++;
      }
    } else if (!same(a, b)) {
      total++;
    }
  }
  return total;
}

/** "1 nespremljena promjena", "3 nespremljene promjene", "5 nespremljenih promjena". */
export function unsavedLabel(count: number) {
  return `${count} ${plural(count, "nespremljena promjena", "nespremljene promjene", "nespremljenih promjena")}`;
}
