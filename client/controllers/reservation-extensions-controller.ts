import {
  httpExtendReservation,
  httpGetExtensionOptions,
} from "@/services/repositories/admin-resources-api";

export function fetchStaffExtensionOptions(reservationId: string) {
  return httpGetExtensionOptions(reservationId);
}

export function extendStaffReservation(reservationId: string, hours: number) {
  return httpExtendReservation(reservationId, hours);
}
