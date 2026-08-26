"use client";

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
  return (
    <Table>
      <TableCaption>Appointments List</TableCaption>
      <TableHeader>
        <TableRow>
          {/* <TableHead></TableHead> */}
          <TableHead className="w-[80px]">{""}</TableHead>
          <TableHead>Ime</TableHead>
          <TableHead>Telefon</TableHead>
          <TableHead>Početak</TableHead>
          <TableHead>Kraj</TableHead>
          <TableHead className="text-right">Opcije</TableHead>
          {/* <TableHead className="w-[100px]">{""}</TableHead> */}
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
  );
};

export default AppointmentsTable;
