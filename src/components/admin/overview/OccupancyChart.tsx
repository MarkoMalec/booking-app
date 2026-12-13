"use client";

import { Bar, BarChart, Cell, XAxis, YAxis } from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "~/components/ui/chart";
import { appointmentsLabel, durationLabel } from "~/lib/dashboard/labels";
import { NEARLY_FULL_OCCUPANCY } from "~/lib/dashboard/trends";
import type { OverviewLoadDay } from "~/lib/dashboard/types";
import { cn } from "~/lib/utils";

/**
 * Fourteen days as a share of the roster rather than as a count.
 *
 * A day with four workers and eight bookings is quieter than a day with one
 * worker and three, which a bar chart of appointments would draw the other way
 * round. Dividing by the hours the team is actually on the floor is what makes
 * the columns comparable -- and what turns the chart into an answer to "where
 * can I still put someone?".
 *
 * Without a roster to divide by (all locations at once, or no permission to
 * see schedules) it falls back to counting visits and says so in the card.
 */

type LoadRow = OverviewLoadDay & { bar: number };

export function OccupancyChart({
  days,
  hasCapacity,
}: {
  days: OverviewLoadDay[];
  hasCapacity: boolean;
}) {
  const rows: LoadRow[] = days.map((day) => ({
    ...day,
    bar: hasCapacity ? (day.occupancy ?? 0) : day.visits,
  }));

  const chartConfig = {
    bar: {
      label: hasCapacity ? "Popunjenost" : "Termini",
      color: "hsl(var(--primary))",
    },
  } satisfies ChartConfig;

  return (
    <ChartContainer
      config={chartConfig}
      className="aspect-auto h-[128px] w-full sm:h-[144px]"
    >
      <BarChart
        accessibilityLayer
        data={rows}
        // Room for the first and last two-line labels ("danas") at the edges.
        margin={{ top: 4, right: 6, bottom: 0, left: 6 }}
        barCategoryGap="16%"
      >
        {/* Fixed to the full percentage so a quiet fortnight looks quiet. */}
        <YAxis
          hide
          domain={
            hasCapacity
              ? [0, 100]
              : [0, (dataMax: number) => Math.max(1, dataMax)]
          }
        />
        <XAxis
          dataKey="date"
          interval={0}
          tickLine={false}
          axisLine={false}
          tickMargin={4}
          height={36}
          tick={({ x, y, index }) => (
            <DayTick x={x} y={y} index={index} days={days} />
          )}
        />
        <ChartTooltip
          content={
            <ChartTooltipContent
              hideIndicator
              className="min-w-44"
              labelFormatter={(_label, payload) =>
                (payload?.[0]?.payload as LoadRow | undefined)?.titleLabel ?? ""
              }
              formatter={(_value, _name, item) => (
                <TooltipBody
                  day={item.payload as LoadRow}
                  hasCapacity={hasCapacity}
                />
              )}
            />
          }
        />
        <Bar
          dataKey="bar"
          radius={[4, 4, 0, 0]}
          maxBarSize={28}
          minPointSize={2}
          isAnimationActive={false}
          background={{ fill: "hsl(var(--muted-foreground) / 0.08)", radius: 4 }}
        >
          {rows.map((day) => (
            <Cell key={day.date} fill={barFill(day, hasCapacity)} />
          ))}
        </Bar>
      </BarChart>
    </ChartContainer>
  );
}

/**
 * One accent, and only where it means something: a day with no room left is
 * the one thing on this chart worth interrupting the reader for.
 */
function barFill(day: LoadRow, hasCapacity: boolean) {
  if (hasCapacity ? day.isClosed : day.visits === 0) {
    return "hsl(var(--muted-foreground) / 0.2)";
  }
  if (hasCapacity && day.bar >= NEARLY_FULL_OCCUPANCY) {
    return "hsl(var(--chart-1))";
  }
  return day.isToday ? "hsl(var(--primary))" : "hsl(var(--primary) / 0.45)";
}

/**
 * The date on every column, the weekday only where the eye needs an anchor
 * (today and each Monday): fourteen "pon/uto/sri" labels do not fit a
 * sidebar-width card, and the tooltip names every day in full anyway.
 */
function DayTick({
  x,
  y,
  index,
  days,
}: {
  x?: number | string;
  y?: number | string;
  index?: number;
  days: OverviewLoadDay[];
}) {
  const day = days[index ?? 0];
  if (!day) return <g />;
  // A Monday right after today would print its "pon" over "danas".
  const anchor =
    day.isToday ||
    (day.weekday.startsWith("pon") && !days[(index ?? 0) - 1]?.isToday);

  return (
    <text
      x={x}
      y={y}
      textAnchor="middle"
      className={cn(
        "text-[11px] tabular-nums",
        day.isToday
          ? "fill-primary font-semibold"
          : day.isClosed
            ? "fill-muted-foreground/50"
            : "fill-muted-foreground",
      )}
    >
      <tspan x={x} dy="0.9em">
        {day.dayNumber}
      </tspan>
      {anchor && (
        <tspan x={x} dy="1.25em" className="text-[10px]">
          {day.isToday ? "danas" : day.weekday}
        </tspan>
      )}
    </text>
  );
}

function TooltipBody({
  day,
  hasCapacity,
}: {
  day: LoadRow;
  hasCapacity: boolean;
}) {
  if (!hasCapacity) {
    return (
      <span className="text-muted-foreground">
        {appointmentsLabel(day.visits)}
      </span>
    );
  }
  if (day.occupancy === null) {
    return <span className="text-muted-foreground">Nitko nije u smjeni</span>;
  }

  return (
    <div className="grid w-full gap-0.5">
      <TooltipRow label="Popunjenost" value={`${day.occupancy}%`} />
      <TooltipRow
        label="Rezervirano"
        value={durationLabel(day.bookedMinutes)}
      />
      <TooltipRow
        label="Kapacitet"
        value={durationLabel(day.availableMinutes)}
      />
    </div>
  );
}

function TooltipRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium tabular-nums">{value}</span>
    </div>
  );
}
