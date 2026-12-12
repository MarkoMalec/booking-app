import Link from "next/link";
import AppointmentsTable from "~/components/tables/appointments/AppointmentsTable";
import { Button } from "~/components/ui/button";
import { adminPath } from "~/lib/admin/routes";
import { appointmentReadWhere } from "~/lib/authorization/scopes";
import { getAllAppointments } from "~/lib/getAllAppointments";
import { getDashboardPageContext } from "~/lib/location/context";
import { prisma } from "~/lib/prisma";

const PAGE_SIZE = 50;

const TerminiPage = async ({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) => {
  const [context, query] = await Promise.all([
    getDashboardPageContext(),
    searchParams,
  ]);
  const requestedPage = Number(query.page);
  const page =
    Number.isInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const where = appointmentReadWhere(context);
  const [appointments, total] = await Promise.all([
    getAllAppointments(where, {
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      orderBy: { startTime: "desc" },
    }),
    prisma.appointment.count({ where }),
  ]);
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const base = adminPath(
    context.business.slug,
    context.activeLocation?.slug ?? "all",
    "termini",
  );

  return (
    <div className="mx-auto w-full min-w-0 max-w-(--breakpoint-2xl) space-y-6 pb-12">
      <div>
        <p className="text-sm font-medium text-primary">Rezervacije</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
          Termini
        </h1>
        <p className="mt-2 text-muted-foreground">
          Prikazano {appointments.length} od {total} termina.
        </p>
      </div>
      <div className="min-w-0 overflow-hidden rounded-xl border bg-card">
        <AppointmentsTable appointments={appointments} />
      </div>
      {total > PAGE_SIZE && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          {page > 1 ? (
            <Button asChild variant="outline">
              <Link href={`${base}?page=${page - 1}`}>Prethodna</Link>
            </Button>
          ) : (
            <Button variant="outline" disabled>
              Prethodna
            </Button>
          )}
          <span className="text-sm text-muted-foreground">
            Stranica {page} od {pageCount}
          </span>
          {page < pageCount ? (
            <Button asChild variant="outline">
              <Link href={`${base}?page=${page + 1}`}>Sljedeća</Link>
            </Button>
          ) : (
            <Button variant="outline" disabled>
              Sljedeća
            </Button>
          )}
        </div>
      )}
    </div>
  );
};

export default TerminiPage;
