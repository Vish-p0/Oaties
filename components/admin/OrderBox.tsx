"use client";
import { useEffect, useState } from "react";
import { dayLabel, rs } from "@/lib/format";
import { openLink } from "@/lib/location";
import type { OrderStatus } from "@/lib/types";
import type { Run } from "./Admin";
import Box from "./Box";
import { setDelivery, setOrder, slipUrl, today, type Order } from "./data";

export const NAMES: Record<OrderStatus, string> = { received: "New", confirmed: "Confirmed", baking: "Baking", on_the_way: "On the way", delivered: "Delivered", cancelled: "Cancelled" };
const NEXT: Partial<Record<OrderStatus, [OrderStatus, string]>> = { received: ["confirmed", "Confirm order"], confirmed: ["baking", "Start baking"], baking: ["on_the_way", "Out for delivery"], on_the_way: ["delivered", "Mark as delivered"] };

/** Everything about one order, with the next step as the one main button */
export default function OrderBox({ o, run, close }: { o: Order; run: Run; close: () => void }) {
  const [busy, setBusy] = useState(false), [sure, setSure] = useState(false), [edit, setEdit] = useState(false);
  const act = async (job: () => Promise<unknown>, done: string) => { if (busy) return false; setBusy(true); const ok = await run(job, done); setBusy(false); return ok; };
  const patch = (p: Parameters<typeof setOrder>[1], done: string) => act(() => setOrder(o.id, p), done).then((ok) => { if (ok) setSure(false); });
  const first = o.name.split(" ")[0], off = o.status === "cancelled", paid = o.payment_status === "paid", cod = o.payment_method === "cod", set = o.delivery_fee !== null, slip = o.payment_status === "slip_sent", next = NEXT[o.status];
  const cash = (cod && !paid ? o.subtotal : 0) + (o.delivery_fee ?? 0), form = !off && (!set || edit);
  const text = `Hi ${first}, this is Ama from Oaties about order ${o.code} for ${dayLabel(o.day)}. ` + (set
    ? `Your delivery charge is ${rs(o.delivery_fee!)}${o.delivery_km !== null ? ` for ${o.delivery_km} km` : ""}. ` + (cod ? `Please have ${rs(o.total)} ready in cash for the cookies and delivery.` : `The cookies are ${rs(o.subtotal)} by bank transfer, and delivery is paid in cash when they arrive.`) + " Is that okay? "
    : "") + `You can follow your order here: ${location.origin}/order/${o.token}`;

  const foot = sure ? <><button className="mini" onClick={() => setSure(false)}>Keep order</button><button className="btn red" onClick={() => patch({ status: "cancelled" }, "Order cancelled")}><span>Yes, cancel it</span></button></>
    : off ? undefined
    : slip ? <><button className="mini" onClick={() => patch({ payment_status: "unpaid" }, `Ask ${first} for a new slip`)}>Ask for a new slip</button><button className="btn dark" onClick={() => patch({ payment_status: "paid", ...(o.status === "received" && set && { status: "confirmed" }) }, o.status !== "received" ? "Marked as paid" : set ? "Paid and confirmed" : "Paid. Set the delivery charge next")}><span>Money is in</span></button></>
    : form ? <button className="btn dark" form="deliv"><span>{busy ? "Saving" : "Save delivery charge"}</span></button>
    : next ? <button className="btn dark" onClick={() => patch({ status: next[0] }, `${first}'s order: ${NAMES[next[0]].toLowerCase()}`)}><span>{o.status === "received" && !cod && !paid ? "Confirm without slip" : next[1]}</span></button>
    : !paid ? <button className="btn dark" onClick={() => patch({ payment_status: "paid" }, cod ? "Cash marked as received" : "Marked as paid")}><span>{cod ? "Cash received" : "Mark as paid"}</span></button> : undefined;

  return (
    <Box title={o.name} sub={`${o.code}, ${dayLabel(o.day)}`} foot={foot} onClose={close}>
      {sure && <section className="ask"><h3>Cancel this order?</h3><p>{o.day >= today() && `Its packs go back on sale for ${dayLabel(o.day)}. `}Let {first} know.</p></section>}
      {o.slip_path && !off && <Slip key={o.slip_path} o={o} check={slip} />}
      <section>
        <ul className="lines">{o.order_items.map((i) => <li key={i.id}><span><b>{i.qty} &times; {i.cookie_name}</b>, pack of {i.pack_size}</span><span>{rs(i.qty * i.unit_price)}</span></li>)}
          <li className="dim"><span>Delivery{o.delivery_km !== null && `, ${o.delivery_km} km`}</span><span>{set ? rs(o.delivery_fee!) : "Not set"}</span></li>
          <li className="all"><span>Total</span><span>{rs(o.total)}</span></li></ul>
        {o.note && <p className="note">&ldquo;{o.note}&rdquo;</p>}
        {set && !off && o.status !== "delivered" && <p className="collect">Collect <b>{rs(cash)}</b> in cash{cod && !paid ? ", for cookies and delivery" : ", for delivery only"}</p>}
      </section>
      <section>
        <div className="shead"><h3>Deliver to</h3><a href={`tel:${o.phone}`}>{o.phone}</a></div>
        <p>{o.address}, {o.area}</p>
        <div className="acts two">
          <a className="mini" href={o.location_url ? openLink(o.location_url) : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${o.address}, ${o.area}, Sri Lanka`)}`} target="_blank" rel="noreferrer">Open location</a>
          <a className="mini" href={`https://wa.me/94${o.phone.slice(1)}?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer">WhatsApp</a>
        </div>
        {form ? <Delivery o={o} save={async (k, f) => { if (await act(() => setDelivery(o.id, k, f), `Delivery set to ${rs(f)}`)) setEdit(false); }} /> : !off && <button className="link" onClick={() => setEdit(true)}>Change delivery charge</button>}
      </section>
      <section className="acts two">
        <label>Status<select value={sure ? "cancelled" : o.status} onChange={(e) => { const s = e.target.value as OrderStatus; if (s === "cancelled") setSure(true); else patch({ status: s }, "Status changed"); }}>{Object.entries(NAMES).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
        <label>{cod ? "Cash on delivery" : "Bank transfer"}<select value={paid ? "paid" : "no"} onChange={(e) => patch({ payment_status: e.target.value === "paid" ? "paid" : o.slip_path ? "slip_sent" : "unpaid" }, "Payment changed")}><option value="no">{slip ? "Slip to check" : "Not paid"}</option><option value="paid">Paid</option></select></label>
      </section>
    </Box>
  );
}

/** Ama opens the location, reads the distance off Google Maps and types it in. The charge fills itself in and can be changed. */
function Delivery({ o, save }: { o: Order; save: (km: number | null, fee: number) => void }) {
  const [km, setKm] = useState(o.delivery_km === null ? "" : String(o.delivery_km)), [fee, setFee] = useState(o.delivery_fee === null ? "" : String(o.delivery_fee)), [msg, setMsg] = useState("");
  const num = (s: string) => (/^\d+(\.\d+)?$/.test(s.trim()) ? Number(s) : null);
  return (
    <form id="deliv" noValidate onSubmit={(e) => {
      e.preventDefault();
      const k = num(km), f = num(fee);
      if (km.trim() && k === null) return setMsg("Enter the distance as a number, like 12.5.");
      if (f === null || f > 100000) return setMsg("Enter the distance, or type the charge yourself.");
      setMsg(""); save(k, Math.round(f));
    }}>
      <div className="acts two"><label>Distance, km<input inputMode="decimal" value={km} onChange={(e) => { const t = e.target.value.replace(",", "."), k = num(t); setKm(t); setFee(k === null ? "" : String(Math.round(k * o.per_km))); setMsg(""); }} placeholder="0" /></label>
        <label>Charge, Rs.<input inputMode="numeric" value={fee} onChange={(e) => { setFee(e.target.value); setMsg(""); }} placeholder={`${o.per_km} per km`} /></label></div>
      <p className="err" role="alert">{msg}</p>
    </form>
  );
}

function Slip({ o, check }: { o: Order; check: boolean }) {
  const [url, setUrl] = useState(""), [bad, setBad] = useState(false), [show, setShow] = useState(check), odd = /\.(pdf|hei[cf])$/i.test(o.slip_path!), open = show || check;
  useEffect(() => { if (open && !url) slipUrl(o.slip_path!).then(setUrl, () => setBad(true)); }, [open, url, o.slip_path]);
  if (!open) return <section><button className="mini" onClick={() => setShow(true)}>View transfer slip</button></section>;
  return (
    <section className="slipview"><h3>Transfer slip</h3>
      {check && <p>Look for <b>{rs(o.subtotal)}</b> with reference <b>{o.code}</b> in your bank account.</p>}
      {bad ? <p className="err">The slip didn&apos;t open. Close this and try again.</p> : !url ? <p>Opening the slip</p> : odd ? <a className="mini" href={url} target="_blank" rel="noreferrer">Open the slip file</a> : <a href={url} target="_blank" rel="noreferrer"><img src={url} alt={`Transfer slip from ${o.name}`} /></a>}
    </section>
  );
}
