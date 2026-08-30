import { NextResponse, type NextRequest } from "next/server";
import { getSchedulerWorkers } from "~/lib/getAllWorkers";
import { visibleWorkerWhere } from "~/lib/authorization/scopes";
import { subscriptionWriteBlock } from "~/lib/api/authorization";
import { getDashboardApiContext } from "~/lib/location/context";
import { parseCalendarRange } from "~/lib/scheduling/calendarRange";
import { getSchedulerAvailability } from "~/lib/scheduling/schedulerAvailability";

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

  const timeZone =
    context.activeLocation?.timezone ?? context.business.timezone;
  const range = parseCalendarRange(
    request.nextUrl.searchParams.get("from"),
    request.nextUrl.searchParams.get("to"),
    timeZone,
  );
  if (!range) {
    return NextResponse.json(
      { error: "Raspon kalendara nije ispravan ili je duži od 94 dana." },
      { status: 400 },
    );
  }

  const workers = await getSchedulerWorkers(visibleWorkerWhere(context));
  const availability = await getSchedulerAvailability({
    businessId: context.business.id,
    locationId: context.activeLocation?.id ?? null,
    workerIds: workers.map((worker) => worker.id),
    from: range.from,
    to: range.to,
    timeZone,
  });

  return NextResponse.json({ availability });
}
