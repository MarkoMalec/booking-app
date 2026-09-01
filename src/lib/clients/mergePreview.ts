import type { AppointmentStatus } from "@prisma/client";
import { prisma } from "../prisma.ts";
import type { MergeableClient } from "./merge.ts";
import { completedAppointmentWhere } from "../scheduling/appointmentStatus.ts";

/**
 * What the merge dialog needs to show before anybody commits to anything:
 * how much history each duplicate is carrying, and what it is worth.
 *
 * There is no payments table -- money in this product lives on the appointment
 * -- so "spent" is the sum of completed appointments, the same basis the
 * dashboard's revenue figures use.
 */

const CANCELLED_STATUSES: AppointmentStatus[] = [
  "CANCELLED_CLIENT",
  "CANCELLED_SALON",
];

export type MergeCandidate = MergeableClient & {
  upcomingAppointments: number;
  completedAppointments: number;
  bookings: number;
  openWaitlistEntries: number;
  totalSpent: number;
  lastVisit: Date | null;
};

export async function loadMergeCandidates(
  businessId: string,
  clientIds: string[],
): Promise<MergeCandidate[]> {
  const scope = { clientId: { in: clientIds }, businessId };
  const [clients, completed, upcoming, waiting] = await Promise.all([
    prisma.client.findMany({
      where: { id: { in: clientIds }, businessId, deletedAt: null },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        name: true,
        phone: true,
        email: true,
        notes: true,
        createdAt: true,
        _count: { select: { appointments: true, bookings: true } },
      },
    }),
    prisma.appointment.groupBy({
      by: ["clientId"],
      // "Actually happened" is now the clock plus the exceptions, not a
      // status somebody remembered to set.
      where: { ...scope, ...completedAppointmentWhere() },
      _count: { _all: true },
      _sum: { price: true },
      _max: { startTime: true },
    }),
    prisma.appointment.groupBy({
      by: ["clientId"],
      where: {
        ...scope,
        startTime: { gte: new Date() },
        status: { notIn: CANCELLED_STATUSES },
      },
      _count: { _all: true },
    }),
    prisma.waitlistEntry.groupBy({
      by: ["clientId"],
      where: { ...scope, status: { in: ["ACTIVE", "OFFERED"] } },
      _count: { _all: true },
    }),
  ]);

  const completedByClient = new Map(
    completed.map((row) => [row.clientId, row] as const),
  );
  const upcomingByClient = new Map(
    upcoming.map((row) => [row.clientId, row._count._all] as const),
  );
  const waitingByClient = new Map(
    waiting.map((row) => [row.clientId, row._count._all] as const),
  );

  return clients.map((client) => {
    const done = completedByClient.get(client.id);
    return {
      id: client.id,
      name: client.name,
      phone: client.phone,
      email: client.email,
      notes: client.notes,
      createdAt: client.createdAt,
      appointmentCount: client._count.appointments,
      bookings: client._count.bookings,
      completedAppointments: done?._count._all ?? 0,
      upcomingAppointments: upcomingByClient.get(client.id) ?? 0,
      openWaitlistEntries: waitingByClient.get(client.id) ?? 0,
      totalSpent: done?._sum.price ?? 0,
      lastVisit: done?._max.startTime ?? null,
    };
  });
}
