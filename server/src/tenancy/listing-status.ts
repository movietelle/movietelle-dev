export type ListingStatus = "pending" | "approved" | "rejected";

export type PropertyListingStatus = ListingStatus | "draft";

export interface ListingPayloadLike {
  readonly listingStatus?: unknown;
  readonly listed?: unknown;
  readonly [key: string]: unknown;
}

export function listingStatusFromPayload(
  payload: ListingPayloadLike,
): ListingStatus {
  const raw = payload.listingStatus;
  if (raw === "pending" || raw === "approved" || raw === "rejected") {
    return raw;
  }
  if (payload.listed === false) {
    return "pending";
  }
  return "approved";
}

export function isVisibleOnMarketplace(payload: ListingPayloadLike): boolean {
  return listingStatusFromPayload(payload) === "approved";
}

export function propertyListingStatusFromPayload(
  payload: ListingPayloadLike,
): PropertyListingStatus {
  const raw = payload.listingStatus;
  if (raw === "pending" || raw === "approved" || raw === "rejected") {
    return raw;
  }
  return "draft";
}

export function isPropertyVisibleOnMarketplace(
  payload: ListingPayloadLike,
): boolean {
  return (
    propertyListingStatusFromPayload(payload) === "approved" &&
    payload.archived !== true
  );
}

const PROPERTY_LISTING_PAYLOAD_KEYS = [
  "listingStatus",
  "listingReviewNote",
  "listed",
  "listingSubmittedAt",
] as const;

export function preservePropertyListingFields(
  incoming: Record<string, unknown>,
  existing: Record<string, unknown>,
): Record<string, unknown> {
  const next = { ...incoming };
  for (const key of PROPERTY_LISTING_PAYLOAD_KEYS) {
    delete next[key];
  }
  for (const key of PROPERTY_LISTING_PAYLOAD_KEYS) {
    if (key in existing) {
      next[key] = existing[key];
    }
  }
  return next;
}
