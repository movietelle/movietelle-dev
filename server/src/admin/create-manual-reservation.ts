import { calculateStayPricing, toPricingSnapshot } from "../booking/pricing.js";
import {
  bookingId,
  bookingReference,
  confirmationToken,
  guestPortalToken,
} from "../booking/records.js";
import {
  insertManualReservationTransaction,
  type InsertManualReservationResult,
} from "../repositories/admin-resources.js";
import { mergeWorkspaceSettings } from "../settings/workspace-defaults.js";
import type { ManualReservationInput } from "./manual-reservation-input.js";

export {
  parseManualReservationInput,
  type ManualReservationInput,
} from "./manual-reservation-input.js";

export async function createManualReservationInOrganization(input: {
  organizationId: string;
  booking: ManualReservationInput;
}): Promise<InsertManualReservationResult> {
  const { booking } = input;
  return insertManualReservationTransaction({
    organizationId: input.organizationId,
    roomId: booking.roomId,
    checkIn: booking.checkIn,
    checkOut: booking.checkOut,
    build: (ctx) => {
      const capacity = Number(ctx.roomType?.capacity ?? ctx.room.capacity ?? 1);
      if (booking.adults + booking.children > capacity) {
        return {
          ok: false,
          status: 400,
          message: `This room accommodates up to ${capacity} ${capacity === 1 ? "guest" : "guests"}.`,
        };
      }

      const nightlyRate = Number(
        ctx.roomType?.baseRate ?? ctx.room.ratePerNight ?? 0,
      );
      if (!Number.isFinite(nightlyRate) || nightlyRate <= 0) {
        return {
          ok: false,
          status: 400,
          message: "Room nightly rate must be greater than zero.",
        };
      }

      const settings = mergeWorkspaceSettings(ctx.settings);
      const paymentOption = "full" as const;
      const pricing = calculateStayPricing({
        hourlyRate: nightlyRate,
        checkIn: booking.checkIn,
        checkOut: booking.checkOut,
        settings,
        paymentOption,
      });

      const totalAmount = pricing.total;
      // Desk bookings are paid in full upfront or left unpaid (pending).
      const paidAmount = booking.paymentStatus === "paid" ? totalAmount : 0;

      const remainingBalance = Math.max(0, totalAmount - paidAmount);
      const resolvedPaymentStatus =
        paidAmount >= totalAmount && totalAmount > 0 ? "paid" : "pending";

      const createdAt = new Date().toISOString();
      const code = bookingReference(ctx.existingRefs);
      const token = guestPortalToken();
      const confirmation = confirmationToken(ctx.existingRefs);
      const reference = `DESK-${code.replace("MTL-", "")}`;

      const guest = {
        id: bookingId("guest"),
        fullName: booking.guest.fullName,
        email: booking.guest.email,
        phone: booking.guest.phone,
        address: booking.guest.address,
        city: booking.guest.city,
        country: booking.guest.country,
        idType: null,
        idNumber: null,
        idSubmittedAt: null,
        createdAt,
        tags: ["Walk-in / Desk"],
      };

      const reservationId = bookingId("res");
      const pricingSnapshot = {
        ...toPricingSnapshot(pricing, createdAt),
        dueNow: paidAmount,
        remainingBalance,
      };
      const paymentSnapshot = {
        method: booking.paymentMethod,
        option: paymentOption,
        amountPaid: paidAmount,
        remainingBalance,
        status: resolvedPaymentStatus,
        reference: paidAmount > 0 ? reference : "",
        paidAt: paidAmount > 0 ? createdAt : null,
      };

      const reservation = {
        id: reservationId,
        code,
        token,
        guestId: guest.id,
        propertyId: ctx.propertyId,
        roomId: ctx.roomId,
        checkIn: booking.checkIn,
        checkOut: booking.checkOut,
        adults: booking.adults,
        children: booking.children,
        bookingStatus: "confirmed",
        lifecycleStatus: "CONFIRMED",
        paymentStatus: resolvedPaymentStatus,
        totalAmount,
        balance: remainingBalance,
        confirmationToken: confirmation,
        pricingSnapshot,
        paymentSnapshot,
        specialRequests: booking.specialRequests,
        additionalGuests: [],
        registrationStatus: "not_started",
        operationalStatus: "not_started",
        arrivalConfirmedAt: null,
        checkedInAt: null,
        checkedOutAt: null,
        accessReleasedAt: null,
        notes: booking.notes || booking.specialRequests,
        createdAt,
      };

      const payment =
        paidAmount > 0
          ? {
              id: bookingId("pay"),
              reservationId,
              amount: paidAmount,
              method: booking.paymentMethod,
              status: resolvedPaymentStatus,
              paidAt: createdAt,
              reference,
              refundedAmount: 0,
            }
          : null;

      const transaction =
        paidAmount > 0
          ? {
              id: bookingId("txn"),
              attemptId: null,
              reservationId,
              kind: "charge",
              state: "SUCCEEDED",
              amount: paidAmount,
              method: booking.paymentMethod,
              reference,
              createdAt,
              note: "Manual full payment recorded at desk.",
            }
          : null;

      const activity = {
        id: bookingId("act"),
        type: "reservation",
        title: "Manual booking created",
        description: `${guest.fullName} · ${code} (${booking.checkIn} to ${booking.checkOut})`,
        at: createdAt,
        reservationId,
        propertyId: ctx.propertyId,
      };

      return {
        ok: true,
        records: { guest, reservation, payment, transaction, activity },
      };
    },
  });
}
