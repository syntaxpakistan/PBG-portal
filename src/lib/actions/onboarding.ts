"use server";

import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { PLANS, freePeriodEnd, FREE_PERIOD_MONTHS, type PlanKey } from "@/lib/plans";
import { getPlanPricing } from "@/lib/settings";
import type { Plan } from "@prisma/client";
import { normalizeUrl } from "@/lib/utils";
import { notifyAllAdmins } from "@/lib/notify";
import { nextRef } from "@/lib/refs";

export async function createOrgProfile(input: {
  userId: string;
  role: string;
  orgName: string;
  city: string;
  platforms?: string;
  sampleTypes?: string;
  serviceCategories?: string;
  hpcCapacity?: string;
  categories?: string;
  bio?: string;
  website?: string;
  establishedYear?: number;
  accreditations?: string;
  contactPerson?: string;
  orgType?: string;
  department?: string;
  designation?: string;
  address?: string;
  plan?: string;
}) {
  const session = await getSession();
  if (!session || session.user.id !== input.userId || (session.user as { role?: string }).role !== input.role) {
    throw new Error("Unauthorized");
  }
  return createOrgProfileFor(input);
}

/** Session-free core — joinAction calls this right after signUpEmail,
    before the fresh session cookie is visible to getSession() */
export async function createOrgProfileFor(input: Parameters<typeof createOrgProfile>[0]) {
  const planKey = (input.plan && input.plan in PLANS ? input.plan : "BASIC") as PlanKey;
  const planPrice = (await getPlanPricing(planKey)).final;

  if (input.role === "PROVIDER") {
    await prisma.providerProfile.create({
      data: {
        orgNo: await nextRef("LAB"),
        userId: input.userId,
        orgName: input.orgName,
        city: input.city,
        platforms: input.platforms ?? "",
        sampleTypes: input.sampleTypes ?? "",
        serviceCategories: input.serviceCategories ?? "",
        hpcCapacity: input.hpcCapacity,
        website: normalizeUrl(input.website),
        establishedYear: input.establishedYear,
        accreditations: input.accreditations,
        contactPerson: input.contactPerson,
        bio: input.bio,
      },
    });
    // launch promo: free access for FREE_PERIOD_MONTHS, first invoice auto-issues at period end
    const freeEnd = freePeriodEnd();
    await prisma.subscription.create({
      data: {
        userId: input.userId, plan: planKey as Plan, pricePkr: planPrice,
        status: "ACTIVE", startedAt: new Date(), expiresAt: freeEnd, freeUntil: freeEnd,
      },
    });
    await notifyAllAdmins(
      "New laboratory registration, approval needed",
      `${input.orgName} signed up for the ${PLANS[planKey].label} plan (${FREE_PERIOD_MONTHS} months free) and is waiting in the verification queue.`,
      "/admin/verification"
    );
  } else if (input.role === "SUPPLIER") {
    await prisma.supplierProfile.create({
      data: {
        orgNo: await nextRef("SUP"),
        userId: input.userId,
        orgName: input.orgName,
        city: input.city,
        categories: input.categories ?? "",
        website: normalizeUrl(input.website),
        establishedYear: input.establishedYear,
        contactPerson: input.contactPerson,
        bio: input.bio,
      },
    });
    // launch promo: free access for FREE_PERIOD_MONTHS, first invoice auto-issues at period end
    const freeEnd = freePeriodEnd();
    await prisma.subscription.create({
      data: {
        userId: input.userId, plan: planKey as Plan, pricePkr: planPrice,
        status: "ACTIVE", startedAt: new Date(), expiresAt: freeEnd, freeUntil: freeEnd,
      },
    });
    await notifyAllAdmins(
      "New supplier registration, approval needed",
      `${input.orgName} signed up for the ${PLANS[planKey].label} plan (${FREE_PERIOD_MONTHS} months free) and is waiting in the verification queue.`,
      "/admin/verification"
    );
  } else if (input.role === "CUSTOMER") {
    await prisma.customerProfile.create({
      data: {
        orgNo: await nextRef("CUS"),
        userId: input.userId,
        orgName: input.orgName || null,
        orgType: input.orgType,
        city: input.city,
        address: input.address,
        department: input.department,
        designation: input.designation,
      },
    });
    // customers are free but must be approved by an admin before the portal unlocks
    await notifyAllAdmins(
      "New client registration, approval needed",
      `${input.orgName || "A new client"} signed up and is waiting in the verification queue.`,
      "/admin/verification"
    );
  }
}
