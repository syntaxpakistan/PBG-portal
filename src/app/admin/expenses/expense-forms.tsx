"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Pencil, Printer, Trash2, Paperclip, X } from "lucide-react";
import { toast } from "sonner";
import { createExpense, updateExpense, deleteExpense, removeExpenseFile, setExpenseStatus } from "@/lib/actions/expenses";
import { FileLink } from "@/components/portal/file-link";

export const EXPENSE_CATEGORIES = [
  "Travel", "Software & subscriptions", "Hardware & equipment", "Lab consumables",
  "Office & admin", "Marketing", "Professional services", "Utilities & rent",
  "Salaries & wages", "Other",
];
const METHODS = [
  ["", "— select —"], ["BANK_TRANSFER", "Bank transfer"], ["JAZZCASH", "JazzCash"],
  ["EASYPAISA", "EasyPaisa"], ["CARD", "Card"], ["CASH", "Cash"], ["OTHER", "Other"],
] as const;

const input = "w-full rounded-lg border border-line bg-surface px-3 py-2 text-[12.5px] text-ink outline-none focus:border-navy-3";
const label = "mb-1 block text-[11.5px] font-medium text-muted";

export interface ExpenseLite {
  id: string;
  entryNo: string;
  date: string; // ISO
  category: string;
  payee: string;
  description: string;
  amount: number;
  status: "PAID" | "DUE" | "CANCELLED";
  method: string | null;
  reference: string | null;
  notes: string | null;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  lastEditor: string | null;
  files: { id: string; storageKey: string; filename: string; sizeBytes: number }[];
}

function useAct() {
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  return {
    loading,
    async act(fn: () => Promise<unknown>, msg: string, done?: () => void) {
      setLoading(true);
      try { await fn(); toast.success(msg); router.refresh(); done?.(); }
      catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); }
      setLoading(false);
    },
  };
}

