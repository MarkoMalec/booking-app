import { TableCell, TableRow } from "~/components/ui/table";
import { Checkbox } from "~/components/ui/checkbox";
import { format } from "date-fns";
import { UserRound } from "lucide-react";
import type { ScheduleAppointmentType } from "~/lib/types/types";

export const AppointmentsTableRow = ({
  appointment,
  onCheck,
  onUncheck,
  isSelected,
}: {
  appointment: ScheduleAppointmentType;
  onCheck: (appointmentId: string) => void;
  onUncheck: (appointmentId: string) => void;
  isSelected: boolean;
}) => {
  const startTime = format(appointment.startTime, "HH:mm");
  const endTime = format(appointment.endTime, "HH:mm");
  return (
    <TableRow
      key={appointment.id}
      className={`${isSelected ? "bg-muted/90" : null}`}
    >
      <TableCell>
        <Checkbox
          checked={isSelected}
          onCheckedChange={(checked) => {
            if (checked) {
              onCheck(appointment.id);
            } else {
              onUncheck(appointment.id);
            }
          }}
        />
      </TableCell>
      <TableCell className="max-w-[16rem]">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 shrink-0 items-end justify-center overflow-hidden rounded-full bg-muted">
            <UserRound
              fill="grey"
              strokeWidth={0}
              size={36}
              className="-mb-[6px]"
            />
          </div>
          <span className="truncate">{appointment.name}</span>
        </div>
      </TableCell>
      <TableCell className="whitespace-nowrap">{appointment.phone}</TableCell>
      <TableCell>{startTime}</TableCell>
      <TableCell>{endTime}</TableCell>
    </TableRow>
  );
};
