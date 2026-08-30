"use client";

import { format } from "date-fns";
import { CalendarDays, Phone, UserRound } from "lucide-react";
import type { ScheduleAppointmentType } from "~/lib/types/types";
import {
  Table,
  TableBody,
  TableCaption,
  TableHead,
  TableHeader,
  TableRow,
} from "~/components/ui/table";
import { AppointmentsTableRow } from "./AppointmentsTableRow";

const AppointmentsTable = ({
  appointments,
}: {
  appointments: ScheduleAppointmentType[];
}) => {
  if (appointments.length === 0) {
    return (
      <div className="px-4 py-14 text-center">
        <CalendarDays className="mx-auto size-6 text-muted-foreground" />
        <p className="mt-3 font-medium">Nema termina za prikaz</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Novi termini pojavit će se ovdje.
        </p>
      </div>
    );
  }

  return (
    <>
      {/* Phones and small tablets get a readable card list; the table needs more
          width than those screens have and would otherwise have to be dragged
          sideways to read the times. */}
      <ul className="divide-y md:hidden">
        {appointments.map((appointment) => (
          <li key={appointment.id} className="flex items-start gap-3 p-4">
            <div className="flex size-9 shrink-0 items-end justify-center overflow-hidden rounded-full bg-muted">
              <UserRound
                fill="grey"
                strokeWidth={0}
                size={40}
                className="-mb-[7px]"
              />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{appointment.name}</p>
              {appointment.phone && (
                <a
                  href={`tel:${appointment.phone}`}
                  className="mt-0.5 flex items-center gap-1.5 text-sm text-muted-foreground"
                >
                  <Phone className="size-3.5 shrink-0" />
                  <span className="truncate">{appointment.phone}</span>
                </a>
              )}
            </div>
            <time className="shrink-0 text-right text-sm tabular-nums">
              <span className="block font-medium">
                {format(appointment.startTime, "HH:mm")}
              </span>
              <span className="block text-xs text-muted-foreground">
                {format(appointment.endTime, "HH:mm")}
              </span>
              <span className="mt-0.5 block text-xs text-muted-foreground">
                {format(appointment.startTime, "dd.MM.")}
              </span>
            </time>
          </li>
        ))}
      </ul>

      <div className="hidden md:block">
        <Table>
          <TableCaption>Popis termina</TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[80px]">{""}</TableHead>
              <TableHead>Ime</TableHead>
              <TableHead>Telefon</TableHead>
              <TableHead>Početak</TableHead>
              <TableHead>Kraj</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {appointments.map((appointment) => (
              <AppointmentsTableRow
                key={appointment.id}
                appointment={appointment}
                onCheck={(id) => console.log(`Checked: ${id}`)}
                onUncheck={(id) => console.log(`Unchecked: ${id}`)}
                isSelected={false} // Replace with actual selection logic
              />
            ))}
          </TableBody>
        </Table>
      </div>
    </>
  );
};

export default AppointmentsTable;
