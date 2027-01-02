"use client";

import { createContext, useContext } from "react";

export type OrganizationContextValue = {
  hostSlug: string | null;
  publicBasePath: string;
};

export const OrganizationContext = createContext<OrganizationContextValue>({
  hostSlug: null,
  publicBasePath: "",
});

export function useOrganizationScope(): OrganizationContextValue {
  return useContext(OrganizationContext);
}
