"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { notify, notifyAllAdmins } from "@/lib/notify";
import { saveUpload } from "@/lib/files";
import { PLANS, planTermMs, freePeriodEnd, FREE_PERIOD_MONTHS, type PlanKey } from "@/lib/plans";
import { discountNote, getFeePercent, getInvoiceDueDays, getPlanPricing, getAnalyticsAddonPricing } from "@/lib/settings";
import { hasAnalyticsAccess } from "@/lib/entitlements";
import type { Invoice, Payment, Plan } from "@prisma/client";
import { nextRef } from "@/lib/refs";

async function audit(actorId: string, action: string, entity: string, entityId: string, meta?: string) {
  await prisma.auditLog.create({ data: { actorId, action, entity, entityId, meta } });
}

async function requireAdmin() {
  const session = await getSession();
  if (!session || session.user.role !== "ADMIN") throw new Error("Admin only");
  return session;
}

async function nextInvoiceNumber() {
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

function billingHref(role: string) {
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

/** Recompute invoice status from CONFIRMED payments. */
async function recomputeInvoice(invoiceId: string) {
  const inv = await prisma.invoice.findUniqueOrThrow({ where: { id: invoiceId } });
  const agg = await prisma.payment.aggregate({
    where: { invoiceId, status: "CONFIRMED" },
    _sum: { amount: true },
  });
  const paid = agg._sum.amount ?? 0;
  const status = paid >= inv.total ? "PAID" : paid > 0 ? "PARTIALLY_PAID" : "ISSUED";
  await prisma.invoice.update({
    where: { id: invoiceId },
    data: { status: status as Invoice["status"], paidAt: status === "PAID" ? new Date() : null },
  });
  return { invoice: { ...inv, status: status as Invoice["status"] }, paid };
}

/** Side effects once a payment is CONFIRMED, settle linked records. */
async function applyConfirmedPayment(paymentId: string) {
  const payment = await prisma.payment.findUniqueOrThrow({
    where: { id: paymentId },
    include: { invoice: { include: { billedUser: { select: { role: true } } } } },
  });
  const { invoice } = await recomputeInvoice(payment.invoiceId);
  if (invoice.status !== "PAID") return;

  if (invoice.milestoneId) {
    const m = await prisma.milestone.findUnique({ where: { id: invoice.milestoneId }, include: { project: true } });
    if (m && m.status !== "PAID") {
      await prisma.milestone.update({ where: { id: m.id }, data: { status: "PAID", paidAt: new Date() } });
      await notify({
        toUserId: m.project.providerUserId,
        subject: `${m.project.refNo}: milestone payment confirmed`,
        body: `Payment for "${m.title}" (invoice ${invoice.number}) was verified, milestone settled.`,
        href: `/lab/projects/${m.projectId}`,
      });
      await audit(payment.confirmedById ?? payment.recordedById, "MILESTONE_PAID", "Milestone", m.id, `${m.project.refNo} · ${m.title} · ${invoice.number}`);
    }
  }
  if (invoice.enquiryId) {
    // supply sale settled, mark the enquiry paid and accrue the platform fee
    const enquiry = await prisma.enquiry.update({
      where: { id: invoice.enquiryId },
      data: { status: "PAID" },
      include: { product: { select: { name: true } }, supplier: true, buyer: { select: { name: true } } },
    });
    const txn = await prisma.transaction.findUnique({ where: { enquiryId: enquiry.id } });
    if (!txn) {
      const feePercent = await getFeePercent();
      const quotedValue = invoice.total;
      const feeTxn = await prisma.transaction.create({
        data: {
          txnNo: await nextRef("TXN", { yearly: true }),
          enquiryId: enquiry.id,
          quotedValue,
          feePercent,
          feeAmount: Math.round(quotedValue * (feePercent / 100)),
        },
      });
      await createFeeInvoice(feeTxn.id);
    }
    await prisma.enquiryMessage.create({
      data: {
        enquiryId: enquiry.id,
        authorId: payment.confirmedById ?? payment.recordedById,
        kind: "EVENT",
        body: `Payment verified by Syntax, ${invoice.number} · held in escrow`,
      },
    });
    await notify({
      toUserId: enquiry.supplier.userId,
      subject: `Payment received, ${enquiry.product.name}`,
      body: `Syntax confirmed the buyer's payment (${invoice.currency} ${payment.amount.toLocaleString()} · ${invoice.number}). Ship the order, then mark the enquiry fulfilled.`,
      href: `/supplier/enquiries/${enquiry.id}`,
    });
  }
  if (invoice.transactionId) {
    await prisma.transaction.updateMany({ where: { id: invoice.transactionId, status: { not: "PAID" } }, data: { status: "PAID" } });
  }
  if (invoice.addOnId) {
    // feature add-on paid, activate it for a one-year term from today
    const addOn = await prisma.addOn.update({
      where: { id: invoice.addOnId },
      data: {
        status: "ACTIVE",
        startedAt: new Date(),
        expiresAt: new Date(Date.now() + 365 * 864e5),
      },
    });
    await notify({
      toUserId: invoice.billedUserId,
      subject: `${addOn.label} activated`,
      body: `Payment confirmed, ${addOn.label} is now unlocked for one year (until ${addOn.expiresAt!.toLocaleDateString()}).`,
      href: payment.invoice.billedUser.role === "CUSTOMER" ? "/dashboard/analytics" : payment.invoice.billedUser.role === "PROVIDER" ? "/lab/analytics" : "/supplier/analytics",
    });
    await audit(payment.confirmedById ?? payment.recordedById, "ADDON_ACTIVATED", "AddOn", addOn.id, `${addOn.kind} · ${invoice.number}`);
  }
  if (invoice.subscriptionId) {
    // subscription invoice settled → activate or extend paid-through access.
    // skipped while the sub is ACTIVE with time left (renewal invoices are
    // already applied by extendSubscription) or deliberately CANCELLED.
    const sub = await prisma.subscription.findUnique({ where: { id: invoice.subscriptionId } });
    const now = new Date();
    const needsActivation = !!sub && sub.status !== "CANCELLED" &&
      (sub.status !== "ACTIVE" || (sub.expiresAt != null && sub.expiresAt <= now));
    if (sub && needsActivation) {
      const base = sub.expiresAt && sub.expiresAt > now ? sub.expiresAt : now;
      await prisma.subscription.update({
        where: { id: sub.id },
        data: {
          status: "ACTIVE",
          startedAt: sub.startedAt ?? now,
          expiresAt: new Date(base.getTime() + planTermMs(sub.plan)),
          renewRequestedAt: null,
          requestedPlan: null,
          planChangeRequestedAt: null,
        },
      });
      await notify({
        toUserId: invoice.billedUserId,
        subject: `Subscription activated, ${PLANS[sub.plan].label} plan`,
        body: `Payment confirmed, your ${PLANS[sub.plan].label} plan is active until ${new Date(base.getTime() + planTermMs(sub.plan)).toLocaleDateString()}.`,
        href: billingHref(payment.invoice.billedUser.role),
      });
      await audit(payment.confirmedById ?? payment.recordedById, "SUBSCRIPTION_ACTIVATED", "Subscription", sub.id, `${sub.plan} · ${invoice.number}`);
    }
    await notify({
      toUserId: invoice.billedUserId,
      subject: `Payment received, invoice ${invoice.number} settled`,
      body: `Your payment of ${invoice.currency} ${payment.amount.toLocaleString()} was confirmed. Invoice ${invoice.number} is fully paid. Thank you.`,
      href: billingHref(payment.invoice.billedUser.role),
    });
  }
}

// ---------- payer side: report a payment (stays PENDING until confirmed) ----------

export async function reportPayment(invoiceId: string, formData: FormData) {
  const session = await getSession();
  if (!session) redirect("/login");
  const invoice = await prisma.invoice.findUniqueOrThrow({ where: { id: invoiceId } });
  const isAdmin = session.user.role === "ADMIN";
  if (invoice.billedUserId !== session.user.id && !isAdmin) throw new Error("Not your invoice");
  if (invoice.status === "PAID" || invoice.status === "VOID") throw new Error("Invoice already settled");

  const amount = Number(formData.get("amount"));
  const method = String(formData.get("method") || "BANK_TRANSFER");
  if (!amount || amount <= 0) throw new Error("Enter a valid amount");
  const outstanding = invoice.total - ((await prisma.payment.aggregate({
    where: { invoiceId, status: "CONFIRMED" }, _sum: { amount: true },
  }))._sum.amount ?? 0);
  if (amount > outstanding + 0.001) throw new Error(`Amount exceeds outstanding balance (${invoice.currency} ${outstanding.toLocaleString()})`);

  const file = formData.get("receipt");
  let receiptKey: string | null = null;
  if (file instanceof File && file.size > 0) {
    receiptKey = (await saveUpload(file)).key;
  }
  const payment = await prisma.payment.create({
    data: {
      paymentNo: await nextRef("PAY", { yearly: true }),
      invoiceId,
      amount,
      method: ["BANK_TRANSFER", "JAZZCASH", "EASYPAISA", "CARD", "CASH", "OTHER"].includes(method)
        ? (method as Payment["method"]) : "OTHER",
      reference: String(formData.get("reference") || "") || null,
      note: String(formData.get("note") || "") || null,
      receiptKey,
      recordedById: session.user.id,
    },
  });
  await audit(session.user.id, "PAYMENT_REPORTED", "Payment", payment.id, `${invoice.number} · ${invoice.currency} ${amount}`);

  // tell whoever verifies: admins for platform + escrowed (milestone / supply-sale) invoices, the issuer for other partner invoices
  if (invoice.issuerType === "PLATFORM" || invoice.milestoneId || invoice.enquiryId) {
    await notifyAllAdmins(
      `Payment reported: ${invoice.number}`,
      `${invoice.billedOrg} reported ${invoice.currency} ${amount.toLocaleString()} via ${method}${payment.reference ? ` (ref ${payment.reference})` : ""}.${invoice.milestoneId || invoice.enquiryId ? " Escrow, confirm receipt into the Syntax account, then settle the order." : " Confirm it in Finance."}`,
      "/admin/finance"
    );
  } else {
    const issuer = await issuerFor(invoice);
    if (issuer) await notify({
      toUserId: issuer.userId,
      subject: `Payment reported on ${invoice.number}`,
      body: `${invoice.billedOrg} reported ${invoice.currency} ${amount.toLocaleString()} via ${method}. Confirm receipt in your billing page.`,
      href: billingHref(issuer.role),
    });
  }
  revalidatePath("/dashboard/billing");
  revalidatePath("/lab/billing");
  revalidatePath("/supplier/billing");
  revalidatePath("/admin/finance");
}

// attach / replace a receipt on a pending payment
export async function attachReceipt(paymentId: string, formData: FormData) {
  const session = await getSession();
  if (!session) redirect("/login");
  const payment = await prisma.payment.findUniqueOrThrow({ where: { id: paymentId }, include: { invoice: true } });
  if (payment.invoice.billedUserId !== session.user.id && session.user.role !== "ADMIN") throw new Error("Not your payment");
  if (payment.status !== "PENDING") throw new Error("Only pending payments can take a receipt");
  const file = formData.get("receipt");
  if (!(file instanceof File) || file.size === 0) throw new Error("Attach a receipt file");
  const receiptKey = (await saveUpload(file)).key;
  await prisma.payment.update({ where: { id: paymentId }, data: { receiptKey } });
  revalidatePath("/dashboard/billing");
  revalidatePath("/lab/billing");
  revalidatePath("/supplier/billing");
}

// ---------- confirmation side ----------

async function issuerFor(invoice: { issuerType: string; issuerId: string | null }) {
  if (invoice.issuerType === "PROVIDER" && invoice.issuerId) {
    const p = await prisma.providerProfile.findUnique({ where: { id: invoice.issuerId }, select: { userId: true, user: { select: { role: true } } } });
    return p ? { userId: p.userId, role: p.user.role } : null;
  }
  if (invoice.issuerType === "SUPPLIER" && invoice.issuerId) {
    const p = await prisma.supplierProfile.findUnique({ where: { id: invoice.issuerId }, select: { userId: true, user: { select: { role: true } } } });
    return p ? { userId: p.userId, role: p.user.role } : null;
  }
  return null;
}

/** admin or the invoice issuer confirms a reported payment */
export async function confirmPayment(paymentId: string) {
  const session = await getSession();
  if (!session) redirect("/login");
  const payment = await prisma.payment.findUniqueOrThrow({ where: { id: paymentId }, include: { invoice: true } });
  if (payment.status !== "PENDING") throw new Error("Payment already resolved");
  const isAdmin = session.user.role === "ADMIN";
  // milestone + supply-sale invoices are escrowed, only Syntax admin verifies the money, never the partner
  if ((payment.invoice.milestoneId || payment.invoice.enquiryId) && !isAdmin)
    throw new Error("Escrowed payments are verified by Syntax, contact support if this is wrong");
  const issuer = await issuerFor(payment.invoice);
  if (!isAdmin && issuer?.userId !== session.user.id) throw new Error("Only admin or the issuer can confirm");
  await prisma.payment.update({
    where: { id: paymentId },
    data: { status: "CONFIRMED", confirmedById: session.user.id, confirmedAt: new Date() },
  });
  await applyConfirmedPayment(paymentId);
  await audit(session.user.id, "PAYMENT_CONFIRMED", "Payment", paymentId, `${payment.invoice.number} · ${payment.invoice.currency} ${payment.amount}`);
  revalidatePath("/admin/finance");
  revalidatePath("/dashboard/billing");
  revalidatePath("/lab/billing");
  revalidatePath("/supplier/billing");
}

export async function rejectPayment(paymentId: string, formData: FormData) {
  const session = await requireAdmin();
  const note = String(formData.get("note") || "") || null;
  const payment = await prisma.payment.findUniqueOrThrow({ where: { id: paymentId }, include: { invoice: { include: { billedUser: { select: { role: true } } } } } });
  if (payment.status !== "PENDING") throw new Error("Payment already resolved");
  await prisma.payment.update({ where: { id: paymentId }, data: { status: "REJECTED", confirmedById: session.user.id, confirmedAt: new Date(), note: note ?? payment.note } });
  await notify({
    toUserId: payment.invoice.billedUserId,
    subject: `Payment could not be verified, ${payment.invoice.number}`,
    body: `The ${payment.invoice.currency} ${payment.amount.toLocaleString()} payment you reported was rejected${note ? `: ${note}` : "."} You can report it again or contact support.`,
    href: billingHref(payment.invoice.billedUser.role),
  });
  await audit(session.user.id, "PAYMENT_REJECTED", "Payment", paymentId, note ?? undefined);
  revalidatePath("/admin/finance");
  revalidatePath("/dashboard/billing");
}

/** admin records money already received offline, confirmed immediately */
export async function adminRecordPayment(invoiceId: string, formData: FormData) {
  const session = await requireAdmin();
  const invoice = await prisma.invoice.findUniqueOrThrow({ where: { id: invoiceId } });
  if (invoice.status === "PAID" || invoice.status === "VOID") throw new Error("Invoice already settled");
  const amount = Number(formData.get("amount"));
  const method = String(formData.get("method") || "BANK_TRANSFER");
  if (!amount || amount <= 0) throw new Error("Enter a valid amount");
  const payment = await prisma.payment.create({
    data: {
      paymentNo: await nextRef("PAY", { yearly: true }),
      invoiceId,
      amount,
      method: ["BANK_TRANSFER", "JAZZCASH", "EASYPAISA", "CARD", "CASH", "OTHER"].includes(method)
        ? (method as Payment["method"]) : "OTHER",
      reference: String(formData.get("reference") || "") || null,
      note: String(formData.get("note") || "") || null,
      status: "CONFIRMED",
      recordedById: session.user.id,
      confirmedById: session.user.id,
      confirmedAt: new Date(),
    },
  });
  await applyConfirmedPayment(payment.id);
  await audit(session.user.id, "PAYMENT_RECORDED", "Payment", payment.id, `${invoice.number} · ${invoice.currency} ${amount}`);
  revalidatePath("/admin/finance");
  revalidatePath("/dashboard/billing");
  revalidatePath("/lab/billing");
  revalidatePath("/supplier/billing");
}

export async function voidInvoice(invoiceId: string, formData: FormData) {
  const session = await requireAdmin();
  const note = String(formData.get("note") || "") || null;
  const invoice = await prisma.invoice.findUniqueOrThrow({ where: { id: invoiceId }, include: { payments: true } });
  if (invoice.payments.some((p) => p.status === "CONFIRMED")) throw new Error("Invoice has confirmed payments, refund flow required first");
  await prisma.invoice.update({ where: { id: invoiceId }, data: { status: "VOID", note: note ?? invoice.note } });
  await audit(session.user.id, "INVOICE_VOIDED", "Invoice", invoiceId, invoice.number);
  revalidatePath("/admin/finance");
  revalidatePath("/dashboard/billing");
  revalidatePath("/lab/billing");
  revalidatePath("/supplier/billing");
}

// ---------- plan changes (self-serve request → admin approves) ----------

export async function requestPlanChange(plan: string) {
  const session = await getSession();
  if (!session || !["PROVIDER", "SUPPLIER"].includes(session.user.role ?? "")) redirect("/login");
  if (!PLANS[plan as PlanKey]) throw new Error("Invalid plan");
  const planKey = plan as PlanKey;
  const sub = await prisma.subscription.findUnique({ where: { userId: session.user.id } });
  if (sub && sub.plan === plan) throw new Error("Already on this plan");
  if (!sub) {
    // no subscription yet, launch promo: free access first, invoice auto-issues at period end
    const pricing = await getPlanPricing(planKey);
    const planPrice = pricing.final;
    const freeEnd = freePeriodEnd();
    const created = await prisma.subscription.create({
      data: {
        userId: session.user.id, plan: planKey as Plan, pricePkr: planPrice,
        status: "ACTIVE", startedAt: new Date(), expiresAt: freeEnd, freeUntil: freeEnd,
      },
    });
    await audit(session.user.id, "SUBSCRIPTION_CREATED", "Subscription", created.id, `${planKey} · ${FREE_PERIOD_MONTHS}mo free`);
    await notifyAllAdmins(
      `New subscription: ${planKey}`,
      `${session.user.name} (${session.user.email}) started the ${PLANS[planKey].label} plan with ${FREE_PERIOD_MONTHS} months free. First invoice issues automatically at period end.`,
      "/admin/subscriptions"
    );
  } else {
    await prisma.subscription.update({
      where: { id: sub.id },
      data: { requestedPlan: plan, planChangeRequestedAt: new Date() },
    });
    await notifyAllAdmins(
      `Plan change requested: ${sub.plan} → ${plan}`,
      `${session.user.name} (${session.user.email}) requested to switch their subscription from ${sub.plan} to ${plan}. Approve it from the subscription row.`,
      "/admin/subscriptions"
    );
    await audit(session.user.id, "PLAN_CHANGE_REQUESTED", "Subscription", sub.id, `${sub.plan} → ${plan}`);
  }
  revalidatePath("/dashboard/billing");
  revalidatePath("/lab/billing");
  revalidatePath("/supplier/billing");
}

// ---------- platform fee invoices (admin) ----------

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
async function createFeeInvoice(transactionId: string) {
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

export async function issueFeeInvoice(transactionId: string) {
  const session = await requireAdmin();
  const result = await createFeeInvoice(transactionId);
  if (!result) throw new Error("Fee already invoiced");
  await audit(session.user.id, "FEE_INVOICE_ISSUED", "Invoice", result.inv.id, `${result.label} · ${result.inv.number}`);
  revalidatePath("/admin/transactions");
  revalidatePath("/admin/finance");
  revalidatePath("/lab/billing");
  revalidatePath("/supplier/billing");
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

// ---------- payouts (admin settlement records) ----------

export async function createPayout(formData: FormData) {
  const session = await requireAdmin();
  const payeeType = String(formData.get("payeeType"));
  const payeeId = String(formData.get("payeeId"));
  const periodStart = new Date(String(formData.get("periodStart")));
  const periodEnd = new Date(String(formData.get("periodEnd")));
  const grossAmount = Number(formData.get("grossAmount"));
  const feeAmount = Number(formData.get("feeAmount") || 0);
  const netAmount = grossAmount - feeAmount;
  if (!["PROVIDER", "SUPPLIER"].includes(payeeType)) throw new Error("Invalid payee type");
  if (!payeeId) throw new Error("Payee required");
  if (Number.isNaN(periodStart.getTime()) || Number.isNaN(periodEnd.getTime())) throw new Error("Invalid period dates");
  if (!Number.isFinite(grossAmount) || grossAmount <= 0) throw new Error("Gross amount must be a positive number");
  if (!Number.isFinite(feeAmount) || feeAmount < 0) throw new Error("Fee amount must be zero or positive");
  if (periodEnd <= periodStart) throw new Error("Period end must be after period start");
  if (netAmount <= 0) throw new Error("Net payout must be positive, fees cannot meet or exceed gross");

  let payeeUserId = "";
  let payeeOrg = "";
  if (payeeType === "PROVIDER") {
    const p = await prisma.providerProfile.findUniqueOrThrow({ where: { id: payeeId } });
    payeeUserId = p.userId; payeeOrg = p.orgName;
  } else {
    const p = await prisma.supplierProfile.findUniqueOrThrow({ where: { id: payeeId } });
    payeeUserId = p.userId; payeeOrg = p.orgName;
  }
  const payout = await prisma.payout.create({
    data: {
      payoutNo: await nextRef("PO", { yearly: true }),
      payeeType, payeeId, payeeUserId, payeeOrg,
      periodStart, periodEnd, grossAmount, feeAmount, netAmount,
      note: String(formData.get("note") || "") || null,
    },
  });
  await notify({
    toUserId: payeeUserId,
    subject: `Payout ${payout.payoutNo} scheduled, ${netAmount.toLocaleString()} PKR`,
    body: `A settlement of PKR ${netAmount.toLocaleString()} (gross ${grossAmount.toLocaleString()} − fees ${feeAmount.toLocaleString()}) for ${periodStart.toLocaleDateString()} → ${periodEnd.toLocaleDateString()} is on the books. Track it under Billing → Payouts.`,
    href: payeeType === "PROVIDER" ? "/lab/billing" : "/supplier/billing",
  });
  await audit(session.user.id, "PAYOUT_CREATED", "Payout", payout.id, `${payeeOrg} · net ${netAmount}`);
  revalidatePath("/admin/finance");
  revalidatePath("/lab/billing");
  revalidatePath("/supplier/billing");
}

export async function setPayoutStatus(id: string, status: "PROCESSING" | "PAID" | "CANCELLED", formData?: FormData) {
  const session = await requireAdmin();
  const reference = formData ? String(formData.get("reference") || "") || null : null;
  const payout = await prisma.payout.update({
    where: { id },
    data: { status, paidAt: status === "PAID" ? new Date() : null, reference: reference ?? undefined },
  });
  if (status === "PAID") {
    await notify({
      toUserId: payout.payeeUserId,
      subject: `Payout sent, PKR ${payout.netAmount.toLocaleString()}`,
      body: `Your settlement of PKR ${payout.netAmount.toLocaleString()} was paid${payout.reference ? ` (ref ${payout.reference})` : ""}. It will reflect in your account per your bank's timeline.`,
      href: payout.payeeType === "PROVIDER" ? "/lab/billing" : "/supplier/billing",
    });
  }
  await audit(session.user.id, `PAYOUT_${status}`, "Payout", id, payout.payeeOrg);
  revalidatePath("/admin/finance");
  revalidatePath("/lab/billing");
  revalidatePath("/supplier/billing");
}

// ---------- feature add-ons (customers + Basic-tier partners) ----------

/** Purchase the Analytics add-on, issues a PLATFORM invoice; unlocks after payment is confirmed. */
export async function requestAnalyticsAddOn() {
  const session = await getSession();
  // customers and Basic-tier labs, supplier analytics is included for all suppliers
  if (!session || !["CUSTOMER", "PROVIDER"].includes(session.user.role ?? "")) redirect("/login");
  if (await hasAnalyticsAccess(session.user.id)) throw new Error("Analytics is already unlocked on your account");
  const pending = await prisma.addOn.findFirst({
    where: { userId: session.user.id, kind: "ANALYTICS", status: "PENDING_PAYMENT" },
  });
  if (pending) throw new Error("You already have an unpaid add-on invoice, settle it from Billing to activate.");
  const addonPricing = await getAnalyticsAddonPricing();
  const price = addonPricing.final;
  const addOn = await prisma.addOn.create({
    data: { userId: session.user.id, kind: "ANALYTICS", label: "Analytics add-on", pricePkr: price },
  });
  await issueInvoice({
    billedUserId: session.user.id,
    issuerType: "PLATFORM",
    addOnId: addOn.id,
    currency: "PKR",
    dueAt: new Date(Date.now() + (await getInvoiceDueDays()) * 864e5),
    note: "Analytics add-on, 1-year unlock",
    items: [{ description: `Gateway Analytics add-on, sample & report analysis dashboard (1 year)${discountNote(addonPricing)}`, unitPrice: price }],
  });
  await notifyAllAdmins(
    `Add-on requested: Analytics`,
    `${session.user.name} (${session.user.email}) requested the Analytics add-on, invoice issued, confirm payment to activate.`,
    "/admin/finance"
  );
  await audit(session.user.id, "ADDON_REQUESTED", "AddOn", addOn.id, "ANALYTICS");
  revalidatePath("/dashboard/analytics");
  revalidatePath("/lab/analytics");
  revalidatePath("/supplier/analytics");
  revalidatePath("/dashboard/billing");
  revalidatePath("/lab/billing");
  revalidatePath("/supplier/billing");
}
