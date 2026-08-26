// Scheduler adapters: convert between DB Appointment records and Scheduler event objects.
// Keeping times as Date instances (assumed UTC from DB) and letting ScheduleComponent handle timezone display.

export interface DbAppointment {
  id: string;
  userId: string | null;
  clientId?: string | null;
  serviceId: number;
  workerId: number;
  locationId: string;
  dateCreated: Date;
  startTime: Date; // stored in DB (UTC or local)
  endTime: Date;
  name: string;
  phone: string;
  description: string | null;
  price?: number | null;
  status: string;
  bookingId?: string | null;
  bookingSequence?: number | null;
  bookingSize?: number;
  worker?: { color?: string | null };
  service?: { price: number; name: string };
}

export interface SchedulerEvent {
  id: string;
  name: string;
  startTime: Date;
  endTime: Date;
  description?: string | null;
  consultantID: number; // workerId mapping for scheduler resource
  departmentID: number; // serviceId mapping for scheduler resource
  phone?: string;
  color?: string | null;
  dateCreated: Date;
  status: string;
  userId: string | null;
  clientId?: string | null;
  serviceId: number;
  workerId: number;
  locationId: string;
  price?: number | null;
  bookingId?: string | null;
  bookingSequence?: number | null;
  bookingSize?: number;
}

// DB -> Scheduler event mapping
export function dbAppointmentToEvent(a: DbAppointment): SchedulerEvent {
  return {
    id: a.id,
    name: a.name,
    startTime: new Date(a.startTime),
    endTime: new Date(a.endTime),
    description: a.description ?? undefined,
    consultantID: a.workerId,
    departmentID: a.serviceId,
    phone: a.phone,
    color: a.worker?.color ?? undefined,
    dateCreated: new Date(a.dateCreated),
    status: a.status,
    userId: a.userId,
    clientId: a.clientId,
    serviceId: a.serviceId,
    workerId: a.workerId,
    locationId: a.locationId,
    price: a.price ?? a.service?.price ?? undefined,
    bookingId: a.bookingId,
    bookingSequence: a.bookingSequence,
    bookingSize: a.bookingSize,
  };
}

// Bulk mapping helper
export function dbAppointmentsToEvents(
  list: DbAppointment[],
): SchedulerEvent[] {
  return list.map(dbAppointmentToEvent);
}

// Scheduler event -> API DTO for create/update
export interface AppointmentSaveDTO {
  id?: string; // only for update/delete
  serviceId: number;
  workerId: number;
  locationId?: string;
  startTime: Date;
  endTime: Date;
  name: string;
  phone: string;
  description?: string;
}

export function eventToSaveDto(ev: SchedulerEvent): AppointmentSaveDTO {
  return {
    id: ev.id,
    serviceId: ev.departmentID,
    workerId: ev.consultantID,
    locationId: ev.locationId,
    startTime: ev.startTime,
    endTime: ev.endTime,
    name: ev.name,
    phone: ev.phone ?? "",
    description: ev.description ?? "",
  };
}

// Utility to merge an updated partial DB record into existing event
export function mergeDbIntoEvent(
  ev: SchedulerEvent,
  db: Partial<DbAppointment>,
): SchedulerEvent {
  return {
    ...ev,
    ...(db.id ? { id: db.id } : {}),
    ...(db.name ? { name: db.name } : {}),
    ...(db.startTime ? { startTime: new Date(db.startTime) } : {}),
    ...(db.endTime ? { endTime: new Date(db.endTime) } : {}),
    ...(db.description !== undefined ? { description: db.description } : {}),
    ...(db.workerId !== undefined
      ? { consultantID: db.workerId, workerId: db.workerId }
      : {}),
    ...(db.locationId !== undefined ? { locationId: db.locationId } : {}),
    ...(db.serviceId !== undefined
      ? { departmentID: db.serviceId, serviceId: db.serviceId }
      : {}),
    ...(db.phone !== undefined ? { phone: db.phone } : {}),
    ...(db.price !== undefined ? { price: db.price } : {}),
    ...(db.status !== undefined ? { status: db.status } : {}),
    ...(db.worker?.color !== undefined ? { color: db.worker.color } : {}),
  };
}
