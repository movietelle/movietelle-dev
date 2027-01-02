import { getStaffProfile } from "./staff-profile-store.js";

export async function resolveStaffName(
  actor: { userId: string; email: string | null },
  fallback: string,
): Promise<string> {
  const profile = await getStaffProfile(actor.userId).catch(() => null);
  const name = [profile?.firstName, profile?.lastName]
    .filter((part): part is string => Boolean(part && part.trim()))
    .join(" ")
    .trim();
  if (name) {
    return name;
  }
  const emailPrefix = actor.email
    ?.split("@")[0]
    ?.replace(/[._-]+/g, " ")
    .trim();
  if (emailPrefix) {
    return emailPrefix.charAt(0).toUpperCase() + emailPrefix.slice(1);
  }
  return fallback;
}
