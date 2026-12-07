import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { notify, notifyAllAdmins } from "@/lib/notify";
import type { Invoice } from "@prisma/client";

/**
 * Internal billing helpers — NOT a "use server" module.
 * Everything exported here is callable only from other server code
 * (server actions, cron routes), never as a public action endpoint.
 */

export async function audit(actorId: string, action: string, entity: string, entityId: string, meta?: string) {
  await prisma.auditLog.create({ data: { actorId, action, entity, entityId, meta } });
}

export async function nextInvoiceNumber() {
  const year = new Date().getFullYear();
  const seq = await prisma.invoiceSequence.upsert({
    where: { year },
    update: { last: { increment: 1 } },
    create: { year, last: 1 },
    select: { last: true },
  });
  return `INV-${year}-${String(seq.last).padStart(4, "0")}`;
}

async function orgSnapshot(userId: string) {
  const u = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    include: {
      providerProfile: { select: { orgName: true } },
      supplierProfile: { select: { orgName: true } },
      customerProfile: { select: { orgName: true } },
    },
  });
  return {
    org: u.providerProfile?.orgName ?? u.supplierProfile?.orgName ?? u.customerProfile?.orgName ?? u.name,
    email: u.email,
    role: u.role,
  };
}

export function billingHref(role: string) {
  return role === "PROVIDER" ? "/lab/billing" : role === "SUPPLIER" ? "/supplier/billing" : "/dashboard/billing";
}

export type InvoiceInput = {
  billedUserId: string;
  issuerType?: "PLATFORM" | "PROVIDER" | "SUPPLIER";
  issuerId?: string;
  items: { description: string; qty?: number; unitPrice: number }[];
  currency?: string;
  subscriptionId?: string;
  milestoneId?: string;
  transactionId?: string;
  enquiryId?: string;
  addOnId?: string;
  dueAt?: Date;
  note?: string;
};

/** Create an ISSUED invoice with line items. Called by billing flows + admin. */
export async function issueInvoice(input: InvoiceInput): Promise<Invoice> {
  if (!input.items.length) throw new Error("Invoice needs at least one item");
  if (input.items.some((i) => !Number.isFinite(i.unitPrice) || i.unitPrice < 0 || (i.qty != null && (!Number.isFinite(i.qty) || i.qty <= 0)))) {
    throw new Error("Invalid invoice item");
  }
  const { org, email, role } = await orgSnapshot(input.billedUserId);
  const subtotal = input.items.reduce((n, i) => n + (i.qty ?? 1) * i.unitPrice, 0);
  const invoice = await prisma.invoice.create({
    data: {
      number: await nextInvoiceNumber(),
      billedUserId: input.billedUserId,
      billedOrg: org,
      billedEmail: email,
      issuerType: input.issuerType ?? "PLATFORM",
      issuerId: input.issuerId ?? null,
      subscriptionId: input.subscriptionId,
      milestoneId: input.milestoneId,
      transactionId: input.transactionId,
      enquiryId: input.enquiryId,
      addOnId: input.addOnId,
      subtotal,
      taxAmount: 0,
      total: subtotal,
      currency: input.currency ?? "PKR",
      dueAt: input.dueAt ?? null,
      note: input.note ?? null,
      items: {
        create: input.items.map((i) => ({
          description: i.description,
          qty: i.qty ?? 1,
          unitPrice: i.unitPrice,
          amount: (i.qty ?? 1) * i.unitPrice,
        })),
      },
    },
    include: { items: true },
  });
  await notify({
    toUserId: input.billedUserId,
    subject: `Invoice ${invoice.number}, ${invoice.currency} ${invoice.total.toLocaleString()}`,
    body: `${invoice.issuerType === "PLATFORM" ? "Syntax of Life" : "Your counterparty"} issued invoice ${invoice.number} for ${invoice.currency} ${invoice.total.toLocaleString()}${invoice.dueAt ? `, due ${invoice.dueAt.toLocaleDateString()}` : ""}. View it under Billing.`,
    href: billingHref(role),
  });
  return invoice;
}

/** Bill the provider their platform commission for an awarded project. */
async function createFeeInvoiceForEnquiry(enquiryId: string, currency: string, feePercent: number, feeAmount: number) {
  const enquiry = await prisma.enquiry.findUniqueOrThrow({
    where: { id: enquiryId },
    include: { product: { select: { name: true } }, supplier: true },
  });
  return issueInvoice({
    billedUserId: enquiry.supplier.userId,
    issuerType: "PLATFORM",
    currency,
    dueAt: new Date(Date.now() + 14 * 864e5),
    note: `Platform fee ${feePercent}% on supply sale · ${enquiry.product.name}`,
    items: [{ description: `Platform commission, ${enquiry.product.name} × ${enquiry.qty} (supply sale)`, unitPrice: feeAmount }],
  });
}

/** Core fee-invoice creator, shared by the admin button and auto-issue at project completion / sale settlement. */
export async function createFeeInvoice(transactionId: string) {
  const txn = await prisma.transaction.findUniqueOrThrow({
    where: { id: transactionId },
    include: {
      project: { include: { provider: true, rfq: { select: { title: true } } } },
      enquiry: { include: { product: { select: { name: true } }, supplier: true } },
      invoice: true,
    },
  });
  if (txn.invoice) return null;

  if (txn.enquiryId && txn.enquiry) {
    const inv = await createFeeInvoiceForEnquiry(txn.enquiryId, "PKR", txn.feePercent, txn.feeAmount);
    await prisma.transaction.update({ where: { id: txn.id }, data: { invoiceId: inv.id, status: "INVOICED" } });
    return { inv, label: `supply sale · ${txn.enquiry.product.name}`, billedUserId: txn.enquiry.supplier.userId };
  }
  const inv = await issueInvoice({
    billedUserId: txn.project!.providerUserId,
    issuerType: "PLATFORM",
    transactionId: txn.id,
    currency: "PKR",
    dueAt: new Date(Date.now() + 14 * 864e5),
    note: `Platform fee ${txn.feePercent}% on ${txn.project!.refNo} (quoted value PKR ${txn.quotedValue.toLocaleString()})`,
    items: [{
      description: `Platform commission, ${txn.project!.refNo} (${txn.project!.rfq?.title ?? "sequencing project"})`,
      unitPrice: txn.feeAmount,
    }],
  });
  await prisma.transaction.update({ where: { id: txn.id }, data: { invoiceId: inv.id, status: "INVOICED" } });
  return { inv, label: txn.project!.refNo, billedUserId: txn.project!.providerUserId };
}

/** Called when a project completes or a supply sale settles, auto-issues the fee invoice so commission is never forgotten. */
export async function autoIssueFeeInvoice(transactionId: string) {
  const result = await createFeeInvoice(transactionId);
  if (!result) return;
  await notify({
    toUserId: result.billedUserId,
    subject: `Platform fee invoice, ${result.inv.number}`,
    body: `Your ${result.inv.number} invoice for the Syntax platform commission is due, see Billing.`,
    href: "/lab/billing",
  });
  await notifyAllAdmins(`Fee invoiced: ${result.label}`, `${result.inv.number} · PKR ${result.inv.total.toLocaleString()} commission accrued.`, "/admin/transactions");
  revalidatePath("/admin/transactions");
  revalidatePath("/lab/billing");
  revalidatePath("/supplier/billing");
}
