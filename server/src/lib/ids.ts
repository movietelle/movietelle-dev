import { randomUUID } from "node:crypto";

export function bookingId(prefix: string): string {
  return `${prefix}-${randomUUID().replaceAll("-", "").slice(0, 10)}`;
}
