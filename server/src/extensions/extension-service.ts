import { netPaid } from "../admin/payment-summary.js";
import { snapshotForAvailability } from "../admin/reservation-stay-patch.js";
import { isPhysicalRoomAvailable } from "../booking/availability.js";
import { processSimulatedPayment } from "../booking/payment.js";
import { bookingId } from "../booking/records.js";
import type {
  PaymentMethod,
  SimulatedPaymentOutcome,
} from "../booking/types.js";
import { calculateStayPricing } from "../booking/pricing.js";
import {
  DEFAULT_MINIMUM_BOOKING_HOURS,
  MAX_BOOKING_HOURS,
  addHours,
  hoursBetween,
} from "../lib/dates.js";
import { asArray, asRecord } from "../lib/unknown.js";
import { findRoomTypePayload } from "../repositories/admin-reservation-stay.js";
import {
  upsertPaymentPayload,
  upsertPaymentTransactionPayload,
} from "../repositories/booking-checkout.js";
import {
  expireStaleHoldLocks,
  syncReservationStayLock,
} from "../repositories/booking-room-locks.js";
import { updateReservationCheckoutForExtension } from "../repositories/reservation-extensions.js";
import { runInTransaction } from "../repositories/shared-transaction.js";
import { buildAppSnapshot } from "../snapshot/build-app-snapshot.js";
import {
  computePasscodeValidityWindow,
  getTtlockClient,
  parseTtlockLockId,
} from "../integrations/ttlock/index.js";
import {
  extensionDurationHours,
  extensionDurationLabel,
} from "./extension-options.js";

export type ExtensionErrorCode = "not_found" | "expired" | "invalid";

export type ExtensionFailure = {
  ok: false;
  status: number;
  code: ExtensionErrorCode;
  message: string;
};

export type ExtensionResult<T> = { ok: true; data: T } | ExtensionFailure;

export type ExtensionContext = {
  reservationId: string;
  organizationId: string;
  roomId: string;
  checkIn: string;
  checkOut: string;
  operationalStatus: string;
  reservationPayload: Record<string, unknown>;
  roomPayload: Record<string, unknown>;
};

export type ExtensionOption = {
  hours: number;
  label: string;
  newCheckOut: string;
  totalHours: number;
  additionalCost: number;
  newTotal: number;
  available: boolean;
  reason: string | null;
};

export type ExtensionQuote = {
  reservationId: string;
  checkIn: string;
  currentCheckOut: string;
  currentTotal: number;
  options: ExtensionOption[];
};

export type StayExtensionRecord = {
  id: string;
  hours: number;
  previousCheckOut: string;
  checkOut: string;
  additionalCost: number;
  totalAmount: number;
  extendedAt: string;
  extendedBy: string;
  source: "guest" | "staff";
};

export type ExtensionApplied = {
  reservation: Record<string, unknown>;
  extension: StayExtensionRecord;
  additionalCost: number;
  newTotal: number;
  balance: number;
  chargedAmount: number;
};

export type ExtensionPayment = {
  method: PaymentMethod;
  outcome?: SimulatedPaymentOutcome;
};

export type ExtensionActor = {
  source: "guest" | "staff";
  name: string;
};

class ExtensionInventoryConflict extends Error {}
class ExtensionVersionConflict extends Error {}

function failure(
  status: number,
  code: ExtensionErrorCode,
  message: string,
): ExtensionFailure {
  return { ok: false, status, code, message };
}

function ensureExtendable(ctx: ExtensionContext): ExtensionFailure | null {
  if (ctx.operationalStatus !== "checked_in") {
    return failure(
      409,
      "invalid",
      "Only a checked-in stay can be extended from here. Contact the front desk if your arrival is still pending.",
    );
  }
  return null;
}

type PricingBasis = {
  snapshot: Awaited<ReturnType<typeof buildAppSnapshot>>;
  hourlyRate: number;
  minimumHours: number;
  pricingSettings: {
    taxRatePercent: number;
    depositPolicy: "percentage" | "fixed";
    depositValue: number;
  };
  paymentOption: "full";
};

