import type { Request } from "express";
import { ipKeyGenerator, rateLimit } from "express-rate-limit";
import { errorMessage } from "../http-error.js";
import { envInt } from "../lib/env-int.js";

const WINDOW_MS = 15 * 60_000;

export function clientIpKey(req: Request): string {
  return ipKeyGenerator(req.ip ?? "unknown", 56);
}

const shared = {
  windowMs: WINDOW_MS,
  keyGenerator: clientIpKey,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: errorMessage("Too many requests. Try again in a few minutes."),
} as const;

export function publicBrowseRateLimit() {
  return rateLimit({
    ...shared,
    limit: () => envInt("PUBLIC_BROWSE_LIMIT_PER_IP", 240),
  });
}

export function bookingRateLimit() {
  return rateLimit({ ...shared, limit: 120 });
}

export function bookingBeginRateLimit() {
  return rateLimit({
    ...shared,
    limit: () => envInt("BOOKING_BEGIN_LIMIT_PER_IP", 10),
    message: errorMessage(
      "Too many booking attempts. Try again in a few minutes.",
    ),
  });
}

export function guestRateLimit() {
  return rateLimit({ ...shared, limit: 300 });
}

export function guestGuessRateLimit() {
  return rateLimit({
    ...shared,
    limit: 20,
    skipSuccessfulRequests: true,
    requestWasSuccessful: (_req, res) => res.statusCode !== 404,
  });
}

export function guestUploadRateLimit() {
  return rateLimit({
    ...shared,
    limit: () => envInt("GUEST_UPLOAD_LIMIT_PER_IP", 15),
    message: errorMessage(
      "Too many upload requests. Try again in a few minutes.",
    ),
  });
}

export function hitpayRateLimit() {
  return rateLimit({
    ...shared,
    limit: () => envInt("HITPAY_LIMIT_PER_IP", 60),
  });
}

export function adminApiRateLimit() {
  return rateLimit({
    ...shared,
    limit: () => envInt("ADMIN_API_LIMIT_PER_IP", 600),
  });
}

export function neonDiagnosticsRateLimit() {
  return rateLimit({
    ...shared,
    limit: () => envInt("NEON_DIAGNOSTICS_LIMIT_PER_IP", 30),
  });
}

export function adminOrgCreateRateLimit() {
  return rateLimit({
    windowMs: 60 * 60_000,
    keyGenerator: (req) => req.adminUser?.userId ?? clientIpKey(req),
    standardHeaders: "draft-7",
    legacyHeaders: false,
    limit: () => envInt("ADMIN_ORG_CREATE_LIMIT_PER_HOUR", 10),
    message: errorMessage(
      "Too many host workspaces created recently. Try again later.",
    ),
  });
}
