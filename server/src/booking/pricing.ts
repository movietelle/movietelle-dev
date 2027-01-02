import { hoursBetween } from "../lib/dates.js";
import type { PaymentOption } from "./types.js";

export interface AppSettingsForPricing {
  taxRatePercent: number;
  depositPolicy: "percentage" | "fixed";
  depositValue: number;
}

export interface StayPricing {
  hours: number;
  hourlyRate: number;
  subtotal: number;
  taxRatePercent: number;
  taxAmount: number;
  total: number;
  paymentOption: PaymentOption;
  depositPolicy: AppSettingsForPricing["depositPolicy"];
  depositValue: number;
  depositAmount: number;
  dueNow: number;
  remainingBalance: number;
}

export function calculateStayPricing({
  hourlyRate,
  checkIn,
  checkOut,
  settings,
}: {
  hourlyRate: number;
  checkIn: string;
  checkOut: string;
  settings: AppSettingsForPricing;
  paymentOption?: PaymentOption;
}): StayPricing {
  const hours = hoursBetween(checkIn, checkOut);
  const subtotal = hourlyRate * hours;
  const taxAmount = Math.round(subtotal * (settings.taxRatePercent / 100));
  const total = subtotal + taxAmount;
  // Bookings are paid in full upfront; there is no partial-payment option.
  // `depositAmount` is kept at the total for snapshot compatibility.
  const depositAmount = total;
  const dueNow = total;
  const paymentOption: PaymentOption = "full";
  return {
    hours,
    hourlyRate,
    subtotal,
    taxRatePercent: settings.taxRatePercent,
    taxAmount,
    total,
    paymentOption,
    depositPolicy: settings.depositPolicy,
    depositValue: settings.depositValue,
    depositAmount,
    dueNow,
    remainingBalance: Math.max(0, total - dueNow),
  };
}

export function toPricingSnapshot(pricing: StayPricing, capturedAt: string) {
  return {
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
    capturedAt,
  };
}
