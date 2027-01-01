import { buildCheckoutHousekeepingTask } from "../housekeeping/turnover.js";
import { completeReservationCheckout } from "../repositories/shared-reservation-checkout.js";
import type { StaffReservationRow } from "../repositories/staff-reservations.js";

export async function applyStaffCheckout(row: StaffReservationRow): Promise<{
  reservation: Record<string, unknown>;
  checkOut: Record<string, unknown>;
  room: Record<string, unknown>;
  task: Record<string, unknown>;
}> {
  const completedAt = new Date().toISOString();
  const reservation = {
    ...row.reservation_payload,
    operationalStatus: "checked_out",
    lifecycleStatus: "CHECKED_OUT",
    checkedOutAt: completedAt,
  };
  const checkOut = {
    id: `cout-${row.reservation_id}-${Date.now()}`,
    reservationId: row.reservation_id,
    completedAt,
    completedBy: "Front desk · You",
    inventoryConfirmed: true,
    notes: "Departure confirmed from the operations queue.",
  };
  const roomPayload = {
    ...row.room_payload,
    status: "cleaning",
    readinessNote: "Awaiting housekeeping after guest departure",
  };
  const task = buildCheckoutHousekeepingTask({
    reservationId: row.reservation_id,
    checkoutId: checkOut.id,
    roomId: row.room_id,
    roomName:
      typeof row.room_payload?.name === "string" ? row.room_payload.name : null,
    completedAt,
  });

  await completeReservationCheckout({
    reservationId: row.reservation_id,
    roomId: row.room_id,
    expectedOperationalStatus: row.operational_status,
    checkIn: String(row.reservation_payload.checkIn ?? ""),
    checkOut: String(row.reservation_payload.checkOut ?? ""),
    reservation,
    roomPayload,
    housekeepingTask: task,
  });

  return {
    reservation,
    checkOut,
    room: { ...roomPayload, id: row.room_id },
    task,
  };
}
