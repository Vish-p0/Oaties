"use client";
import { rs } from "@/lib/format";
import { useShop, type Line } from "./Shop";

export function LineRow({ line: { cookie, pack, qty }, edit }: { line: Line; edit?: boolean }) {
  const { setQty } = useShop();
  return (
    <div className="line">
      <img src={cookie.image_url || "/img/logo.webp"} alt="" />
      <div>
        <b>{cookie.full_name}</b><br />Pack of {pack.size}{!edit && <> &times; {qty}</>}
        {edit && <><br /><span className="qty">
          <button aria-label={`Remove one ${cookie.full_name} pack`} onClick={() => setQty(pack.id, qty - 1)}>&minus;</button><b>{qty}</b>
          <button aria-label={`Add one ${cookie.full_name} pack`} onClick={() => setQty(pack.id, qty + 1)}>+</button></span></>}
      </div>
      <b>{rs(pack.price * qty)}</b>
    </div>
  );
}

export const Sums = ({ subtotal, perKm }: { subtotal: number; perKm: number }) => (
  <>
    <p className="sum tot"><span>Cookies</span><span>{rs(subtotal)}</span></p>
    <p className="sum"><span>Delivery</span><span>{rs(perKm)} per km</span></p>
    <p className="sumnote">Ama works out the delivery charge from your location and tells you on WhatsApp. You pay it in cash when your cookies arrive.</p>
  </>
);
