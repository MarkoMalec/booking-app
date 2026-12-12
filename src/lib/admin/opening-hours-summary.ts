type Hour = {
  dayOfWeek: number;
  opensAt: string;
  closesAt: string;
  isClosed: boolean;
};

const DAYS = ["Ned", "Pon", "Uto", "Sri", "Čet", "Pet", "Sub"];
/** Monday first, the way the week reads in Croatian. */
const WEEK = [1, 2, 3, 4, 5, 6, 0];

/** "08:00" → "8", "08:30" → "8:30". */
const short = (time: string) => {
  const [hours = "0", minutes = "00"] = time.split(":");
  return minutes === "00"
    ? String(Number(hours))
    : `${Number(hours)}:${minutes}`;
};

/** "Pon–Pet 8–20 · Sub 9–14": consecutive open days with equal hours merged. */
export function openingHoursSummary(hours: Hour[]) {
  const byDay = new Map(hours.map((hour) => [hour.dayOfWeek, hour]));
  const runs: Array<{ from: number; to: number; label: string }> = [];
  for (const day of WEEK) {
    const hour = byDay.get(day);
    if (!hour || hour.isClosed) continue;
    const label = `${short(hour.opensAt)}–${short(hour.closesAt)}`;
    const last = runs.at(-1);
    const previous = WEEK[WEEK.indexOf(day) - 1];
    if (last?.label === label && last.to === previous) last.to = day;
    else runs.push({ from: day, to: day, label });
  }
  if (runs.length === 0) return "Zatvoreno cijeli tjedan";
  return runs
    .map(({ from, to, label }) =>
      from === to
        ? `${DAYS[from]} ${label}`
        : `${DAYS[from]}–${DAYS[to]} ${label}`,
    )
    .join(" · ");
}