function Fields({ entry }: { entry?: ExpenseLite }) {
  const d = entry ? new Date(entry.date) : null;
  const dateVal = d ? d.toISOString().slice(0, 10) : "";
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label className={label}>Date *</label>
          <input name="date" type="date" required defaultValue={dateVal} className={input} />
        </div>
        <div>
          <label className={label}>Category *</label>
          <select name="category" required defaultValue={entry?.category ?? ""} className={input}>
            <option value="" disabled>Select category</option>
            {EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div>
          <label className={label}>Payee / vendor *</label>
          <input name="payee" required defaultValue={entry?.payee} placeholder="e.g. PTCL, Microsoft, vendor name" className={input} />
        </div>
        <div>
          <label className={label}>Amount (PKR) *</label>
          <input name="amount" type="number" step="0.01" min="0.01" required defaultValue={entry?.amount} placeholder="0.00" className={input} />
        </div>
      </div>
      <div className="mt-3">
        <label className={label}>Description *</label>
        <input name="description" required defaultValue={entry?.description} placeholder="What was this expense for?" className={input} />
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label className={label}>Status</label>
          <select name="status" defaultValue={entry?.status ?? "DUE"} className={input}>
            <option value="DUE">Due (unpaid)</option>
            <option value="PAID">Paid</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        </div>
        <div>
          <label className={label}>Payment method</label>
          <select name="method" defaultValue={entry?.method ?? ""} className={input}>
            {METHODS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
        <div>
          <label className={label}>Reference / invoice no.</label>
          <input name="reference" defaultValue={entry?.reference ?? ""} placeholder="Receipt or transaction ref" className={input} />
        </div>
        <div>
          <label className={label}>Notes</label>
          <input name="notes" defaultValue={entry?.notes ?? ""} placeholder="Optional remarks" className={input} />
        </div>
      </div>
      <div className="mt-3">
        <label className={label}>
          <Paperclip className="mr-1 inline size-3.5" />
          Evidence files {entry ? "(add more)" : ""} — PDF, scans, receipts
        </label>
        <input name="files" type="file" multiple className="w-full text-[12.5px] text-body file:mr-3 file:rounded-lg file:border-0 file:bg-navy file:px-3 file:py-1.5 file:text-[12px] file:font-medium file:text-white" />
      </div>
    </>
  );
}

export function ExpenseCreateForm() {
  const { loading, act } = useAct();
  const [open, setOpen] = useState(true);
  return (
    <div className="card mb-6 p-5">
      <button type="button" onClick={() => setOpen(!open)} className="text-[14px] font-semibold text-ink">
        {open ? "▾" : "▸"} Record a new expense
      </button>
      {open && (
        <form
          action={async (fd) => { await act(() => createExpense(fd), "Expense recorded."); }}
          className="mt-4"
        >
          <Fields />
          <div className="mt-4 flex justify-end">
            <button type="submit" disabled={loading} className="btn-primary !py-2.5 text-[13px]">
              {loading ? <Loader2 className="size-4 animate-spin" /> : "Save expense"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

export function ExpenseRow({ entry }: { entry: ExpenseLite }) {
  const { loading, act } = useAct();
  const [editing, setEditing] = useState(false);
  const updated = entry.updatedAt !== entry.createdAt;
  const fmtDate = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
  const fmtTs = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });

  return (
    <div className="px-5 py-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 text-[13px]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[12px] font-semibold text-ink">{entry.entryNo}</span>
            <span className="rounded-full bg-paper-2 px-2 py-0.5 text-[11px] font-medium text-body">{entry.category}</span>
            <button
              type="button"
              title="Click to change status"
              onClick={() => {
                const next = entry.status === "DUE" ? "PAID" : entry.status === "PAID" ? "CANCELLED" : "DUE";
                act(() => setExpenseStatus(entry.id, next), `Status → ${next === "DUE" ? "Due" : next === "PAID" ? "Paid" : "Cancelled"}.`);
              }}
              className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                entry.status === "PAID" ? "bg-(--st-green-bg) text-(--st-green-fg)"
                : entry.status === "CANCELLED" ? "bg-paper-2 text-muted line-through"
                : "bg-(--st-amber-bg) text-(--st-amber-fg)"
              } hover:ring-2 hover:ring-navy/30`}
            >
              {entry.status === "DUE" ? "Due" : entry.status === "PAID" ? "Paid" : "Cancelled"}
            </button>
            <span className="text-muted">{fmtDate(entry.date)}</span>
          </div>
          <p className="mt-1 font-medium text-ink">{entry.payee} — {entry.description}</p>
          <p className="mt-0.5 text-[12px] text-muted">
            {entry.method ? entry.method.replaceAll("_", " ") : "no method"}
            {entry.reference ? ` · ref ${entry.reference}` : ""}
            {entry.notes ? ` · ${entry.notes}` : ""}
          </p>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            {entry.files.map((f) => (
              <span key={f.id} className="inline-flex items-center gap-1">
                <FileLink storageKey={f.storageKey} filename={f.filename} compact />
                <button
                  type="button"
                  title="Remove file"
                  onClick={() => act(() => removeExpenseFile(f.id), "File removed.")}
                  className="grid size-5 place-items-center rounded text-muted hover:bg-black/5 hover:text-red-600"
                >
                  <X className="size-3" />
                </button>
              </span>
            ))}
          </div>
          <p className="mt-1.5 text-[11px] text-muted">
            by {entry.createdBy} · {fmtTs(entry.createdAt)}
            {updated && <> · edited by {entry.lastEditor ?? "admin"} · {fmtTs(entry.updatedAt)}</>}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="font-display text-[16px] font-semibold text-ink">PKR {entry.amount.toLocaleString()}</span>
          {entry.status === "DUE" && (
            <button
              type="button"
              onClick={() => act(() => setExpenseStatus(entry.id, "PAID"), "Marked as paid.")}
              className="rounded-full bg-(--st-green-bg) px-3 py-1 text-[11.5px] font-semibold text-(--st-green-fg) hover:opacity-80"
            >
              Mark paid
            </button>
          )}
          <Link
            href={`/admin/expenses/${entry.id}`}
            title="Open voucher / print"
            className="grid size-8 place-items-center rounded-lg border border-line text-muted hover:border-navy hover:text-navy"
          >
            <Printer className="size-4" />
          </Link>
          <button type="button" onClick={() => setEditing(!editing)} className="btn-outline !px-3 !py-1.5 text-[12px]">
            <Pencil className="size-3.5" /> {editing ? "Close" : "Edit"}
          </button>
          <button
            type="button"
            onClick={() => { if (confirm(`Delete ${entry.entryNo} (${entry.payee}, PKR ${entry.amount.toLocaleString()})?`)) act(() => deleteExpense(entry.id), "Expense deleted."); }}
            className="grid size-8 place-items-center rounded-lg border border-line text-muted hover:border-red-200 hover:text-red-600"
          >
            <Trash2 className="size-4" />
          </button>
        </div>
      </div>
      {editing && (
        <form
          action={async (fd) => { await act(() => updateExpense(entry.id, fd), "Expense updated.", () => setEditing(false)); }}
          className="mt-4 rounded-lg border border-line bg-paper-2 p-4"
        >
          <Fields entry={entry} />
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" onClick={() => setEditing(false)} className="btn-outline !py-2 text-[12.5px]">Cancel</button>
            <button type="submit" disabled={loading} className="btn-primary !py-2 text-[12.5px]">
              {loading ? <Loader2 className="size-4 animate-spin" /> : "Save changes"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
