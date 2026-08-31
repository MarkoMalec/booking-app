"use client";

import Link from "next/link";
import { CalendarClock, ChevronRight, Mail, Scissors } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "~/components/ui/avatar";
import { Button } from "~/components/ui/button";
import { Card, CardContent } from "~/components/ui/card";
import type { WorkerListItem } from "~/lib/getAllWorkers";
import { useAdminPath } from "~/lib/admin/useAdminPath";

export default function WorkersTable({
  workers,
  canManage,
}: {
  workers: WorkerListItem[];
  canManage: boolean;
}) {
  const scopedAdminPath = useAdminPath();
  if (workers.length === 0) {
    return (
      <Card className="border-dashed">
        <CardContent className="py-14 text-center">
          <p className="font-medium">Još nema djelatnika</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Dodajte prvog djelatnika kako biste postavili usluge i raspored.
          </p>
        </CardContent>
      </Card>
    );
  }
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {workers.map((worker) => {
        const name = worker.name ?? "Neimenovani djelatnik";
        const initials = name
          .split(" ")
          .map((part) => part[0])
          .join("")
          .slice(0, 2)
          .toUpperCase();
        const href = scopedAdminPath(`djelatnici/${worker.user.id}`);
        return (
          <Card
            key={worker.id}
            className="border-border/70 shadow-sm transition hover:border-primary/30 hover:shadow-md"
          >
            <CardContent className="p-4 sm:p-5">
              <div className="flex items-start gap-3 sm:gap-4">
                <Avatar className="size-11 shrink-0 sm:size-12">
                  <AvatarImage src={worker.image?.length ? worker.image : undefined} />
                  <AvatarFallback>{initials}</AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <h2 className="truncate font-semibold">{name}</h2>
                  <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
                    <Mail className="size-3.5 shrink-0" />
                    <span className="truncate">
                      {worker.user.email ?? "E-mail nije unesen"}
                    </span>
                  </p>
                </div>
                <Button asChild size="sm" variant="outline" className="shrink-0">
                  <Link href={href}>
                    {canManage ? "Uredi" : "Pregled"}
                    <ChevronRight className="size-4" />
                  </Link>
                </Button>
              </div>
              {worker.locations.length > 0 && (
                <p className="mt-4 break-words text-xs text-muted-foreground">
                  {worker.locations
                    .map((location) => location.name)
                    .join(" · ")}
                </p>
              )}
              <div className="mt-4 grid grid-cols-2 gap-2 sm:mt-5 sm:gap-3">
                <Link
                  href={`${href}/usluge`}
                  className="rounded-lg border bg-muted/30 p-3 transition hover:bg-muted"
                >
                  <p className="flex items-center gap-2 text-sm font-medium">
                    <Scissors className="size-4 shrink-0 text-primary" />
                    {worker.serviceCount} usluga
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Usluge i trajanja
                  </p>
                </Link>
                <Link
                  href={`${href}/raspored`}
                  className="rounded-lg border bg-muted/30 p-3 transition hover:bg-muted"
                >
                  <p className="flex items-center gap-2 text-sm font-medium">
                    <CalendarClock className="size-4 shrink-0 text-primary" />
                    {worker.shiftCount} smjena
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Raspored i odsutnosti
                  </p>
                </Link>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
