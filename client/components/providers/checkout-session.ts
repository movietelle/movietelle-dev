import type {
  Activity,
  AppData,
  BookingAttempt,
  BookingHold,
} from "@/types/domain";
import {
  emptyAppData,
  mergeWorkspaceSettings,
} from "@/services/app-data/defaults";
import type { DataAction } from "@/services/app-data/store";

const CHECKOUT_SESSION_KEY = "movietelle:checkout-attempt:v1";

export type CheckoutSession = { attempt: BookingAttempt; hold: BookingHold };

export function readCheckoutSession(): CheckoutSession | null {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    const raw = window.sessionStorage.getItem(CHECKOUT_SESSION_KEY);
    if (!raw) {
      return null;
    }
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") {
      return null;
    }
    const session = parsed as Partial<CheckoutSession>;
    if (!session.attempt?.id || !session.hold?.id) {
      return null;
    }
    return { attempt: session.attempt, hold: session.hold };
  } catch {
    return null;
  }
}

export function writeCheckoutSession(value: CheckoutSession): void {
  try {
    window.sessionStorage.setItem(CHECKOUT_SESSION_KEY, JSON.stringify(value));
  } catch {}
}

export function clearCheckoutSession(): void {
  try {
    window.sessionStorage.removeItem(CHECKOUT_SESSION_KEY);
  } catch {}
}

export function now(): string {
  return new Date().toISOString();
}

export function normalizeSnapshotData(parsed: AppData): AppData {
  const defaults = emptyAppData();
  return {
    ...defaults,
    ...parsed,
    reservations: parsed.reservations.map((reservation) => ({
      ...reservation,
      confirmationToken: reservation.confirmationToken ?? null,
      pricingSnapshot: reservation.pricingSnapshot ?? null,
      paymentSnapshot: reservation.paymentSnapshot ?? null,
      specialRequests: reservation.specialRequests ?? "",
      additionalGuests: reservation.additionalGuests ?? [],
    })),
    bookingHolds: parsed.bookingHolds ?? defaults.bookingHolds,
    roomBlocks: parsed.roomBlocks ?? defaults.roomBlocks,
    bookingAttempts: parsed.bookingAttempts ?? defaults.bookingAttempts,
    paymentTransactions:
      parsed.paymentTransactions ?? defaults.paymentTransactions,
    roomTypes:
      Array.isArray(parsed.roomTypes) && parsed.roomTypes.length
        ? parsed.roomTypes
        : defaults.roomTypes,
    settings: mergeWorkspaceSettings(parsed.settings),
  };
}

export function activity(
  type: Activity["type"],
  title: string,
  description: string,
  reservationId?: string,
): Activity {
  return {
    id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title,
    description,
    type,
    at: now(),
    reservationId,
  };
}

export function reattachActiveCheckoutSession(
  dispatch: React.Dispatch<DataAction>,
) {
  const saved = readCheckoutSession();
  if (
    saved &&
    saved.attempt.status === "PENDING_PAYMENT" &&
    saved.hold.expiresAt > new Date().toISOString()
  ) {
    dispatch({ type: "booking/hold/add", hold: saved.hold });
    dispatch({ type: "booking/attempt/add", attempt: saved.attempt });
  } else if (saved) {
    clearCheckoutSession();
  }
}
