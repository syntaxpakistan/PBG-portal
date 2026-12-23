import { prisma } from "@/lib/prisma";
import { PLANS, planTermLabel, type PlanKey } from "@/lib/plans";
import { discountNote, getInvoiceDueDays, getPlanPricing, getRegistrationPricing } from "@/lib/settings";
import { issueInvoice } from "@/lib/billing-core";
import type { Plan } from "@prisma/client";
import { normalizeUrl } from "@/lib/utils";
import { notifyAllAdmins } from "@/lib/notify";
import { nextRef } from "@/lib/refs";
import { uniqueOrgSlug } from "@/lib/slug";

/**
 * Internal org-profile creator — NOT a "use server" module.
 * Called from joinAction (right after signUpEmail, before the session cookie
 * is visible) and from the guarded createOrgProfile action. Never a public
 * action endpoint.
 */
export type OrgProfileInput = {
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
};

export async function createOrgProfileFor(input: OrgProfileInput) {
  const planKey = (input.plan && input.plan in PLANS ? input.plan : "BASIC") as PlanKey;
  const pricing = await getPlanPricing(planKey);
  const planPrice = pricing.final;
  const dueIn = (await getInvoiceDueDays()) * 864e5;
  const regPricing = await getRegistrationPricing();

  if (input.role === "PROVIDER") {
    await prisma.providerProfile.create({
      data: {
        orgNo: await nextRef("LAB"),
        slug: await uniqueOrgSlug(input.orgName, "provider"),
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
    const sub = await prisma.subscription.create({
      data: { userId: input.userId, plan: planKey as Plan, pricePkr: planPrice },
    });
    await issueInvoice({
      billedUserId: input.userId,
      issuerType: "PLATFORM",
      subscriptionId: sub.id,
      currency: "PKR",
      dueAt: new Date(Date.now() + dueIn),
      note: `${PLANS[planKey].label} plan, first billing cycle`,
      items: [{ description: `Gateway ${PLANS[planKey].label} subscription, ${planTermLabel(planKey)} term${discountNote(pricing)}`, unitPrice: planPrice }],
    });
    if (regPricing.final > 0) {
      await issueInvoice({
        billedUserId: input.userId,
        issuerType: "PLATFORM",
        currency: "PKR",
        dueAt: new Date(Date.now() + dueIn),
        note: "One-time partner registration fee",
        items: [{ description: `Gateway registration, one-time${discountNote(regPricing)}`, unitPrice: regPricing.final }],
      });
    }
    await notifyAllAdmins(
      "New laboratory registration, approval needed",
      `${input.orgName} signed up for the ${PLANS[planKey].label} plan and is waiting in the verification queue.`,
      "/admin/verification"
    );
  } else if (input.role === "SUPPLIER") {
    await prisma.supplierProfile.create({
      data: {
        orgNo: await nextRef("SUP"),
        slug: await uniqueOrgSlug(input.orgName, "supplier"),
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
    const sub = await prisma.subscription.create({
      data: { userId: input.userId, plan: planKey as Plan, pricePkr: planPrice },
    });
    await issueInvoice({
      billedUserId: input.userId,
      issuerType: "PLATFORM",
      subscriptionId: sub.id,
      currency: "PKR",
      dueAt: new Date(Date.now() + dueIn),
      note: `${PLANS[planKey].label} plan, first billing cycle`,
      items: [{ description: `Gateway ${PLANS[planKey].label} subscription, ${planTermLabel(planKey)} term${discountNote(pricing)}`, unitPrice: planPrice }],
    });
    if (regPricing.final > 0) {
      await issueInvoice({
        billedUserId: input.userId,
        issuerType: "PLATFORM",
        currency: "PKR",
        dueAt: new Date(Date.now() + dueIn),
        note: "One-time partner registration fee",
        items: [{ description: `Gateway registration, one-time${discountNote(regPricing)}`, unitPrice: regPricing.final }],
      });
    }
    await notifyAllAdmins(
      "New supplier registration, approval needed",
      `${input.orgName} signed up for the ${PLANS[planKey].label} plan and is waiting in the verification queue.`,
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
