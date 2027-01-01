import { evaluateAccessEligibility } from "../staff/access-eligibility.js";
import {
  activateGuestCheckIn,
  type ActivateGuestCheckInResult,
} from "../repositories/guest-self-check-in.js";
import {
  loadCheckInRow,
  type CheckInRow,
} from "../repositories/guest-check-in.js";
import {
  computePasscodeValidityWindow,
  generateNumericPasscode,
  getTtlockClient,
  parseTtlockLockId,
  TtlockApiError,
} from "../integrations/ttlock/index.js";
import {
  bookingErrorMessages,
  isReservationExpired,
  normalizeToken,
  type BookingErrorCode,
} from "./booking-errors.js";
import type { ServiceResult } from "./check-in-service.js";

export type GuestActivationResult = {
  reservation: Record<string, unknown>;
  alreadyActive: boolean;
};

class PasscodeProvisioningError extends Error {}

function failure<T>(
  status: number,
  code: BookingErrorCode,
  message: string,
): ServiceResult<T> {
  return { ok: false, status, error: { code, message } };
}

function managerContact(row: CheckInRow): string {
  const phone = row.property_payload?.managerPhone;
  const name = row.property_payload?.managerName;
  const parts = [
    typeof name === "string" && name.trim() ? name.trim() : null,
    typeof phone === "string" && phone.trim() ? phone.trim() : null,
  ].filter(Boolean);
  return parts.length > 0
    ? `You can retry, or contact ${parts.join(" at ")} for help entering.`
    : "You can retry in a moment, or contact the front desk for help entering.";
}

function propertyReleaseConditions(row: CheckInRow): Record<string, unknown> {
  const conditions = row.property_payload?.releaseConditions;
  return conditions && typeof conditions === "object"
    ? (conditions as Record<string, unknown>)
    : {};
}

/**
 * Validates that a guest may activate access without staff help. Returns a
 * guest-facing failure (with the staff-assisted fallback spelled out) or null
 * when activation may proceed.
 */
function activationBlocker(row: CheckInRow): ServiceResult<never> | null {
  const payload = row.reservation_payload;
  if (row.operational_status === "checked_out") {
    return failure(
      409,
      "invalid",
      "This stay has already been checked out, so access can no longer be activated.",
    );
  }
  const registrationStatus = String(
    payload.registrationStatus ?? "not_started",
  );
  if (!["submitted", "under_review", "approved"].includes(registrationStatus)) {
    return failure(
      409,
      "invalid",
      "Complete your registration first, then activate your access.",
    );
  }

  const conditions = propertyReleaseConditions(row);
  const requireIdentityReviewed = conditions.requireIdentityReviewed !== false;
  if (requireIdentityReviewed && registrationStatus !== "approved") {
    return failure(
      409,
      "invalid",
      "The front desk still needs to review your ID. Once approved, your access details will appear here automatically — no need to do anything else.",
    );
  }

  const eligibility = evaluateAccessEligibility({
    propertyPayload: row.property_payload,
    reservationPayload: { ...payload, registrationStatus },
  });
  if (!eligibility.allowed) {
    return failure(
      409,
      "invalid",
      eligibility.reasons.join(" ") || "Access cannot be activated yet.",
    );
  }

  const room = (row.room_payload ?? {}) as Record<string, unknown>;
  const roomStatus = String(room.status ?? "ready");
  if (room.archived === true) {
    return failure(
      409,
      "invalid",
      "Your assigned room is not available yet. Please contact the front desk and they will sort your room right away.",
    );
  }
  if (["blocked", "maintenance"].includes(roomStatus)) {
    return failure(
      409,
      "invalid",
      "Your assigned room is temporarily unavailable. Please contact the front desk and they will help you get settled.",
    );
  }
  if (roomStatus === "cleaning") {
    return failure(
      409,
      "invalid",
      "Housekeeping is preparing your room right now. It will be ready shortly — this page will update once you can activate access.",
    );
  }
  return null;
}

function safeReservation(
  payload: Record<string, unknown>,
): Record<string, unknown> {
  const { notes: _internalNotes, ...safe } = payload;
  return safe;
}

