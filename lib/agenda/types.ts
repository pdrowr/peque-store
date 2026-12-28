export type Shift = [start: number, end: number];

export type AgendaConfig = { enabled: boolean; lead_hours: number; horizon_days: number; blocks: number[]; visit_minutes: number; feet_worker_id: string | null };
export type Service = { id: string; name: string; category: string; minutes: number; price_usd: number; active: boolean; is_addon: boolean; per_unit: boolean; line_ids: string[] };
export type MinutesBy = Record<string, number>;
export type WorkerHours = { worker_id: string; weekday: number; shifts: Shift[] };
export type Exception = { id: string; day: string; worker_id: string | null; shifts: Shift[] };

export type AppointmentStatus = "pending" | "confirmed" | "done" | "rejected" | "cancelled" | "no_show";
export const STATUS_LABEL: Record<AppointmentStatus, string> = { pending: "Por aprobar", confirmed: "Confirmada", done: "Atendida", rejected: "Rechazada", cancelled: "Cancelada", no_show: "No asistió" };
export type AppointmentItem = { id: string; appointment_id: string; service_id: string | null; line_id: string; name: string; minutes: number; price_usd: number };
export type Appointment = {
  id: string;
  worker_id: string;
  day: string;
  starts: number;
  ends: number;
  client_name: string;
  client_phone: string | null;
  status: AppointmentStatus;
  visit_id: string | null;
  items: AppointmentItem[];
};
export type BookedItem = AppointmentItem & { quantity: number; is_split?: boolean };
export type GroupedAppointment = Omit<Appointment, "items"> & { group_id: string; shared?: boolean; reminded_at?: string | null; items: BookedItem[] };
export type Busy = { worker_id: string; day: string; starts: number; ends: number };

export type PublicService = Pick<Service, "id" | "name" | "category" | "price_usd" | "is_addon" | "per_unit"> & { worker_ids: string[] };
export type OpenDay = { day: string; starts: number[] };

export const HOLDS_SLOT: AppointmentStatus[] = ["pending", "confirmed", "done"];
