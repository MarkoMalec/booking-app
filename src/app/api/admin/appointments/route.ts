import { NextResponse } from "next/server";
import { AppointmentStatus } from "@prisma/client";
import { getAllAppointments } from "~/lib/getAllAppointments";
import { subscriptionWriteBlock } from "~/lib/api/authorization";
import { getDashboardApiContext } from "~/lib/location/context";
import { appointmentReadWhere } from "~/lib/authorization/scopes";
import type { NextRequest } from "next/server";
import { parseCalendarRange } from "~/lib/scheduling/calendarRange";

export async function GET(request: NextRequest) {
  const context = await getDashboardApiContext();
  if (!context) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 },
    );
  }
  const subscriptionBlock = await subscriptionWriteBlock(context);
  if (subscriptionBlock) return subscriptionBlock;

  const timezone =
    context.activeLocation?.timezone ?? context.business.timezone;
  const range = parseCalendarRange(
    request.nextUrl.searchParams.get("from"),
    request.nextUrl.searchParams.get("to"),
    timezone,
  );
  if (!range) {
    return NextResponse.json(
      { error: "Raspon kalendara nije ispravan ili je duži od 94 dana." },
      { status: 400 },
    );
  }
  const appointments = await getAllAppointments({
    ...appointmentReadWhere(context),
    status: {
      notIn: [
        AppointmentStatus.CANCELLED_CLIENT,
        AppointmentStatus.CANCELLED_SALON,
      ],
    },
    startTime: range.startTime,
  });
  return NextResponse.json({ appointments });
}
