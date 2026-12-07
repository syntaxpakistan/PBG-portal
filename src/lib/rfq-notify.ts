import { prisma } from "@/lib/prisma";
import { notify } from "@/lib/notify";

/**
 * Internal RFQ broadcast helper — NOT a "use server" module.
 * Called only from server actions / admin flows, never a public endpoint.
 */
export async function notifyProvidersForRfq(rfq: { id: string; refNo: string; title: string; organism: string; sampleCount: number; sampleType: string; serviceCategory: string; requestedOutput?: string | null; deadline?: Date | null; budgetHint?: string | null; customerId: string }, board = false) {
  const cat = rfq.serviceCategory.toLowerCase();
  const providers = await prisma.providerProfile.findMany({ where: { status: "APPROVED" } });
  const routed = providers.filter((p) =>
    !p.serviceCategories ||
    p.serviceCategories.split(",").some((c) => cat.includes(c.trim().toLowerCase()) || c.trim().toLowerCase().includes(cat))
  );
  const invitedSet = new Set(
    (await prisma.rfqInvite.findMany({ where: { rfqId: rfq.id }, select: { providerId: true } })).map((i) => i.providerId)
  );
  const targets = new Map(
    [...(routed.length ? routed : providers), ...providers.filter((p) => invitedSet.has(p.id))].map((p) => [p.id, p])
  );
  // PRO/CUSTOM partners get priority routing, every capability-matched RFQ reaches them
  const prioritySubs = await prisma.subscription.findMany({
    where: { userId: { in: providers.map((p) => p.userId) }, status: "ACTIVE", plan: { in: ["PRO", "CUSTOM"] } },
    select: { userId: true },
  });
  const priorityUsers = new Set(prioritySubs.map((s) => s.userId));
  for (const p of providers) {
    if (priorityUsers.has(p.userId) && (routed.some((r) => r.id === p.id) || invitedSet.has(p.id))) targets.set(p.id, p);
  }
  const details = [
    `${rfq.title}`,
    `${rfq.serviceCategory} · ${rfq.organism} · ${rfq.sampleCount} × ${rfq.sampleType}`,
    rfq.requestedOutput ? `Output: ${rfq.requestedOutput}` : null,
    rfq.deadline ? `Deadline: ${rfq.deadline.toLocaleDateString()}` : null,
    rfq.budgetHint ? `Budget hint: ${rfq.budgetHint}` : null,
  ].filter(Boolean).join(", ");
  for (const p of targets.values()) {
    await notify({
      toUserId: p.userId,
      subject: invitedSet.has(p.id) ? `You were invited to quote: ${rfq.refNo}` : board ? `New request on the board: ${rfq.refNo}` : `New RFQ routed to you: ${rfq.refNo}`,
      body: `${details}. Open your lab portal to review the full request and submit a sealed quote.`,
      href: `/lab/rfqs/${rfq.id}`,
    });
  }
}
