"use client";

import { Bar, BarChart, XAxis, YAxis } from "recharts";
import { CalendarX2 } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "~/components/ui/card";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "~/components/ui/chart";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "~/components/ui/tabs";
import { appointmentsLabel } from "~/lib/dashboard/labels";
import type {
  ClientReliability,
  ReliabilityBreakdown,
} from "~/lib/clients/reliability";

/**
 * "Good to know" before you hand this client another slot: how often they
 * cancel or fail to turn up, and whether that is spread evenly or piled onto
 * one worker, one treatment or one location.
 *
 * Deliberately quiet -- no gridlines, one chart at a time, muted bars for the
 * visits that went fine -- because on most profiles the honest answer is
 * "nothing to see here" and the card must not shout it.
 */

/**
 * Below this many settled visits every split is one or two appointments wide,
 * which is noise dressed up as a finding. The card says so rather than drawing
 * it.
 */
const MIN_RESOLVED_APPOINTMENTS = 5;

const chartConfig = {
  completed: {
    label: "Održano",
    color: "hsl(var(--muted-foreground) / 0.2)",
  },
  noShow: {
    label: "Nedolazak",
    theme: { light: "hsl(0 72% 51%)", dark: "hsl(0 91% 71%)" },
  },
  cancelledClient: {
    label: "Klijent otkazao",
    theme: { light: "hsl(38 92% 50%)", dark: "hsl(43 96% 56%)" },
  },
  // Not the client's doing, so it stays grey and out of their rate.
  cancelledSalon: {
    label: "Salon otkazao",
    color: "hsl(var(--muted-foreground) / 0.5)",
  },
} satisfies ChartConfig;

const percentFormat = new Intl.NumberFormat("hr-HR", { style: "percent" });

export function ClientReliabilityCard({
  reliability,
}: {
  reliability: ClientReliability;
}) {
  if (reliability.resolved < MIN_RESOLVED_APPOINTMENTS) {
    return (
      <ReliabilityCard description="Otkazivanja i nedolasci po djelatniku, usluzi i lokaciji.">
        <NotEnoughData resolved={reliability.resolved} />
      </ReliabilityCard>
    );
  }

  // Nothing to break down, so the card collapses to its own headline rather
  // than drawing four bars that all say the same thing.
  if (reliability.exceptions === 0) {
    return (
      <ReliabilityCard
        description={`Svih ${appointmentsLabel(reliability.resolved)} je održano — nijedno otkazivanje ni nedolazak.`}
      />
    );
  }

  const tabs = [
    { value: "worker", label: "Djelatnik", breakdown: reliability.byWorker },
    { value: "service", label: "Usluga", breakdown: reliability.byService },
    // A single location says nothing the header has not already said.
    ...(reliability.byLocation.total > 1
      ? [
          {
            value: "location",
            label: "Lokacija",
            breakdown: reliability.byLocation,
          },
        ]
      : []),
  ];

  return (
    <ReliabilityCard description={headline(reliability)}>
      <Tabs defaultValue="worker">
        <TabsList className="h-8 bg-transparent p-0">
          {tabs.map((tab) => (
            <TabsTrigger
              key={tab.value}
              value={tab.value}
              className="h-8 px-2.5 text-xs text-muted-foreground data-[state=active]:bg-muted data-[state=active]:shadow-none"
            >
              {tab.label}
            </TabsTrigger>
          ))}
        </TabsList>
        {tabs.map((tab) => (
          <TabsContent key={tab.value} value={tab.value} className="mt-1">
            <OutcomeChart breakdown={tab.breakdown} />
          </TabsContent>
        ))}
      </Tabs>
    </ReliabilityCard>
  );
}

function headline(reliability: ClientReliability) {
  const total = appointmentsLabel(reliability.resolved);
  if (reliability.missed === 0) {
    return `Klijent nije propustio nijedan termin; salon je otkazao ${reliability.cancelledSalon} od ${total}.`;
  }
  const rate = percentFormat.format(reliability.missed / reliability.resolved);
  const salon =
    reliability.cancelledSalon > 0
      ? ` Salon je otkazao još ${reliability.cancelledSalon}.`
      : "";
  return `Klijent je otkazao ili propustio ${reliability.missed} od ${total} (${rate}).${salon}`;
}

