import { hoursBetween } from "../lib/dates.js";
import type { PaymentOption } from "./types.js";

export interface AppSettingsForPricing {
  taxRatePercent: number;
}

export interface StayPricing {
  hours: number;
  hourlyRate: number;
  subtotal: number;
  taxRatePercent: number;
  taxAmount: number;
  total: number;
  paymentOption: PaymentOption;
  dueNow: number;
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
    dueNow,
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
    dueNow: pricing.dueNow,
    capturedAt,
  };
}
