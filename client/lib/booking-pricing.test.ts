import assert from "node:assert/strict";
import { test } from "node:test";
import {
  calculateStayPricing,
  snapshotStayUnits,
  toPricingSnapshot,
} from "../services/booking/pricing";
import type { AppSettings } from "../types/domain";

const settings = { taxRatePercent: 12 } as unknown as AppSettings;

test("client pricing matches the server hourly pricing contract", () => {
  const pricing = calculateStayPricing({
    hourlyRate: 500,
    checkIn: "2032-08-10T14:00",
    checkOut: "2032-08-10T18:00",
    settings,
    paymentOption: "full",
  });
  assert.equal(pricing.hours, 4);
  assert.equal(pricing.subtotal, 2000);
  assert.equal(pricing.taxAmount, 240);
  assert.equal(pricing.total, 2240);
  assert.equal(pricing.dueNow, 2240);
  assert.equal(pricing.paymentOption, "full");

  const snapshot = toPricingSnapshot(pricing, "2032-08-10T00:00:00Z");
  assert.equal(snapshot.hours, 4);
  assert.equal(snapshot.hourlyRate, 500);
  assert.equal(snapshot.total, 2240);
  assert.deepEqual(snapshotStayUnits(snapshot), {
    hours: 4,
    hourlyRate: 500,
  });
});

test("client pricing rounds tax to whole pesos", () => {
  const pricing = calculateStayPricing({
    hourlyRate: 333,
    checkIn: "2032-08-10T14:00",
    checkOut: "2032-08-10T17:00",
    settings,
    paymentOption: "full",
  });
  assert.equal(pricing.hours, 3);
  assert.equal(pricing.subtotal, 999);
  assert.equal(pricing.taxAmount, 120);
  assert.equal(pricing.total, 1119);
});
