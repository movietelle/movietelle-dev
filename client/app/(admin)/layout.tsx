import { AdminShell } from "@/components/layout/admin/admin-shell";
import { PropertyProvider } from "@/components/providers/property-provider";
import { WorkspaceProviders } from "@/components/providers/workspace-providers";
import { getNeonAuth } from "@/lib/auth/server";
import { connection } from "next/server";
import { redirect } from "next/navigation";

export const instant = false;

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await connection();

  const auth = getNeonAuth();
  if (!auth) {
    redirect("/auth/sign-in");
  }

  const sessionResult = await auth.getSession().catch(() => null);
  if (!sessionResult?.data?.user) {
    redirect("/auth/sign-in");
  }

  return (
    <WorkspaceProviders mode="admin-snapshot">
      <PropertyProvider>
        <AdminShell>{children}</AdminShell>
      </PropertyProvider>
    </WorkspaceProviders>
  );
}