async function loadPricingBasis(ctx: ExtensionContext): Promise<PricingBasis> {
  const snapshot = await buildAppSnapshot(ctx.organizationId);
  const roomTypePayload = asRecord(
    await findRoomTypePayload(String(ctx.roomPayload.roomTypeId ?? "")),
  );
  // Public checkout sells the room type rate; stay edits price from the same
  // source instead of a physical-room override.
  const hourlyRate = Number(
    roomTypePayload.baseRate ?? ctx.roomPayload.ratePerNight ?? 0,
  );
  const settings = asRecord(snapshot.settings);
  const paymentOption = "full" as const;
  return {
    snapshot,
    hourlyRate,
    minimumHours: Number(
      settings.minimumHours ?? DEFAULT_MINIMUM_BOOKING_HOURS,
    ),
    pricingSettings: {
      taxRatePercent: Number(settings.taxRatePercent ?? 12),
      depositPolicy:
        settings.depositPolicy === "fixed" ? "fixed" : "percentage",
      depositValue: Number(settings.depositValue ?? 30),
    },
    paymentOption,
  };
}

function priceCheckout(basis: PricingBasis, checkIn: string, checkOut: string) {
  return calculateStayPricing({
    hourlyRate: basis.hourlyRate,
    checkIn,
    checkOut,
    settings: basis.pricingSettings,
    paymentOption: basis.paymentOption,
  });
}

/**
 * Returns the bookable extension durations for the current stay with the
 * additional cost and live availability of each resulting check-out.
 */
export async function buildExtensionQuote(
  ctx: ExtensionContext,
): Promise<ExtensionResult<ExtensionQuote>> {
  const stateError = ensureExtendable(ctx);
  if (stateError) {
    return stateError;
  }
  const basis = await loadPricingBasis(ctx);
  const currentTotal = Number(ctx.reservationPayload.totalAmount ?? 0);
  const currentHours = hoursBetween(ctx.checkIn, ctx.checkOut);
  const availability = snapshotForAvailability(basis.snapshot);
  const now = new Date().toISOString();

  const options = extensionDurationHours(basis.minimumHours, currentHours).map(
    (hours): ExtensionOption => {
      const newCheckOut = addHours(ctx.checkOut, hours);
      const totalHours = hoursBetween(ctx.checkIn, newCheckOut);
      const pricing = priceCheckout(basis, ctx.checkIn, newCheckOut);
      const available = isPhysicalRoomAvailable(
        availability,
        ctx.roomId,
        ctx.checkIn,
        newCheckOut,
        now,
        undefined,
        ctx.reservationId,
      );
      return {
        hours,
        label: extensionDurationLabel(hours),
        newCheckOut,
        totalHours,
        additionalCost: Math.max(0, pricing.total - currentTotal),
        newTotal: pricing.total,
        available,
        reason: available
          ? null
          : "Unavailable for these dates because of another booking, hold, or room block.",
      };
    },
  );

  return {
    ok: true,
    data: {
      reservationId: ctx.reservationId,
      checkIn: ctx.checkIn,
      currentCheckOut: ctx.checkOut,
      currentTotal,
      options,
    },
  };
}

/**
 * Extends the check-out of a checked-in reservation by a whole number of
 * hours. Availability is checked against the same snapshot/locking logic as
 * booking, and the reservation row is updated with an optimistic check-out
 * predicate so concurrent extensions cannot silently overwrite each other.
 */
