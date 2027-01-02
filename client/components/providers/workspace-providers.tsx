"use client";

import { AppDataProvider } from "@/components/providers/app-data-provider";
import { PublicHostCatalogSync } from "@/components/providers/public-host-catalog-sync";
import {
  WorkspaceHydrationModeProvider,
  type WorkspaceHydrationMode,
} from "@/components/providers/workspace-hydration-mode";

export function WorkspaceProviders({
  mode = "public-catalog",
  children,
}: {
  mode?: WorkspaceHydrationMode;
  children: React.ReactNode;
}) {
  return (
    <WorkspaceHydrationModeProvider mode={mode}>
      <AppDataProvider>
        <PublicHostCatalogSync />
        {children}
      </AppDataProvider>
    </WorkspaceHydrationModeProvider>
  );
}
