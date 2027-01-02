import {
  buildExtensionQuote,
  extendReservation,
  type ExtensionContext,
  type ExtensionQuote,
  type ExtensionApplied,
} from "../extensions/extension-service.js";
import {
  parseExtensionHours,
  parseExtensionPaymentMethod,
  parseExtensionPaymentOutcome,
} from "../extensions/extension-options.js";
import { loadCheckInRow } from "../repositories/guest-check-in.js";
import {
  bookingErrorMessages,
  isReservationExpired,
  normalizeToken,
  type BookingErrorCode,
} from "./booking-errors.js";
import type { ServiceResult } from "./check-in-service.js";

function failure<T>(
  status: number,
  code: BookingErrorCode,
  message: string,
): ServiceResult<T> {
  return { ok: false, status, error: { code, message } };
}

function toContext(
  row: NonNullable<Awaited<ReturnType<typeof loadCheckInRow>>>,
): ExtensionContext {
  const payload = row.reservation_payload;
  return {
    reservationId: row.reservation_id,
    organizationId: row.organization_id,
    roomId: row.room_id,
    checkIn: String(payload.checkIn ?? ""),
    checkOut: String(payload.checkOut ?? ""),
    operationalStatus: row.operational_status,
    reservationPayload: payload,
    roomPayload: (row.room_payload as Record<string, unknown>) ?? {},
  };
}

async function loadExtensionContext(
  rawToken: string,
): Promise<
  | { ok: true; context: ExtensionContext }
  | { ok: false; result: ServiceResult<never> }
> {
  const token = normalizeToken(rawToken);
  if (!token) {
    return {
      ok: false,
      result: failure(400, "invalid", bookingErrorMessages.invalid),
    };
  }
  const row = await loadCheckInRow(token);
  if (!row) {
    return {
      ok: false,
      result: failure(404, "not_found", bookingErrorMessages.not_found),
    };
  }
  if (isReservationExpired(row.booking_status, row.operational_status)) {
    return {
      ok: false,
      result: failure(410, "expired", bookingErrorMessages.expired),
    };
  }
  return { ok: true, context: toContext(row) };
}

export async function getGuestExtensionOptions(
  rawToken: string,
): Promise<ServiceResult<ExtensionQuote>> {
  try {
    const loaded = await loadExtensionContext(rawToken);
    if (!loaded.ok) {
      return loaded.result;
    }
    const result = await buildExtensionQuote(loaded.context);
    if (!result.ok) {
      return failure(result.status, result.code, result.message);
    }
    return { ok: true, data: result.data };
  } catch (error) {
    console.error("guest extension quote failed", error);
    return failure(
      500,
      "invalid",
      "Unable to load extension options right now.",
    );
  }
}

export async function extendGuestStay(
  rawToken: string,
  body: unknown,
): Promise<ServiceResult<ExtensionApplied>> {
  try {
    const loaded = await loadExtensionContext(rawToken);
    if (!loaded.ok) {
      return loaded.result;
    }
    const hours = parseExtensionHours(body);
    if (hours === null) {
      return failure(
        400,
        "invalid",
        "Choose a whole-hour extension duration between 1 and 720 hours.",
      );
    }
    const paymentMethod = parseExtensionPaymentMethod(body);
    if (paymentMethod === null) {
      return failure(400, "invalid", "Choose a valid payment method.");
    }
    const result = await extendReservation(
      loaded.context,
      hours,
      {
        source: "guest",
        name: "Guest portal",
      },
      {
        method: paymentMethod,
        outcome: parseExtensionPaymentOutcome(body),
      },
    );
    if (!result.ok) {
      return failure(result.status, result.code, result.message);
    }
    return { ok: true, data: result.data };
  } catch (error) {
    console.error("guest extension failed", error);
    return failure(500, "invalid", "Unable to extend this stay right now.");
  }
}