export async function extendReservation(
  ctx: ExtensionContext,
  requestedHours: number,
  actor: ExtensionActor,
  payment: ExtensionPayment = { method: "GCash", outcome: "success" },
): Promise<ExtensionResult<ExtensionApplied>> {
  const stateError = ensureExtendable(ctx);
  if (stateError) {
    return stateError;
  }
  if (!Number.isInteger(requestedHours) || requestedHours < 1) {
    return failure(400, "invalid", "Choose a valid extension duration.");
  }

  const currentHours = hoursBetween(ctx.checkIn, ctx.checkOut);
  if (currentHours + requestedHours > MAX_BOOKING_HOURS) {
    return failure(
      400,
      "invalid",
      "An extension cannot make the stay longer than 30 days. Contact the front desk for a longer stay.",
    );
  }

  const newCheckOut = addHours(ctx.checkOut, requestedHours);
  if (newCheckOut <= ctx.checkOut) {
    return failure(
      400,
      "invalid",
      "The new check-out must be later than the current one.",
    );
  }

  const basis = await loadPricingBasis(ctx);
  const nowIso = new Date().toISOString();

  // Authoritative application-level availability check (same gate as booking
  // and staff stay edits), ignoring this reservation's own dates.
  const availability = snapshotForAvailability(basis.snapshot);
  if (
    !isPhysicalRoomAvailable(
      availability,
      ctx.roomId,
      ctx.checkIn,
      newCheckOut,
      nowIso,
      undefined,
      ctx.reservationId,
    )
  ) {
    return failure(
      409,
      "invalid",
      "That room is not available for the extended time. Another reservation, hold, or room block overlaps the new check-out.",
    );
  }

  const pricing = priceCheckout(basis, ctx.checkIn, newCheckOut);
  const currentPayload = asRecord(ctx.reservationPayload);
  const currentTotal = Number(currentPayload.totalAmount ?? 0);
  const additionalCost = Math.max(0, pricing.total - currentTotal);

  // Extensions are paid in full upfront: the amount due is the new total
  // minus everything already collected (which also clears any legacy
  // balance), so a successful extension always leaves a zero balance.
  const reservationPayments = asArray<unknown>(basis.snapshot.payments)
    .map((existing) => asRecord(existing))
    .filter((existing) => existing.reservationId === ctx.reservationId);
  const paidAmount = reservationPayments.length
    ? netPaid(reservationPayments)
    : Math.max(0, currentTotal - Number(currentPayload.balance ?? 0));
  const chargedAmount = Math.max(0, pricing.total - paidAmount);
  const balance = 0;
  const paymentStatus = "paid";
  const extensionId = `ext_${ctx.reservationId}_${Date.now()}`;

  let paymentRecord: Record<string, unknown> | null = null;
  let transactionRecord: Record<string, unknown> | null = null;
  if (chargedAmount > 0) {
    const charge = await processSimulatedPayment({
      attemptId: extensionId,
      amount: chargedAmount,
      currency: "PHP",
      method: payment.method,
      description: `Stay extension payment for reservation ${ctx.reservationId}`,
      outcome: payment.outcome ?? "success",
    });
    if (charge.state !== "SUCCEEDED") {
      return failure(
        402,
        "invalid",
        "Payment could not be completed, so the extension was not applied. Try again.",
      );
    }
    paymentRecord = {
      id: bookingId("pay"),
      reservationId: ctx.reservationId,
      amount: chargedAmount,
      method: payment.method,
      status: "paid",
      paidAt: charge.processedAt,
      reference: charge.reference,
      refundedAmount: 0,
    };
    transactionRecord = {
      id: bookingId("txn"),
      attemptId: extensionId,
      reservationId: ctx.reservationId,
      kind: "charge",
      state: "SUCCEEDED",
      amount: chargedAmount,
      method: payment.method,
      reference: charge.reference,
      refundedAmount: 0,
      note: "Extension paid in full upfront.",
    };
  }

  // Extend smart-lock validity when a passcode was issued. The payload field
  // is always extended; the provider call below is best-effort.
  let passcodeWindow: { startDateMs: number; endDateMs: number } | null = null;
  let accessPasscodeValidUntil: string | null = null;
  if (
    currentPayload.accessPasscodeId !== undefined ||
    currentPayload.accessPasscode
  ) {
    try {
      passcodeWindow = computePasscodeValidityWindow(ctx.checkIn, newCheckOut);
      accessPasscodeValidUntil = new Date(
        passcodeWindow.endDateMs,
      ).toISOString();
    } catch {
      passcodeWindow = null;
    }
  }

  const extension: StayExtensionRecord = {
    id: extensionId,
    hours: requestedHours,
    previousCheckOut: ctx.checkOut,
    checkOut: newCheckOut,
    additionalCost,
    totalAmount: pricing.total,
    extendedAt: nowIso,
    extendedBy: actor.name,
    source: actor.source,
  };

  const previousExtensions = Array.isArray(currentPayload.extensions)
    ? (currentPayload.extensions as unknown[])
    : [];

  const reservation: Record<string, unknown> = {
    ...currentPayload,
    checkOut: newCheckOut,
    totalAmount: pricing.total,
    balance,
    paymentStatus,
    pricingSnapshot: {
      hourlyRate: pricing.hourlyRate,
      hours: pricing.hours,
      subtotal: pricing.subtotal,
      taxRatePercent: pricing.taxRatePercent,
      taxAmount: pricing.taxAmount,
      total: pricing.total,
      paymentOption: pricing.paymentOption,
      depositPolicy: pricing.depositPolicy,
      depositValue: pricing.depositValue,
      dueNow: pricing.dueNow,
      remainingBalance: pricing.remainingBalance,
      capturedAt: nowIso,
    },
    paymentSnapshot: {
      ...asRecord(currentPayload.paymentSnapshot),
      ...(paymentRecord ? { method: payment.method } : {}),
      option: "full",
      amountPaid: paidAmount + chargedAmount,
      remainingBalance: 0,
      status: paymentStatus,
      reference: paymentRecord
        ? String(paymentRecord.reference)
        : asRecord(currentPayload.paymentSnapshot).reference,
      paidAt: paymentRecord
        ? String(paymentRecord.paidAt)
        : asRecord(currentPayload.paymentSnapshot).paidAt,
    },
    extensions: [...previousExtensions, extension],
    ...(accessPasscodeValidUntil ? { accessPasscodeValidUntil } : {}),
  };

  try {
    await runInTransaction(async (client) => {
      await expireStaleHoldLocks(client);
      const lockOk = await syncReservationStayLock(client, {
        reservationId: ctx.reservationId,
        roomId: ctx.roomId,
        checkIn: ctx.checkIn,
        checkOut: newCheckOut,
        active: true,
      });
      if (!lockOk) {
        throw new ExtensionInventoryConflict();
      }
      const saved = await updateReservationCheckoutForExtension(client, {
        reservationId: ctx.reservationId,
        expectedCheckOut: ctx.checkOut,
        reservation,
      });
      if (!saved) {
        throw new ExtensionVersionConflict();
      }
      if (paymentRecord) {
        await upsertPaymentPayload(client, paymentRecord);
      }
      if (transactionRecord) {
        await upsertPaymentTransactionPayload(client, transactionRecord);
      }
    });
  } catch (error) {
    if (error instanceof ExtensionInventoryConflict) {
      return failure(
        409,
        "invalid",
        "That room was just booked for the extended time by another reservation. Choose a shorter extension.",
      );
    }
    if (error instanceof ExtensionVersionConflict) {
      return failure(
        409,
        "invalid",
        "This stay changed while extending it. Reload the reservation and try again.",
      );
    }
    throw error;
  }

  if (passcodeWindow) {
    const ttlock = getTtlockClient();
    const lockId = parseTtlockLockId(ctx.roomPayload?.ttlockLockId);
    const keyboardPwdId = currentPayload.accessPasscodeId;
    if (
      ttlock &&
      lockId !== null &&
      typeof keyboardPwdId === "number" &&
      Number.isInteger(keyboardPwdId)
    ) {
      try {
        await ttlock.changePasscodeValidity({
          lockId,
          keyboardPwdId,
          startDateMs: passcodeWindow.startDateMs,
          endDateMs: passcodeWindow.endDateMs,
        });
      } catch (error) {
        // The extension is already committed; a lock-provider failure must not
        // undo it. Staff can re-issue access from the reservation desk.
        console.error("ttlock passcode extension failed", error);
      }
    }
  }

  return {
    ok: true,
    data: {
      reservation,
      extension,
      additionalCost,
      newTotal: pricing.total,
      balance,
      chargedAmount,
    },
  };
}
