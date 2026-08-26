"use server";

import { prisma } from "~/lib/prisma";
import { cache } from "react";
import type { Prisma } from "@prisma/client";

export const getAllAppointments = cache(async (where: Prisma.AppointmentWhereInput) => {
  const appointments = await prisma.appointment.findMany({
    where,
    include: {
      service: true,
      worker: true,
      booking: { select: { id: true, appointments: { select: { id: true } } } },
    },
  });

  return appointments.map((appointment) => ({
    id: appointment.id,
    name: appointment.name,
    startTime: appointment.startTime,
    endTime: appointment.endTime,
    description: appointment.description,
    departmentID: appointment.service.id,
    consultantID: appointment.workerId,
    location: appointment.phone,
    phone: appointment.phone,
    color: appointment.worker.color,
    dateCreated: appointment.dateCreated,
    status: appointment.status,
    userId: appointment.userId,
    clientId: appointment.clientId,
    serviceId: appointment.serviceId,
    workerId: appointment.workerId,
    locationId: appointment.locationId,
    price: appointment.price ?? appointment.service.price,
    bookingId: appointment.bookingId,
    bookingSequence: appointment.bookingSequence,
    bookingSize: appointment.booking?.appointments.length ?? 1,
  }));
});
