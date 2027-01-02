const REVOKED_ACCESS_STATUSES = new Set([
  "checked_out",
  "cancelled",
  "expired",
]);

export function withoutAccessInstructions(
  property: Record<string, unknown>,
): Record<string, unknown> {
  return { ...property, accessInstructions: [] };
}

export function propertyForGuest(
  property: Record<string, unknown>,
  reservation: Record<string, unknown>,
): Record<string, unknown> {
  const operationalStatus =
    typeof reservation.operationalStatus === "string"
      ? reservation.operationalStatus
      : "";
  const bookingStatus =
    typeof reservation.bookingStatus === "string"
      ? reservation.bookingStatus
      : "";
  if (
    !reservation.accessReleasedAt ||
    REVOKED_ACCESS_STATUSES.has(operationalStatus) ||
    bookingStatus === "cancelled"
  ) {
    return withoutAccessInstructions(property);
  }
  return property;
}
