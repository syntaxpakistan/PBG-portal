"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getSession, assertCustomerApproved } from "@/lib/session";
import { normalizeUrl } from "@/lib/utils";
import { nextRef } from "@/lib/refs";
import { saveUpload } from "@/lib/files";

export async function updateCustomerProfile(formData: FormData) {
  const session = await getSession();
  if (!session || session.user.role !== "CUSTOMER") throw new Error("Customers only");
  await assertCustomerApproved(session.user.id);
  const g = (k: string) => (String(formData.get(k) || "") || null);
  await prisma.customerProfile.upsert({
    where: { userId: session.user.id },
    update: {
      orgName: g("orgName"), orgType: g("orgType"), city: g("city"),
      address: g("address"), department: g("department"), designation: g("designation"),
    },
    create: {
      orgNo: await nextRef("CUS"),
      userId: session.user.id,
      orgName: g("orgName"), orgType: g("orgType"), city: g("city"),
      address: g("address"), department: g("department"), designation: g("designation"),
    },
  });
  const name = g("name");
  if (name) await prisma.user.update({ where: { id: session.user.id }, data: { name } });
  const phone = g("phone");
  if (phone) await prisma.user.update({ where: { id: session.user.id }, data: { phone } });
  revalidatePath("/dashboard/profile");
}

export async function updateProviderProfile(formData: FormData) {
  const session = await getSession();
  if (!session || session.user.role !== "PROVIDER") throw new Error("Providers only");
  const g = (k: string) => (String(formData.get(k) || "") || null);
  const cover = formData.get("cover");
  const logo = formData.get("logo");
  const coverKey = cover instanceof File && cover.size > 0 ? (await saveUpload(cover)).key : undefined;
  const logoKey = logo instanceof File && logo.size > 0 ? (await saveUpload(logo)).key : undefined;
  await prisma.providerProfile.update({
    where: { userId: session.user.id },
    data: {
      orgName: String(formData.get("orgName")),
      city: String(formData.get("city")),
      platforms: g("platforms") ?? "", sampleTypes: g("sampleTypes") ?? "",
      serviceCategories: g("serviceCategories") ?? "", hpcCapacity: g("hpcCapacity"),
      website: normalizeUrl(g("website")), accreditations: g("accreditations"),
      contactPerson: g("contactPerson"), bio: g("bio"),
      tagline: g("tagline"), address: g("address"),
      publicEmail: g("publicEmail"), publicPhone: g("publicPhone"),
      facebookUrl: normalizeUrl(g("facebookUrl")), linkedinUrl: normalizeUrl(g("linkedinUrl")), xUrl: normalizeUrl(g("xUrl")),
      ...(coverKey ? { coverKey } : {}), ...(logoKey ? { logoKey } : {}),
      bankTitle: g("bankTitle"), bankName: g("bankName"), bankIban: g("bankIban"),
      establishedYear: formData.get("establishedYear") ? Number(formData.get("establishedYear")) : null,
    },
  });
  revalidatePath("/lab/profile");
  revalidatePath("/partners");
}

const POST_KINDS = new Set(["announcement", "event", "workshop", "research"]);

// posts (announcements/events/workshops/research) are a partner-tier privilege
async function ownPartnerProfile(userId: string) {
  const profile = await prisma.providerProfile.findUnique({ where: { userId }, select: { id: true, isPartner: true } });
  if (!profile?.isPartner) throw new Error("Posts are a partner-tier feature");
  return profile;
}

export async function createOrgPost(formData: FormData) {
  const session = await getSession();
  if (!session || session.user.role !== "PROVIDER") throw new Error("Providers only");
  const profile = await ownPartnerProfile(session.user.id);
  const g = (k: string) => (String(formData.get(k) || "") || null);
  const kind = String(formData.get("kind") || "announcement");
  if (!POST_KINDS.has(kind)) throw new Error("Unknown post kind");
  const image = formData.get("image");
  const imageKey = image instanceof File && image.size > 0 ? (await saveUpload(image)).key : null;
  const date = (k: string) => (formData.get(k) ? new Date(String(formData.get(k))) : null);
  await prisma.orgPost.create({
    data: {
      providerId: profile.id,
      kind,
      title: String(formData.get("title") || "").trim() || "Post",
      body: g("body"), imageKey,
      ctaLabel: g("ctaLabel"), ctaUrl: normalizeUrl(g("ctaUrl")),
      eventDate: date("eventDate"), venue: g("venue"),
      regUrl: normalizeUrl(g("regUrl")), regDeadline: date("regDeadline"),
      authors: g("authors"), journal: g("journal"), paperUrl: normalizeUrl(g("paperUrl")),
      endsAt: date("endsAt"),
    },
  });
  revalidatePath("/lab/posts");
}

export async function updateProfileTabs(formData: FormData) {
  const session = await getSession();
  if (!session || session.user.role !== "PROVIDER") throw new Error("Providers only");
  await ownPartnerProfile(session.user.id);
  const tabs: Record<string, boolean> = {};
  for (const key of formData.getAll("tab")) tabs[String(key)] = true;
  await prisma.providerProfile.update({ where: { userId: session.user.id }, data: { tabs } });
  revalidatePath("/lab/profile");
  revalidatePath("/partners");
}

async function ownPost(formData: FormData) {
  const session = await getSession();
  if (!session || session.user.role !== "PROVIDER") throw new Error("Providers only");
  const profile = await prisma.providerProfile.findUnique({ where: { userId: session.user.id }, select: { id: true } });
  const post = await prisma.orgPost.findFirst({ where: { id: String(formData.get("id")), providerId: profile?.id } });
  if (!post) throw new Error("Post not found");
  return post;
}

export async function setPostActive(formData: FormData) {
  const post = await ownPost(formData);
  await prisma.orgPost.update({ where: { id: post.id }, data: { active: formData.get("active") === "1" } });
  revalidatePath("/lab/posts");
}

export async function deletePost(formData: FormData) {
  const post = await ownPost(formData);
  await prisma.orgPost.delete({ where: { id: post.id } });
  revalidatePath("/lab/posts");
}

export async function updateSupplierProfile(formData: FormData) {
  const session = await getSession();
  if (!session || session.user.role !== "SUPPLIER") throw new Error("Suppliers only");
  const g = (k: string) => (String(formData.get(k) || "") || null);
  await prisma.supplierProfile.update({
    where: { userId: session.user.id },
    data: {
      orgName: String(formData.get("orgName")),
      city: String(formData.get("city")),
      categories: g("categories") ?? "", website: normalizeUrl(g("website")),
      contactPerson: g("contactPerson"), bio: g("bio"),
      bankTitle: g("bankTitle"), bankName: g("bankName"), bankIban: g("bankIban"),
      establishedYear: formData.get("establishedYear") ? Number(formData.get("establishedYear")) : null,
    },
  });
  revalidatePath("/supplier");
}
