const ORGANIZATION_HEADER = "X-Organization-Slug";

let slugOverride: string | null = null;
const listeners = new Set<() => void>();

function notifyListeners(): void {
  for (const listener of listeners) {
    listener();
  }
}

export function setOrganizationSlugOverride(slug: string | null): void {
  const normalized = slug?.trim().toLowerCase() ?? null;
  if (normalized === slugOverride) {
    return;
  }
  slugOverride = normalized;
  notifyListeners();
}

export function organizationSlug(): string {
  return slugOverride ?? "";
}

export function subscribeOrganizationSlug(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function organizationRequestHeaders(slug?: string | null): HeadersInit {
  const resolved = slug?.trim().toLowerCase() || organizationSlug();
  return resolved ? { [ORGANIZATION_HEADER]: resolved } : {};
}
