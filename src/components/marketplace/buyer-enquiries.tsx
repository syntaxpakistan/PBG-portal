import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { StatusBadge } from "@/components/portal/ui";
import { pkr } from "@/lib/constants";
import { acceptEnquiryQuote, confirmEnquiryReceived } from "@/lib/actions/marketplace";
import { SubmitButton } from "@/components/portal/submit-button";

const OPEN_STATUSES = ["OPEN", "QUOTED", "ANSWERED", "INVOICED", "PAID", "FULFILLED"];

/** Buyer-side order list, shared by the lab and customer portals. */
export async function BuyerEnquiries({ buyerId, basePath, billingPath }: { buyerId: string; basePath: string; billingPath: string }) {
  const enquiries = await prisma.enquiry.findMany({
    where: { buyerId },
    include: {
      product: { select: { name: true, price: true, unit: true } },
      supplier: { select: { orgName: true, city: true } },
      invoice: { select: { number: true, status: true } },
    },
    orderBy: { createdAt: "desc" },
  });
  const open = enquiries.filter((e) => OPEN_STATUSES.includes(e.status)).length;

  return (
    <div className="card divide-y divide-line">
      {enquiries.length === 0 && (
        <p className="px-5 py-8 text-center text-[13px] text-muted">
          No orders yet, browse the <Link href={basePath === "/lab/enquiries" ? "/lab/supplies" : "/dashboard/marketplace"} className="font-medium text-blue hover:underline">marketplace</Link> and send an enquiry to a supplier.
        </p>
      )}
      {enquiries.map((e) => (
        <div key={e.id} className="px-5 py-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[13.5px] font-medium text-ink">
                <span className="font-mono text-[11.5px] font-semibold text-muted">{e.enquiryNo}</span> · {e.product.name} × {e.qty}
              </div>
              <div className="mt-0.5 text-[12px] text-muted">
                {e.supplier.orgName} · {e.supplier.city} · sent {e.createdAt.toLocaleDateString()}
              </div>
              {e.message && <p className="mt-1.5 truncate text-[12.5px] text-body">&ldquo;{e.message}&rdquo;</p>}
            </div>
            <div className="flex shrink-0 items-center gap-3">
              <StatusBadge status={e.status} />
              <Link href={`${basePath}/${e.id}`} className="text-[12px] font-medium text-blue hover:underline">Open order →</Link>
            </div>
          </div>

          {e.status === "QUOTED" && e.quotedPrice != null && (
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-(--st-blue-bg) px-3.5 py-2.5 text-[12.5px] text-(--st-blue-fg)">
              <span>
                Offer: <strong>{pkr(e.quotedPrice)}</strong>
                {e.leadTimeDays != null && ` · ${e.leadTimeDays}d lead`}
                {e.reply && <span className="mt-0.5 block text-[11.5px]">{e.reply}</span>}
              </span>
              <form action={acceptEnquiryQuote.bind(null, e.id)}>
                <SubmitButton className="rounded-md bg-navy px-3 py-1.5 text-[11.5px] font-semibold text-yellow hover:bg-navy-2">Accept &amp; get invoice</SubmitButton>
              </form>
            </div>
          )}
          {e.status === "QUOTED" && e.quotedPrice == null && (
            <div className="mt-2.5 rounded-lg bg-(--st-blue-bg) px-3.5 py-2.5 text-[12.5px] text-(--st-blue-fg)">
              Supplier replied{e.reply ? `: ${e.reply}` : ""}
            </div>
          )}
          {e.status === "INVOICED" && (
            <div className="mt-2.5 rounded-lg bg-(--st-amber-bg) px-3.5 py-2.5 text-[12.5px] text-(--st-amber-fg)">
              Invoice {e.invoice?.number ?? ""} issued, pay through Billing and Syntax verifies it with the supplier.{" "}
              <Link href={billingPath} className="font-semibold underline underline-offset-2">Go to Billing →</Link>
            </div>
          )}
          {e.status === "PAID" && (
            <div className="mt-2.5 rounded-lg bg-(--st-green-bg) px-3.5 py-2.5 text-[12.5px] text-(--st-green-fg)">
              Payment verified by Syntax, the supplier is fulfilling your order.
            </div>
          )}
          {e.status === "FULFILLED" && (
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-(--st-green-bg) px-3.5 py-2.5 text-[12.5px] text-(--st-green-fg)">
              <span>
                Order shipped{(e.courier || e.trackingNo) ? ` via ${[e.courier, e.trackingNo && `#${e.trackingNo}`].filter(Boolean).join(" · ")}` : ""}
              </span>
              <form action={confirmEnquiryReceived.bind(null, e.id)}>
                <SubmitButton className="rounded-md bg-(--st-green-fg) px-3 py-1.5 text-[11.5px] font-semibold text-white hover:opacity-90">Confirm received</SubmitButton>
              </form>
            </div>
          )}
          {e.status === "DELIVERED" && (
            <div className="mt-2.5 rounded-lg bg-(--st-green-bg) px-3.5 py-2.5 text-[12.5px] text-(--st-green-fg)">
              Delivered, receipt confirmed. Order complete.
            </div>
          )}
          {e.status === "CLOSED" && (
            <div className="mt-2.5 rounded-lg bg-paper-2 px-3.5 py-2.5 text-[12.5px] text-muted">
              Order closed{e.declineReason ? `, ${e.declineReason}` : ""}
            </div>
          )}
        </div>
      ))}
      <p className="px-5 py-3 text-[11.5px] text-muted">{enquiries.length} total · {open} in progress</p>
    </div>
  );
}
