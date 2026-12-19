export const instant = false

import { requireRole } from "@/lib/session";
import { PageHead } from "@/components/portal/ui";
import { BuyerEnquiries } from "@/components/marketplace/buyer-enquiries";

export default async function CustomerEnquiriesPage() {
  const session = await requireRole("CUSTOMER");

  return (
    <>
      <PageHead title="My orders" sub="Supply orders you have sent to suppliers, quotes, invoices and deliveries in one place." />
      <BuyerEnquiries buyerId={session.user.id} basePath="/dashboard/enquiries" billingPath="/dashboard/billing" />
    </>
  );
}
