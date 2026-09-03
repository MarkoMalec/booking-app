"use client";

import { Line, LineChart, YAxis } from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "~/components/ui/chart";
import { cn } from "~/lib/utils";

/**
 * Seven days of one number, in the height of a line of text.
 *
 * The tile's headline stays the point. This only answers "and is that more or
 * less than lately?", so it carries no axes, no grid and no dots -- the shape
 * is the whole message, and the exact days are one hover away. Anything it
 * shows is also written out on the tile, so nothing depends on reading it.
 */

export type SparklinePoint = {
  date: string;
  value: number;
  /** "sri 03.09. · 12 termina" -- the entire tooltip, worded on the server. */
  caption: string;
};

const chartConfig = {
  value: { label: "Vrijednost", color: "hsl(var(--primary))" },
} satisfies ChartConfig;

/** Headroom on both sides so a peak never touches the edge of the tile. */
function domainFor(points: SparklinePoint[]): [number, number] {
  const values = points.map((point) => point.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const padding =
    max === min ? Math.max(1, Math.abs(max) * 0.2) : (max - min) * 0.3;
  return [min - padding, max + padding];
}

export function Sparkline({
  points,
  label,
  className,
}: {
  points: SparklinePoint[];
  /** Read out instead of the drawing, so the trend is not sight-only. */
  label: string;
  className?: string;
}) {
  // A single point is a dot, not a trend, and an empty week is not worth a line.
  if (points.length < 2 || points.every((point) => point.value === 0)) {
    return null;
  }

  return (
    <ChartContainer
      config={chartConfig}
      role="img"
      aria-label={label}
      className={cn("aspect-auto h-8 w-full min-w-0", className)}
    >
      <LineChart
        data={points}
        margin={{ top: 4, right: 3, bottom: 4, left: 3 }}
      >
        <YAxis hide domain={domainFor(points)} />
        <ChartTooltip
          cursor={false}
          content={
            <ChartTooltipContent
              hideLabel
              hideIndicator
              className="min-w-0 py-1"
              formatter={(_value, _name, item) => (
                <span className="whitespace-nowrap">
                  {(item.payload as SparklinePoint).caption}
                </span>
              )}
            />
          }
        />
        <Line
          dataKey="value"
          type="monotone"
          stroke="var(--color-value)"
          strokeWidth={1.5}
          strokeOpacity={0.7}
          dot={false}
          activeDot={{ r: 2.5, strokeWidth: 0 }}
          isAnimationActive={false}
        />
      </LineChart>
    </ChartContainer>
  );
}
