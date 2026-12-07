"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { saveUpload } from "@/lib/files";
import { nextRef } from "@/lib/refs";

const METHODS = ["BANK_TRANSFER", "JAZZCASH", "EASYPAISA", "CARD", "CASH", "OTHER"];
const STATUSES = ["PAID", "DUE", "CANCELLED"];

async function requireAdmin() {
  const session = await getSession();
  if (!session || session.user.role !== "ADMIN") throw new Error("Admin only");
  return session;
}

async function audit(actorId: string, action: string, entityId: string, meta?: string) {
  await prisma.auditLog.create({ data: { actorId, action, entity: "ExpenseEntry", entityId, meta } });
}

function parseForm(formData: FormData) {
  const dateStr = String(formData.get("date") || "").trim();
  const amount = Number(formData.get("amount"));
  const method = String(formData.get("method") || "").trim().toUpperCase();
  if (!dateStr || Number.isNaN(new Date(dateStr).getTime())) throw new Error("Date is required");
  if (!Number.isFinite(amount) || amount <= 0) throw new Error("Amount must be a positive number");
  const category = String(formData.get("category") || "").trim();
  const payee = String(formData.get("payee") || "").trim();
  const description = String(formData.get("description") || "").trim();
  if (!category) throw new Error("Category is required");
  if (!payee) throw new Error("Payee / vendor is required");
  if (!description) throw new Error("Description is required");
  if (method && !METHODS.includes(method)) throw new Error("Invalid payment method");
  const status = String(formData.get("status") || "DUE").trim().toUpperCase();
  if (!STATUSES.includes(status)) throw new Error("Invalid status");
  return {
    status: status as "PAID" | "DUE" | "CANCELLED",
    date: new Date(`${dateStr}T00:00:00.000Z`),
    category,
    payee,
    description,
    amount,
    method: method || null,
    reference: String(formData.get("reference") || "").trim() || null,
    notes: String(formData.get("notes") || "").trim() || null,
  };
}

async function saveEvidenceFiles(formData: FormData) {
  const files = formData.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  const rows = [];
  for (const file of files) {
    const saved = await saveUpload(file);
    rows.push({ storageKey: saved.key, filename: file.name, sizeBytes: file.size });
  }
  return rows;
}

export async function createExpense(formData: FormData) {
  const session = await requireAdmin();
  const data = parseForm(formData);
  const files = await saveEvidenceFiles(formData);
  const entryNo = await nextRef("EXP", { yearly: true });
  const entry = await prisma.expenseEntry.create({
    data: {
      ...data,
      entryNo,
      createdById: session.user.id,
      files: { create: files },
    },
  });
  await audit(session.user.id, "EXPENSE_CREATED", entry.id, `${entryNo} · ${data.payee} · PKR ${data.amount}`);
  revalidatePath("/admin/expenses");
  return entry.id;
}

export async function updateExpense(id: string, formData: FormData) {
  const session = await requireAdmin();
  const entry = await prisma.expenseEntry.findUnique({ where: { id }, select: { id: true, entryNo: true } });
  if (!entry) throw new Error("Expense not found");
  const data = parseForm(formData);
  const files = await saveEvidenceFiles(formData);
  await prisma.expenseEntry.update({
    where: { id },
    data: { ...data, lastEditorId: session.user.id, files: files.length ? { create: files } : undefined },
  });
  await audit(session.user.id, "EXPENSE_UPDATED", id, `${entry.entryNo} · ${data.payee} · PKR ${data.amount}`);
  revalidatePath("/admin/expenses");
}

export async function setExpenseStatus(id: string, status: "PAID" | "DUE" | "CANCELLED") {
  const session = await requireAdmin();
  if (!STATUSES.includes(status)) throw new Error("Invalid status");
  const entry = await prisma.expenseEntry.update({
    where: { id },
    data: { status, lastEditorId: session.user.id },
    select: { entryNo: true, payee: true, amount: true },
  });
  await audit(session.user.id, "EXPENSE_STATUS", id, `${entry.entryNo} · ${entry.payee} · PKR ${entry.amount} → ${status}`);
  revalidatePath("/admin/expenses");
}

export async function removeExpenseFile(fileId: string) {
  const session = await requireAdmin();
  const file = await prisma.expenseFile.delete({ where: { id: fileId }, select: { entryId: true } });
  await audit(session.user.id, "EXPENSE_FILE_REMOVED", file.entryId, fileId);
  revalidatePath("/admin/expenses");
}

export async function deleteExpense(id: string) {
  const session = await requireAdmin();
  const entry = await prisma.expenseEntry.findUnique({ where: { id }, select: { entryNo: true, payee: true, amount: true } });
  if (!entry) throw new Error("Expense not found");
  await prisma.expenseEntry.delete({ where: { id } });
  await audit(session.user.id, "EXPENSE_DELETED", id, `${entry.entryNo} · ${entry.payee} · PKR ${entry.amount}`);
  revalidatePath("/admin/expenses");
}
