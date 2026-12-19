export const instant = false

import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/session";
import { PageHead } from "@/components/portal/ui";
import { BuyerEnquiries } from "@/components/marketplace/buyer-enquiries";

export default async function LabEnquiriesPage() {
  const session = await requireRole("PROVIDER");
  const profile = await prisma.providerProfile.findUnique({ where: { userId: session.user.id }, select: { id: true } });
  if (!profile) notFound();

  return (
    <>
      <PageHead title="My orders" sub="Supply orders you have sent to suppliers, quotes, invoices and deliveries in one place." />
      <BuyerEnquiries buyerId={session.user.id} basePath="/lab/enquiries" billingPath="/lab/billing" />
    </>
  );
}
