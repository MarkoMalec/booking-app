"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { PersonAvatar } from "~/components/admin/page/PersonAvatar";
import { SearchField } from "~/components/admin/page/SearchField";
import { Badge } from "~/components/ui/badge";
import { Card } from "~/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/components/ui/table";
import { useAdminPath } from "~/lib/admin/useAdminPath";
import { ToggleGroup, ToggleGroupItem } from "~/components/ui/toggle-group";
import type { WorkerTeamInfo } from "~/lib/admin/workerTeam";
import { durationLabel, plural } from "~/lib/dashboard/labels";
import type { WorkerListItem } from "~/lib/getAllWorkers";

/** The team as rows; the whole row opens the person. */
const FILTERS = [
  { value: "all", label: "Svi" },
  { value: "working", label: "Rade danas" },
  { value: "absent", label: "Odsutni" },
] as const;

export default function WorkersTable({
  workers,
  team,
}: {
  workers: WorkerListItem[];
  team: Record<number, WorkerTeamInfo>;
}) {
  const scopedAdminPath = useAdminPath();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [filter, setFilter] =
    useState<(typeof FILTERS)[number]["value"]>("all");
  const needle = query.trim().toLocaleLowerCase("hr");
  const hasRoster = workers.some((worker) => team[worker.id]?.today);
  const count = (value: (typeof FILTERS)[number]["value"]) =>
    workers.filter(
      (worker) => value === "all" || team[worker.id]?.today?.status === value,
    ).length;
  const shown = workers.filter(
    (worker) =>
      (filter === "all" || team[worker.id]?.today?.status === filter) &&
      `${worker.name ?? ""} ${worker.user.email ?? ""}`
        .toLocaleLowerCase("hr")
        .includes(needle),
  );

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <SearchField
          label="Traži djelatnika"
          placeholder="Traži djelatnika"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className="w-full sm:w-72"
        />
        {hasRoster && (
          <ToggleGroup
            variant="segmented"
            size="sm"
            value={[filter]}
            onValueChange={([next]) => next && setFilter(next as typeof filter)}
            aria-label="Prikaz"
          >
            {FILTERS.map((option) => (
              <ToggleGroupItem key={option.value} value={option.value}>
                {option.label} {count(option.value)}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        )}
        <span className="text-sm text-muted-foreground sm:ml-auto">
          {workers.length}{" "}
          {plural(workers.length, "djelatnik", "djelatnika", "djelatnika")}
        </span>
      </div>
      {/* Phones keep who and today; the rest is one tap away on the profile. */}
      <Card className="overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Djelatnik</TableHead>
              <TableHead className="max-sm:hidden">Uloga</TableHead>
              <TableHead className="max-sm:hidden">Lokacije</TableHead>
              {hasRoster && <TableHead>Danas</TableHead>}
              {hasRoster && (
                <TableHead className="max-sm:hidden">Tjedno</TableHead>
              )}
              <TableHead className="max-sm:hidden">Usluge</TableHead>
              <TableHead>
                <span className="sr-only">Otvori</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {shown.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={hasRoster ? 7 : 5}
                  className="py-10 text-center text-muted-foreground"
                >
                  {workers.length
                    ? "Nema djelatnika za taj pojam."
                    : "Još nema djelatnika. Dodajte prvog da biste postavili usluge i raspored."}
                </TableCell>
              </TableRow>
            ) : (
              shown.map((worker) => {
                const name = worker.name ?? "Neimenovani djelatnik";
                const href = scopedAdminPath(`djelatnici/${worker.user.id}`);
                const info = team[worker.id];
                return (
                  <TableRow
                    key={worker.id}
                    className="cursor-pointer"
                    onClick={() => router.push(href)}
                  >
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <PersonAvatar
                          name={name}
                          image={worker.image}
                          color={worker.color}
                        />
                        <div className="min-w-0">
                          <p className="truncate font-medium">{name}</p>
                          <p className="truncate text-xs text-muted-foreground">
                            {worker.user.email ?? "E-mail nije unesen"}
                          </p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="max-sm:hidden">
                      {info?.role}
                    </TableCell>
                    <TableCell className="max-sm:hidden">
                      <span className="flex flex-wrap items-center gap-1.5">
                        {worker.locations
                          .map((location) => location.name)
                          .join(", ") || "—"}
                        {info?.transfer && (
                          <Badge variant="info">{info.transfer}</Badge>
                        )}
                      </span>
                    </TableCell>
                    {hasRoster && (
                      <TableCell>
                        {info?.today && (
                          <Badge
                            variant={
                              info.today.status === "working" ? "ok" : "neutral"
                            }
                          >
                            {info.today.label}
                          </Badge>
                        )}
                      </TableCell>
                    )}
                    {hasRoster && (
                      <TableCell className="tabular-nums max-sm:hidden">
                        {info?.weekMinutes != null
                          ? durationLabel(info.weekMinutes)
                          : "—"}
                      </TableCell>
                    )}
                    <TableCell className="tabular-nums max-sm:hidden">
                      {worker.serviceCount}
                    </TableCell>
                    <TableCell className="text-right">
                      <Link
                        href={href}
                        aria-label={`Otvori ${name}`}
                        className="inline-flex text-muted-foreground hover:text-foreground"
                        onClick={(event) => event.stopPropagation()}
                      >
                        <ChevronRight className="size-4" />
                      </Link>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </Card>
    </>
  );
}