async function issuePasscode(
  row: CheckInRow,
  reservation: Record<string, unknown>,
  room: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const ttlock = getTtlockClient();
  const lockId = parseTtlockLockId(room.ttlockLockId);
  if (!ttlock || lockId === null) {
    // Manual-access property: releasing access is enough; instructions are
    // shown to the guest from the property payload.
    return {};
  }
  let window;
  try {
    window = computePasscodeValidityWindow(
      reservation.checkIn,
      reservation.checkOut,
    );
  } catch (error) {
    throw new PasscodeProvisioningError(
      error instanceof Error
        ? error.message
        : "Your booking times are invalid for door access. Please contact the front desk.",
    );
  }
  try {
    const created = await ttlock.createCustomPasscode({
      lockId,
      passcode: generateNumericPasscode(6),
      name: `Movietelle ${String(reservation.code ?? row.reservation_id)}`.slice(
        0,
        50,
      ),
      startDateMs: window.startDateMs,
      endDateMs: window.endDateMs,
    });
    return {
      accessPasscode: created.passcode,
      accessPasscodeId: created.keyboardPwdId,
      accessPasscodeValidFrom: new Date(created.startDateMs).toISOString(),
      accessPasscodeValidUntil: new Date(created.endDateMs).toISOString(),
      accessPasscodeProvider: "ttlock",
    };
  } catch (error) {
    console.error("guest ttlock passcode creation failed", error);
    const detail = error instanceof TtlockApiError ? ` (${error.message})` : "";
    throw new PasscodeProvisioningError(
      `We could not set up your smart-lock code just now${detail}. ${managerContact(row)}`,
    );
  }
}

/**
 * Guest self-service activation: once registration and booking conditions are
 * satisfied, the guest's own tap releases access, generates the door code
 * (once), and marks the stay checked in. Re-tapping after activation returns
 * the same stay instead of minting a second code.
 */
export async function activateGuestAccess(
  rawToken: string,
): Promise<ServiceResult<GuestActivationResult>> {
  try {
    const token = normalizeToken(rawToken);
    if (!token) {
      return failure(400, "invalid", bookingErrorMessages.invalid);
    }
    const row = await loadCheckInRow(token);
    if (!row) {
      return failure(404, "not_found", bookingErrorMessages.not_found);
    }
    if (isReservationExpired(row.booking_status, row.operational_status)) {
      return failure(410, "expired", bookingErrorMessages.expired);
    }
    if (row.operational_status === "checked_in") {
      return {
        ok: true,
        data: {
          reservation: safeReservation(row.reservation_payload),
          alreadyActive: true,
        },
      };
    }

    const blocker = activationBlocker(row);
    if (blocker) {
      return blocker;
    }

    let result: ActivateGuestCheckInResult;
    try {
      result = await activateGuestCheckIn({
        reservationId: row.reservation_id,
        activatedAt: new Date().toISOString(),
        issuePasscode: (reservation, room) =>
          issuePasscode(row, reservation, room),
      });
    } catch (error) {
      if (error instanceof PasscodeProvisioningError) {
        return failure(502, "invalid", error.message);
      }
      throw error;
    }

    switch (result.kind) {
      case "activated":
        return {
          ok: true,
          data: {
            reservation: safeReservation(result.reservation),
            alreadyActive: false,
          },
        };
      case "already_active":
        return {
          ok: true,
          data: {
            reservation: safeReservation(result.reservation),
            alreadyActive: true,
          },
        };
      case "room_not_ready":
        return failure(
          409,
          "invalid",
          result.status === "cleaning"
            ? "Housekeeping is preparing your room right now. It will be ready shortly — this page will update once you can activate access."
            : "Your assigned room is not ready yet. Please contact the front desk and they will help you get settled.",
        );
      case "conflict":
        return failure(
          409,
          "invalid",
          "This booking changed while activating access. Reload this page and try again.",
        );
      case "not_found":
        return failure(404, "not_found", bookingErrorMessages.not_found);
    }
  } catch (error) {
    console.error("guest self check-in activation failed", error);
    return failure(
      500,
      "invalid",
      "Unable to activate your access right now. Please try again in a moment.",
    );
  }
}
