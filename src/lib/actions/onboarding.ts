"use server";

import { getSession } from "@/lib/session";
import { createOrgProfileFor, type OrgProfileInput } from "@/lib/org-profile";

export async function createOrgProfile(input: OrgProfileInput) {
  const session = await getSession();
  if (!session || session.user.id !== input.userId || (session.user as { role?: string }).role !== input.role) {
    throw new Error("Unauthorized");
  }
  return createOrgProfileFor(input);
}
