export const instant = false

import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/session";
import { PageHead, StatCard } from "@/components/portal/ui";
import { ExpenseCreateForm, ExpenseRow, type ExpenseLite } from "./expense-forms";

const money = (n: number) => `PKR ${n.toLocaleString()}`;

export default async function ExpensesPage() {
  await requireRole("ADMIN");
  const entries = await prisma.expenseEntry.findMany({
    include: {
      files: { orderBy: { createdAt: "asc" } },
      createdBy: { select: { name: true } },
      lastEditor: { select: { name: true } },
    },
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    take: 300,
  });

  const now = new Date();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const total = entries.reduce((n, e) => n + e.amount, 0);
  const dueTotal = entries.filter((e) => e.status === "DUE").reduce((n, e) => n + e.amount, 0);
  const thisMonth = entries.filter((e) => e.date >= monthStart).reduce((n, e) => n + e.amount, 0);
  const fileCount = entries.reduce((n, e) => n + e.files.length, 0);

  const rows: ExpenseLite[] = entries.map((e) => ({
    id: e.id,
    entryNo: e.entryNo,
    date: e.date.toISOString(),
    category: e.category,
    payee: e.payee,
    description: e.description,
    amount: e.amount,
    status: e.status,
    method: e.method,
    reference: e.reference,
    notes: e.notes,
    createdBy: e.createdBy.name,
    createdAt: e.createdAt.toISOString(),
    updatedAt: e.updatedAt.toISOString(),
    lastEditor: e.lastEditor?.name ?? null,
    files: e.files.map((f) => ({ id: f.id, storageKey: f.storageKey, filename: f.filename, sizeBytes: f.sizeBytes })),
  }));

  return (
    <>
      <PageHead
        title="Syntax expenses"
        sub="Internal expense register — admin-only record of company spending with evidence files."
        action={<Link href="/api/admin/export/expenses" className="btn-outline !py-2 text-[12.5px]">Export CSV</Link>}
      />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total recorded" value={money(total)} sub={`${entries.length} entries`} />
        <StatCard label="Outstanding (due)" value={money(dueTotal)} sub="unpaid expenses" />
        <StatCard label="This month" value={money(thisMonth)} sub={now.toLocaleString("en-GB", { month: "long", year: "numeric" })} />
        <StatCard label="Evidence files" value={fileCount} sub="receipts & invoices" />
      </div>

      <ExpenseCreateForm />

      <div className="card divide-y divide-line">
        {rows.length === 0 && (
          <p className="px-5 py-10 text-center text-[13px] text-muted">No expenses recorded yet — use the form above to add the first entry.</p>
        )}
        {rows.map((e) => <ExpenseRow key={e.id} entry={e} />)}
      </div>
    </>
  );
}
