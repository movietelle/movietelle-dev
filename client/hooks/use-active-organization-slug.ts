"use client";

import { useSyncExternalStore } from "react";
import {
  organizationSlug,
  subscribeOrganizationSlug,
} from "@/services/repositories/organization-headers";

export function useActiveOrganizationSlug(): string {
  return useSyncExternalStore(
    subscribeOrganizationSlug,
    organizationSlug,
    organizationSlug,
  );
}
