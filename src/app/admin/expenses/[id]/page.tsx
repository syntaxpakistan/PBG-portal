export const instant = false

import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/session";
import { amountInWords } from "@/lib/amount-words";
import { FileLink } from "@/components/portal/file-link";
import { PrintButton } from "./print-button";

const METHOD_LABEL: Record<string, string> = {
  BANK_TRANSFER: "Bank transfer", CASH: "Cash", JAZZCASH: "JazzCash", EASYPAISA: "EasyPaisa",
  CARD: "Card", OTHER: "Other",
};
const STATUS_STYLE: Record<string, string> = {
  PAID: "border-green-600 text-green-700",
  DUE: "border-amber-600 text-amber-700",
  CANCELLED: "border-red-600 text-red-700",
};
const money = (n: number) => `PKR ${n.toLocaleString("en-PK", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fmtDate = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
const fmtDT = (d: Date) => `${fmtDate(d)} · ${d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`;

export default async function ExpenseVoucherPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireRole("ADMIN");

  const entry = await prisma.expenseEntry.findUnique({
    where: { id },
    include: {
      files: { orderBy: { createdAt: "asc" } },
      createdBy: { select: { name: true } },
      lastEditor: { select: { name: true } },
    },
  });
  if (!entry) notFound();

  const meta: [string, string][] = [
    ["Voucher date", fmtDate(entry.date)],
    ["Category", entry.category],
    ...(entry.method ? [["Payment method", METHOD_LABEL[entry.method] ?? entry.method] as [string, string]] : []),
    ...(entry.reference ? [["Reference / invoice no.", entry.reference] as [string, string]] : []),
  ];

  return (
    <main className="min-h-screen bg-paper-2 py-10 print:bg-white print:py-0">
      <div className="mx-auto max-w-3xl px-6">
        <div className="mb-4 flex items-center justify-between print:hidden">
          <Link href="/admin/expenses" className="inline-flex items-center gap-1.5 text-[12.5px] text-muted hover:text-ink">
            <ArrowLeft className="size-3.5" /> Back to expenses
          </Link>
          <PrintButton />
        </div>

        <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-sm print:rounded-none print:border-0 print:shadow-none">
          {/* header */}
          <div className="flex items-center justify-between border-b-2 border-navy px-6 py-4">
            <div className="flex items-center gap-3">
              <Image src="/brand/syntax-logo.webp" alt="Syntax of Life (Pvt) Ltd" width={800} height={200} priority className="h-9 w-auto" />
              <div className="border-l border-line pl-3">
                <div className="text-[13px] font-semibold text-ink">Syntax of Life (Pvt) Ltd</div>
                <div className="text-[10.5px] text-muted">Pakistan Biotechnology Gateway · biotechnologygateway.com</div>
              </div>
            </div>
            <div className="text-right">
              <div className="font-display text-[18px] font-semibold uppercase tracking-wide text-ink">Expense Voucher</div>
              <div className="font-mono text-[11.5px] font-semibold text-navy">{entry.entryNo}</div>
            </div>
          </div>

          {/* meta strip — one line */}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 border-b border-line bg-paper-2 px-6 py-2 text-[11px] print:bg-white">
            {meta.map(([k, v], i) => (
              <span key={k} className="whitespace-nowrap">
                {i > 0 && <span className="mr-5 text-line">|</span>}
                <span className="font-bold uppercase tracking-wider text-muted">{k}: </span>
                <span className="font-medium capitalize text-ink">{v}</span>
              </span>
            ))}
            <span className="ml-auto whitespace-nowrap">
              <span className={`inline-block rounded border px-1.5 py-px text-[10px] font-bold uppercase tracking-widest ${STATUS_STYLE[entry.status] ?? STATUS_STYLE.DUE} ${entry.status === "CANCELLED" ? "line-through" : ""}`}>
                {entry.status}
              </span>
            </span>
          </div>

          {/* particulars table */}
          <table className="w-full text-left text-[12px]">
            <thead>
              <tr className="border-b border-line text-[10px] uppercase tracking-wider text-muted">
                <th className="w-[34%] px-6 py-2 font-semibold">Particulars</th>
                <th className="px-3 py-2 font-semibold">Details</th>
                <th className="w-[22%] px-6 py-2 text-right font-semibold">Amount (PKR)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              <tr>
                <td className="px-6 py-2.5 align-top font-semibold text-ink">Payee / vendor</td>
                <td className="px-3 py-2.5 text-body">{entry.payee}</td>
                <td className="px-6 py-2.5 text-right align-top font-semibold text-ink" rowSpan={2}>{money(entry.amount)}</td>
              </tr>
              <tr>
                <td className="px-6 py-2.5 align-top font-semibold text-ink">Narration</td>
                <td className="px-3 py-2.5 text-body">{entry.description}</td>
              </tr>
              {entry.notes && entry.notes !== entry.description && (
                <tr>
                  <td className="px-6 py-2.5 align-top font-semibold text-ink">Notes</td>
                  <td className="px-3 py-2.5 text-body">{entry.notes}</td>
                </tr>
              )}
            </tbody>
          </table>

          {/* amount in words strip */}
          <div className="border-y border-line bg-paper-2 px-6 py-2 text-[11.5px] print:bg-white">
            <span className="font-bold uppercase tracking-wider text-muted">In words: </span>
            <span className="font-medium italic text-ink">{amountInWords(entry.amount)}</span>
          </div>

          {/* evidence */}
          {entry.files.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 border-b border-line px-6 py-2.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted">Evidence ({entry.files.length}):</span>
              {entry.files.map((f) => (
                <FileLink key={f.id} storageKey={f.storageKey} filename={f.filename} />
              ))}
            </div>
          )}

          {/* signatures */}
          <div className="grid grid-cols-3 gap-6 px-6 py-6">
            <div>
              <div className="text-[11px] font-semibold text-ink">Prepared by</div>
              <div className="mt-0.5 text-[11px] text-body">{entry.createdBy?.name ?? "Admin"}</div>
              <div className="text-[10px] text-muted">{fmtDate(entry.createdAt)}</div>
            </div>
            <div className="text-center">
              <div className="mx-auto mt-8 w-40 border-t border-ink/40 pt-1 text-[10px] font-semibold uppercase tracking-wider text-muted">
                Authorized signature
              </div>
            </div>
            <div className="text-center">
              <div className="mx-auto mt-8 w-40 border-t border-ink/40 pt-1 text-[10px] font-semibold uppercase tracking-wider text-muted">
                Receiver&apos;s signature
              </div>
            </div>
          </div>

          {/* footer */}
          <div className="flex items-center justify-between border-t border-line bg-paper-2 px-6 py-2 text-[9.5px] text-muted print:bg-white">
            <span>{entry.entryNo} · recorded {fmtDT(entry.createdAt)}{entry.lastEditor && entry.updatedAt.getTime() !== entry.createdAt.getTime() ? ` · last edited by ${entry.lastEditor.name} ${fmtDT(entry.updatedAt)}` : ""}</span>
            <span>Generated by Pakistan Biotechnology Gateway</span>
          </div>
        </div>
      </div>
    </main>
  );
}
