import type { Prisma } from "@prisma/client";
import { prisma } from "~/lib/prisma";

type AppointmentReadOptions = {
  skip?: number;
  take?: number;
  orderBy?: Prisma.AppointmentOrderByWithRelationInput;
};

export async function getAllAppointments(
  where: Prisma.AppointmentWhereInput,
  options: AppointmentReadOptions = {},
) {
  const appointments = await prisma.appointment.findMany({
    relationLoadStrategy: "join",
    where,
    skip: options.skip,
    take: options.take,
    orderBy: options.orderBy ?? { startTime: "asc" },
    select: {
      id: true,
      name: true,
      startTime: true,
      endTime: true,
      unattendedStartsAt: true,
      unattendedEndsAt: true,
      description: true,
      phone: true,
      email: true,
      dateCreated: true,
      updatedAt: true,
      status: true,
      userId: true,
      clientId: true,
      serviceId: true,
      workerId: true,
      locationId: true,
      price: true,
      bookingId: true,
      bookingSequence: true,
      service: { select: { id: true, price: true } },
      worker: { select: { color: true } },
      booking: {
        select: { id: true, _count: { select: { appointments: true } } },
      },
    },
  });

  return appointments.map((appointment) => ({
    id: appointment.id,
    name: appointment.name,
    startTime: appointment.startTime,
    endTime: appointment.endTime,
    unattendedStartsAt: appointment.unattendedStartsAt,
    unattendedEndsAt: appointment.unattendedEndsAt,
    description: appointment.description,
    departmentID: appointment.service.id,
    consultantID: appointment.workerId,
    location: appointment.phone,
    phone: appointment.phone,
    email: appointment.email,
    color: appointment.worker.color,
    dateCreated: appointment.dateCreated,
    updatedAt: appointment.updatedAt,
    status: appointment.status,
    userId: appointment.userId,
    clientId: appointment.clientId,
    serviceId: appointment.serviceId,
    workerId: appointment.workerId,
    locationId: appointment.locationId,
    price: appointment.price ?? appointment.service.price,
    bookingId: appointment.bookingId,
    bookingSequence: appointment.bookingSequence,
    bookingSize: appointment.booking?._count.appointments ?? 1,
  }));
}
