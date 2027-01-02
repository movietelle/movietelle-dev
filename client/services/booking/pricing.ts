import { hoursBetween } from "@/lib/dates";
import type {
  AppSettings,
  PaymentOption,
  PricingSnapshot,
} from "@/types/domain";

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
  paymentOption,
}: {
  hourlyRate: number;
  checkIn: string;
  checkOut: string;
  settings: AppSettings;
  paymentOption: PaymentOption;
}): StayPricing {
  void paymentOption;
  const hours = hoursBetween(checkIn, checkOut);
  const subtotal = hourlyRate * hours;
  const taxAmount = Math.round(subtotal * (settings.taxRatePercent / 100));
  const total = subtotal + taxAmount;
  const dueNow = total;
  return {
    hours,
    hourlyRate,
    subtotal,
    taxRatePercent: settings.taxRatePercent,
    taxAmount,
    total,
    paymentOption: "full" as PaymentOption,
    dueNow,
  };
}

export function toPricingSnapshot(
  pricing: StayPricing,
  capturedAt: string,
): PricingSnapshot {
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

export function snapshotStayUnits(pricing: PricingSnapshot): {
  hours: number;
  hourlyRate: number;
} {
  return {
    hours: pricing.hours ?? (pricing.nights ?? 0) * 24,
    hourlyRate: pricing.hourlyRate ?? (pricing.nightlyRate ?? 0) / 24,
  };
}
