"use client";

import { setOrganizationSlugOverride } from "@/services/repositories/organization-headers";
import { OrganizationContext } from "@/lib/organization-scope";
import { useLayoutEffect, useMemo, type ReactNode } from "react";

export function OrganizationScopeProvider({
  hostSlug = null,
  children,
}: {
  hostSlug?: string | null;
  children: ReactNode;
}) {
  const normalized = hostSlug?.trim().toLowerCase() || null;

  useLayoutEffect(() => {
    setOrganizationSlugOverride(normalized);
    return () => setOrganizationSlugOverride(null);
  }, [normalized]);

  const value = useMemo(
    () => ({ hostSlug: normalized, publicBasePath: "" }),
    [normalized],
  );

  return (
    <OrganizationContext.Provider value={value}>
      {children}
    </OrganizationContext.Provider>
  );
}

export function OrganizationProvider({ children }: { children: ReactNode }) {
  return (
    <OrganizationContext.Provider
      value={{ hostSlug: null, publicBasePath: "" }}
    >
      {children}
    </OrganizationContext.Provider>
  );
}

export { useOrganizationScope } from "@/lib/organization-scope";
