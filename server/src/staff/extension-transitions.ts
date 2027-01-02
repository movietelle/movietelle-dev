import {
  parseExtensionHours,
  parseExtensionPaymentMethod,
} from "../extensions/extension-options.js";
import {
  buildExtensionQuote,
  extendReservation,
  type ExtensionApplied,
  type ExtensionContext,
  type ExtensionQuote,
} from "../extensions/extension-service.js";
import { loadStaffReservation } from "../repositories/staff-reservations.js";
import { getStaffProfile } from "./staff-profile-store.js";

export type StaffExtensionResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: number; error: { message: string } };

type StaffActor = { userId: string; email: string | null };

async function resolveStaffName(actor: StaffActor): Promise<string> {
  const profile = await getStaffProfile(actor.userId).catch(() => null);
  const name = [profile?.firstName, profile?.lastName]
    .filter((part): part is string => Boolean(part && part.trim()))
    .join(" ")
    .trim();
  if (name) {
    return name;
  }
  const emailPrefix = actor.email
    ?.split("@")[0]
    ?.replace(/[._-]+/g, " ")
    .trim();
  if (emailPrefix) {
    return emailPrefix.charAt(0).toUpperCase() + emailPrefix.slice(1);
  }
  return "Front desk";
}

function toContext(
  row: NonNullable<Awaited<ReturnType<typeof loadStaffReservation>>>,
): ExtensionContext {
  return {
    reservationId: row.reservation_id,
    organizationId: "",
    roomId: row.room_id,
    checkIn: String(row.reservation_payload.checkIn ?? ""),
    checkOut: String(row.reservation_payload.checkOut ?? ""),
    operationalStatus: row.operational_status,
    reservationPayload: row.reservation_payload,
    roomPayload: row.room_payload,
  };
}

export async function getStaffExtensionOptions(
  reservationId: string,
  organizationId: string,
): Promise<StaffExtensionResult<ExtensionQuote>> {
  const row = await loadStaffReservation(reservationId, organizationId);
  if (!row) {
    return {
      ok: false,
      status: 404,
      error: { message: "Reservation not found." },
    };
  }
  const context = { ...toContext(row), organizationId };
  const result = await buildExtensionQuote(context);
  if (!result.ok) {
    return {
      ok: false,
      status: result.status,
      error: { message: result.message },
    };
  }
  return { ok: true, data: result.data };
}

export async function extendStaffReservation(
  reservationId: string,
  organizationId: string,
  body: unknown,
  actor: StaffActor,
): Promise<StaffExtensionResult<ExtensionApplied>> {
  const row = await loadStaffReservation(reservationId, organizationId);
  if (!row) {
    return {
      ok: false,
      status: 404,
      error: { message: "Reservation not found." },
    };
  }
  const hours = parseExtensionHours(body);
  if (hours === null) {
    return {
      ok: false,
      status: 400,
      error: {
        message:
          "Choose a whole-hour extension duration between 1 and 720 hours.",
      },
    };
  }
  const paymentMethod = parseExtensionPaymentMethod(body);
  if (paymentMethod === null) {
    return {
      ok: false,
      status: 400,
      error: { message: "Choose a valid payment method." },
    };
  }
  const name = await resolveStaffName(actor);
  const context = { ...toContext(row), organizationId };
  // Staff extensions record the payment collected at the desk.
  const result = await extendReservation(
    context,
    hours,
    {
      source: "staff",
      name,
    },
    { method: paymentMethod, outcome: "success" },
  );
  if (!result.ok) {
    return {
      ok: false,
      status: result.status,
      error: { message: result.message },
    };
  }
  return { ok: true, data: result.data };
}
