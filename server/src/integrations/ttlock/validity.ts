import { randomInt } from "node:crypto";
import { toBusinessInstant } from "../../lib/dates.js";

export type PasscodeValidityWindow = {
  startDateMs: number;
  endDateMs: number;
};

export function computePasscodeValidityWindow(
  checkIn: unknown,
  checkOut: unknown,
): PasscodeValidityWindow {
  if (typeof checkIn !== "string" || typeof checkOut !== "string") {
    throw new Error("Reservation check-in and check-out times are required.");
  }
  const startDateMs = Date.parse(toBusinessInstant(checkIn));
  const endDateMs = Date.parse(toBusinessInstant(checkOut));
  if (Number.isNaN(startDateMs) || Number.isNaN(endDateMs)) {
    throw new Error("Reservation check-in or check-out time is invalid.");
  }
  if (endDateMs <= startDateMs) {
    throw new Error("Reservation check-out time must be after check-in time.");
  }
  return { startDateMs, endDateMs };
}

export function generateNumericPasscode(length = 6): string {
  const digits = Math.max(6, Math.min(9, Math.trunc(length)));
  let code = "";
  for (let i = 0; i < digits; i += 1) {
    code += String(randomInt(0, 10));
  }
  return code;
}

export function parseTtlockLockId(value: unknown): number | null {
  if (typeof value === "number" && Number.isInteger(value) && value > 0) {
    return value;
  }
  if (typeof value === "string" && /^\d+$/.test(value.trim())) {
    const parsed = Number(value.trim());
    if (Number.isSafeInteger(parsed) && parsed > 0) {
      return parsed;
    }
  }
  return null;
}
