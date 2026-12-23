import type { Metadata } from "next";
import Order from "@/components/Order";
import { Go } from "@/components/Shop";
import { getOrder } from "@/lib/data";

export const metadata: Metadata = { title: "Your order", robots: { index: false }, referrer: "no-referrer" };

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params, order = await getOrder(token);
  if (order) return <Order order={order} token={token} />;
  return <div className="done"><h1>We can&apos;t find that order</h1><p>The link may be incomplete. Your order number and phone number will bring it back.</p><p style={{ marginTop: 24 }}><Go className="btn dark" href="/find-order"><span>Find my order</span></Go></p></div>;
}
