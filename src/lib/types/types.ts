import { AppointmentStatus, WorkerService } from "@prisma/client";

export interface ServiceWorker {
  id: number;
  name: string;
  email?: string | null;
  image?: string | null;
  groupId?: WorkerService[] | Services[];
  color?: string | null;
  bio?: string | null;
  userId: string;
  customDuration: number;
}

export interface Services {
  id: number;
  name: string;
  price: number;
  duration: number;
  description: string | null;
  categoryId?: string | null;
  color?: string;
  serviceId?: string;
  workers: ServiceWorker[];
}

export interface ServiceCategories {
  id: string;
  name: string;
  services: Services[];
}

export interface ScheduleAppointmentType {
  id: string;
  name: string;
  userId: string | null;
  serviceId: number;
  workerId: number;
  dateCreated: Date;
  startTime: Date;
  endTime: Date;
  phone: string;
  description: string | null;
  price: number | null;
  status: AppointmentStatus;
}

// Services that worker has
export interface WorkerServices {
  id: number;
  name: string;
  price: number;
  duration: number;
  description: string | null;
  serviceId?: string;
  workers: ServiceWorker[];
}

export interface CurrentAppointment {
  id: string;
  name: string;
  // Id: number;
  userId: string | null;
  serviceId: number;
  workerId: number;
  dateCreated: Date;
  startTime: Date;
  endTime: Date;
  phone: string;
  description: string | null;
  price: number | null;
  status: AppointmentStatus;
}