function ReliabilityCard({
  description,
  children,
}: {
  description: string;
  children?: React.ReactNode;
}) {
  return (
    <Card className="shadow-sm">
      <CardHeader className={children ? "pb-3" : undefined}>
        <CardTitle className="flex items-center gap-2 text-lg">
          <CalendarX2 className="size-4" />
          Otkazivanja i nedolasci
        </CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      {children ? <CardContent>{children}</CardContent> : null}
    </Card>
  );
}

function OutcomeChart({ breakdown }: { breakdown: ReliabilityBreakdown }) {
  return (
    <>
      <ChartContainer
        config={chartConfig}
        className="aspect-auto w-full"
        style={{ height: breakdown.rows.length * 30 + 36 }}
      >
        <BarChart
          accessibilityLayer
          layout="vertical"
          data={breakdown.rows}
          maxBarSize={14}
          margin={{ top: 0, right: 4, bottom: 0, left: 0 }}
        >
          <XAxis type="number" hide />
          <YAxis
            type="category"
            dataKey="label"
            interval={0}
            width={104}
            tickLine={false}
            axisLine={false}
            tickMargin={4}
            tickFormatter={truncate}
          />
          <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
          <Bar
            dataKey="completed"
            stackId="outcome"
            fill="var(--color-completed)"
            radius={2}
            legendType="none"
          />
          <Bar
            dataKey="noShow"
            stackId="outcome"
            fill="var(--color-noShow)"
            radius={2}
          />
          <Bar
            dataKey="cancelledClient"
            stackId="outcome"
            fill="var(--color-cancelledClient)"
            radius={2}
          />
          <Bar
            dataKey="cancelledSalon"
            stackId="outcome"
            fill="var(--color-cancelledSalon)"
            radius={2}
          />
          <ChartLegend content={<ChartLegendContent className="flex-wrap" />} />
        </BarChart>
      </ChartContainer>
      {breakdown.total > breakdown.rows.length && (
        <p className="text-xs text-muted-foreground">
          Prikazano {breakdown.rows.length} s najviše otkazivanja, od ukupno{" "}
          {breakdown.total}.
        </p>
      )}
    </>
  );
}

/** Bars, not a table: a name that pushes the axis wider is worth truncating. */
function truncate(value: string) {
  return value.length > 16 ? `${value.slice(0, 15)}…` : value;
}

/** Proportions picked to look like a real result, not like a loading state. */
const SKELETON_ROWS = [
  { completed: 64, missed: 10 },
  { completed: 41, missed: 21 },
  { completed: 33, missed: 7 },
  { completed: 22, missed: 5 },
];

function NotEnoughData({ resolved }: { resolved: number }) {
  return (
    <div className="relative">
      <div aria-hidden className="select-none space-y-3 opacity-60 blur-[3px]">
        {SKELETON_ROWS.map((row) => (
          <div key={row.completed} className="flex items-center gap-3">
            <div className="h-2 w-16 shrink-0 rounded-full bg-muted-foreground/20" />
            <div className="flex h-3 flex-1 gap-1">
              <div
                className="rounded-sm bg-muted-foreground/15"
                style={{ width: `${row.completed}%` }}
              />
              <div
                className="rounded-sm bg-muted-foreground/35"
                style={{ width: `${row.missed}%` }}
              />
            </div>
          </div>
        ))}
      </div>
      <div className="absolute inset-0 flex items-center justify-center">
        <p className="max-w-sm text-center text-xs text-muted-foreground">
          Nema dovoljno podataka za informativan grafikon — potrebno je barem{" "}
          {MIN_RESOLVED_APPOINTMENTS} zaključenih termina, a klijent ih ima{" "}
          {resolved}.
        </p>
      </div>
    </div>
  );
}
