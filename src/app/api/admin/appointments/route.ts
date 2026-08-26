import { NextResponse } from "next/server";
import { getAllAppointments } from "~/lib/getAllAppointments";
import { getDashboardApiContext } from "~/lib/location/context";
import { appointmentReadWhere } from "~/lib/authorization/scopes";

export async function GET() {
  const context = await getDashboardApiContext();
  if (!context) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 },
    );
  }

  const appointments = await getAllAppointments(appointmentReadWhere(context));
  return NextResponse.json({ appointments });
}
