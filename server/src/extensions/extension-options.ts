import { MAX_BOOKING_HOURS } from "../lib/dates.js";
import type {
  PaymentMethod,
  SimulatedPaymentOutcome,
} from "../booking/types.js";

export const EXTENSION_INCREMENT_HOURS = [1, 2, 4, 8, 24] as const;

export function extensionDurationHours(
  minimumHours: number,
  currentStayHours: number,
): number[] {
  const candidates = new Set<number>(EXTENSION_INCREMENT_HOURS);
  if (
    Number.isInteger(minimumHours) &&
    minimumHours >= 1 &&
    minimumHours <= 24
  ) {
    candidates.add(minimumHours);
  }
  const roomLeft = MAX_BOOKING_HOURS - Math.max(0, currentStayHours);
  return [...candidates]
    .filter((hours) => hours >= 1 && hours <= roomLeft)
    .toSorted((a, b) => a - b);
}

export function extensionDurationLabel(hours: number): string {
  if (hours === 24) {
    return "Extend by 1 day";
  }
  if (hours > 24 && hours % 24 === 0) {
    return `Extend by ${hours / 24} days`;
  }
  return `Extend by ${hours} ${hours === 1 ? "hour" : "hours"}`;
}

export function parseExtensionHours(body: unknown): number | null {
  const record = (body ?? {}) as Record<string, unknown>;
  const raw = record.hours ?? record.durationHours;
  const parsed = typeof raw === "string" ? Number(raw) : raw;
  if (
    typeof parsed !== "number" ||
    !Number.isInteger(parsed) ||
    parsed < 1 ||
    parsed > MAX_BOOKING_HOURS
  ) {
    return null;
  }
  return parsed;
}

export function parseExtensionPaymentMethod(
  body: unknown,
): PaymentMethod | null {
  const record = (body ?? {}) as Record<string, unknown>;
  const raw = record.paymentMethod ?? record.method;
  if (raw === undefined || raw === null || raw === "") {
    return "GCash";
  }
  return raw === "GCash" || raw === "QR Ph" ? raw : null;
}

export function parseExtensionPaymentOutcome(
  body: unknown,
): SimulatedPaymentOutcome {
  const record = (body ?? {}) as Record<string, unknown>;
  return record.outcome === "failure" || record.outcome === "cancelled"
    ? record.outcome
    : "success";
}
