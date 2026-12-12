"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { SearchField } from "~/components/admin/page/SearchField";
import { Badge, type BadgeProps } from "~/components/ui/badge";
import { Card } from "~/components/ui/card";

export type SettingsSummaryRow = {
  label: string;
  href: string;
  /** How it is set up right now, in a few words. */
  summary: string;
  badge?: { label: string; variant: BadgeProps["variant"] };
  /** Extra words to find the row by, e.g. "otkazivanje", "OIB". */
  keywords?: string[];
};
export type SettingsSummarySection = {
  title: string;
  rows: SettingsSummaryRow[];
};

/** Every setting with its current value; a click opens it. */
export function SettingsOverview({
  sections,
}: {
  sections: SettingsSummarySection[];
}) {
  const [query, setQuery] = useState("");
  const needle = query.trim().toLocaleLowerCase("hr");
  const shown = sections
    .map((section) => ({
      ...section,
      rows: section.rows.filter((row) =>
        [row.label, row.summary, row.badge?.label, ...(row.keywords ?? [])]
          .join(" ")
          .toLocaleLowerCase("hr")
          .includes(needle),
      ),
    }))
    .filter((section) => section.rows.length > 0);

  return (
    <>
      <SearchField
        label="Traži postavku"
        placeholder="Traži postavku, npr. otkazivanje, podsjetnik, OIB"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      {shown.length === 0 && (
        <p className="text-sm text-muted-foreground">
          Nema postavke za „{query.trim()}”.
        </p>
      )}
      {shown.map((section) => (
        <Card key={section.title} className="overflow-hidden">
          <h2 className="border-b px-5 py-3.5 text-base font-semibold">
            {section.title}
          </h2>
          <ul className="divide-y">
            {section.rows.map((row) => (
              <li key={row.href}>
                <Link
                  href={row.href}
                  className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3.5 hover:bg-muted/40"
                >
                  <span className="text-sm font-medium sm:w-52">
                    {row.label}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-wrap items-center gap-2 text-sm text-muted-foreground">
                    {row.badge && (
                      <Badge variant={row.badge.variant}>
                        {row.badge.label}
                      </Badge>
                    )}
                    {row.summary}
                  </span>
                  <ChevronRight
                    className="size-4 text-muted-foreground"
                    aria-hidden="true"
                  />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      ))}
    </>
  );
}
