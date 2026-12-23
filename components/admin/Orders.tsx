"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { dayLabel, plural, rs } from "@/lib/format";
import type { OrderStatus } from "@/lib/types";
import type { Run } from "./Admin";
import { openLink } from "@/lib/location";
import { setDelivery, setOrder, slipUrl, today, type All, type Order } from "./data";

const NAMES: Record<OrderStatus, string> = { received: "New", confirmed: "Confirmed", baking: "Baking", on_the_way: "On the way", delivered: "Delivered", cancelled: "Cancelled" };
const NEXT: Partial<Record<OrderStatus, [OrderStatus, string]>> = { received: ["confirmed", "Confirm order"], confirmed: ["baking", "Start baking"], baking: ["on_the_way", "Out for delivery"], on_the_way: ["delivered", "Delivered"] };
const payText = (o: Order) => (o.payment_method === "cod" ? (o.payment_status === "paid" ? "Cash received" : "Cash on delivery") : { paid: "Paid", slip_sent: "Slip to check", unpaid: "No slip yet" }[o.payment_status]);
const needs = (o: Order) => o.status === "received" || (o.payment_status === "slip_sent" && o.status !== "cancelled") || (o.delivery_fee === null && (o.status === "confirmed" || o.status === "baking"));

export default function Orders({ all: { days, orders }, run }: { all: All; run: Run }) {
  const live = (d: string) => orders.filter((o) => o.day === d && o.status !== "cancelled");
  const list = days.filter((d) => d.day >= today() || orders.some((o) => o.day === d.day));
  const [pick, setPick] = useState<string | null>(null), [slip, setSlip] = useState<Order | null>(null);
  const day = list.find((d) => d.day === pick) ?? list.find((d) => d.day >= today() && live(d.day).length) ?? list.find((d) => d.day >= today()) ?? list.at(-1);
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => { strip.current?.querySelector("[aria-pressed=true]")?.scrollIntoView({ block: "nearest", inline: "center" }); }, [day?.day]);

  const mine = useMemo(() => orders.filter((o) => o.day === day?.day), [orders, day?.day]);
  const bake = useMemo(() => {
    const m = new Map<string, { packs: Map<number, number>; cookies: number }>();
    for (const o of mine) if (o.status !== "cancelled" && o.status !== "delivered" && o.status !== "on_the_way") for (const i of o.order_items) {
      const e = m.get(i.cookie_name) ?? { packs: new Map(), cookies: 0 };
      e.packs.set(i.pack_size, (e.packs.get(i.pack_size) ?? 0) + i.qty); e.cookies += i.qty * i.pack_size; m.set(i.cookie_name, e);
    }
    return [...m].sort((a, b) => b[1].cookies - a[1].cookies);
  }, [mine]);
  if (!day) return <p className="quiet">No delivery days yet. Open one under Dates.</p>;

  const total = bake.reduce((s, [, b]) => s + b.cookies, 0), todo = mine.filter(needs), going = mine.filter((o) => !needs(o) && o.status !== "delivered" && o.status !== "cancelled"), past = mine.filter((o) => !needs(o) && (o.status === "delivered" || o.status === "cancelled"));
  const ready = mine.filter((o) => o.status === "confirmed"), money = mine.filter((o) => o.status !== "cancelled").reduce((s, o) => s + o.total, 0);
  const group = (title: string, os: Order[]) => os.length > 0 && <section><h2>{title}</h2><div className="cards">{os.map((o) => <OrderCard key={o.id} o={o} run={run} onSlip={() => setSlip(o)} />)}</div></section>;

  return (
    <>
      <div className="daystrip" ref={strip} role="group" aria-label="Delivery day">
        {list.map((d) => { const n = mine && orders.filter((o) => o.day === d.day && needs(o)).length; return (
          <button key={d.day} aria-pressed={d.day === day.day} onClick={() => setPick(d.day)}><b>{dayLabel(d.day)}</b><span>{plural(live(d.day).length, "order")}</span>{n > 0 && <i aria-label={`${n} need you`}>{n}</i>}</button>); })}
      </div>
      <div className="bake">
        <div className="top"><h2>{total ? `Bake ${plural(total, "cookie")}` : mine.length ? "Nothing left to bake" : "No orders yet"}</h2><p>{day.booked} of {day.capacity} packs, {rs(money)}</p></div>
        <div className="bar"><div style={{ width: `${day.capacity ? Math.min(100, (day.booked / day.capacity) * 100) : 0}%` }} /></div>
        {bake.map(([n, b]) => <p className="sum" key={n}><span>{n}<small>{[...b.packs].sort((a, c) => a[0] - c[0]).map(([s, q]) => `${q} × pack of ${s}`).join(", ")}</small></span><b>{b.cookies}</b></p>)}
        {ready.length > 1 && <button className="btn gold" onClick={() => run(() => Promise.all(ready.map((o) => setOrder(o.id, { status: "baking" }))), `${ready.length} orders set to baking`)}><span>Start baking all {ready.length} confirmed</span></button>}
      </div>
      {group("Needs you", todo)}
      {group("In progress", going)}
      {group("Finished", past)}
      {!mine.length && <p className="quiet">Orders for {dayLabel(day.day, "long")} will show up here by themselves.</p>}
      {slip && <Slip o={slip} close={() => setSlip(null)} run={run} />}
    </>
  );
}

function OrderCard({ o, run, onSlip }: { o: Order; run: Run; onSlip: () => void }) {
  const [busy, setBusy] = useState(false), [sure, setSure] = useState(false), next = NEXT[o.status];
  const act = async (patch: Parameters<typeof setOrder>[1], done: string) => { if (busy) return; setBusy(true); await run(() => setOrder(o.id, patch), done); setBusy(false); setSure(false); };
  const intl = "94" + o.phone.slice(1), first = o.name.split(" ")[0], link = typeof location === "undefined" ? "" : `${location.origin}/order/${o.token}`;
  const set = o.delivery_fee !== null, cash = (o.payment_method === "cod" && o.payment_status !== "paid" ? o.subtotal : 0) + (o.delivery_fee ?? 0);
  const text = `Hi ${first}, this is Ama from Oaties about order ${o.code} for ${dayLabel(o.day)}. ` + (set
    ? `Your delivery charge is ${rs(o.delivery_fee!)}${o.delivery_km !== null ? ` for ${o.delivery_km} km` : ""}. ` + (o.payment_method === "cod" ? `Please have ${rs(o.total)} ready in cash for the cookies and delivery.` : `The cookies are ${rs(o.subtotal)} by bank transfer, and delivery is paid in cash when they arrive.`) + ` Is that okay? `
    : "") + `You can follow your order here: ${link}`;
  const waiting = o.payment_method === "bank" && o.payment_status === "unpaid";
  return (
    <article className={`ocard ${o.status}`} aria-busy={busy}>
      <div className="top"><h3>{o.name}</h3><b>{rs(o.total)}</b></div>
      <p className="chips"><span>{NAMES[o.status]}</span><span className={o.payment_status === "slip_sent" ? "hot" : ""}>{payText(o)}</span><small>{o.code}</small></p>
      <ul>{o.order_items.map((i) => <li key={i.id}>{i.qty} &times; {i.cookie_name}, pack of {i.pack_size}</li>)}</ul>
      {o.note && <p className="note">&ldquo;{o.note}&rdquo;</p>}
      <p><a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${o.address}, ${o.area}, Sri Lanka`)}`} target="_blank" rel="noreferrer">{o.address}, {o.area}</a></p>
      {o.status !== "cancelled" && <Delivery key={`${o.delivery_km}/${o.delivery_fee}`} o={o} run={run} />}
      {set && o.status !== "cancelled" && o.status !== "delivered" && <p className="collect">Collect <b>{rs(cash)}</b> in cash{o.payment_method === "cod" && o.payment_status !== "paid" ? ", cookies and delivery" : ", delivery only"}</p>}
      <div className="acts two"><a className="mini" href={`tel:${o.phone}`}>Call {o.phone}</a><a className={set && o.status === "received" ? "mini gold" : "mini"} href={`https://wa.me/${intl}?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer">WhatsApp</a></div>
      {o.status !== "cancelled" && <div className="acts">
        {o.slip_path && <button className={o.payment_status === "slip_sent" ? "btn gold" : "mini"} onClick={onSlip}><span>{o.payment_status === "slip_sent" ? "Check slip" : "View slip"}</span></button>}
        {next && o.payment_status !== "slip_sent" && (set || o.status !== "received") && <button className={waiting && o.status === "received" ? "mini" : "btn dark"} onClick={() => act({ status: next[0] }, `${first}'s order: ${NAMES[next[0]].toLowerCase()}`)}><span>{waiting && o.status === "received" ? "Confirm without slip" : next[1]}</span></button>}
        {o.payment_method === "cod" && o.payment_status !== "paid" && (o.status === "on_the_way" || o.status === "delivered") && <button className="btn gold" onClick={() => act({ payment_status: "paid" }, "Cash marked as received")}><span>Cash received</span></button>}
      </div>}
      <details><summary>Change or cancel</summary>
        <label>Order status<select value={o.status} onChange={(e) => { const s = e.target.value as OrderStatus; if (s === "cancelled") setSure(true); else act({ status: s }, "Status changed"); }}>{Object.entries(NAMES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        <label>Payment<select value={o.payment_status === "paid" ? "paid" : "no"} onChange={(e) => act({ payment_status: e.target.value === "paid" ? "paid" : o.slip_path ? "slip_sent" : "unpaid" }, "Payment changed")}><option value="no">Not paid</option><option value="paid">Paid</option></select></label>
        {o.status !== "cancelled" && (sure ? <div className="acts two"><button className="btn red" onClick={() => act({ status: "cancelled" }, "Order cancelled")}><span>Yes, cancel it</span></button><button className="mini" onClick={() => setSure(false)}>Keep order</button></div> : <button className="mini" onClick={() => setSure(true)}>Cancel this order</button>)}
      </details>
    </article>
  );
}

/** Ama opens the location, reads the distance off Google Maps and types it in. The charge fills itself in and can be changed. */
function Delivery({ o, run }: { o: Order; run: Run }) {
  const [edit, setEdit] = useState(o.delivery_fee === null), [km, setKm] = useState(o.delivery_km === null ? "" : String(o.delivery_km)), [fee, setFee] = useState(o.delivery_fee === null ? "" : String(o.delivery_fee)), [msg, setMsg] = useState(""), [busy, setBusy] = useState(false);
  const num = (s: string) => (/^\d+(\.\d+)?$/.test(s.trim()) ? Number(s) : null);
  const map = o.location_url && <a className="mini" href={openLink(o.location_url)} target="_blank" rel="noreferrer">Open location</a>;
  if (!edit) return <div className="deliv done1"><p>Delivery <b>{rs(o.delivery_fee!)}</b>{o.delivery_km !== null && <small>{o.delivery_km} km</small>}</p><div className="acts two">{map}<button className="mini" onClick={() => setEdit(true)}>Change charge</button></div></div>;
  return (
    <form className="deliv" onSubmit={async (e) => {
      e.preventDefault();
      const k = num(km), f = num(fee);
      if (busy) return;
      if (km.trim() && k === null) return setMsg("Enter the distance as a number, like 12.5.");
      if (f === null || f > 100000) return setMsg("Enter the distance, or type the charge yourself.");
      setMsg(""); setBusy(true);
      if (await run(() => setDelivery(o.id, k, Math.round(f)), `Delivery set to ${rs(Math.round(f))}`)) setEdit(false);
      setBusy(false);
    }}>
      {map || <p>No location on this order.</p>}
      <div className="pair"><label>Distance, km<input inputMode="decimal" value={km} onChange={(e) => { const t = e.target.value.replace(",", "."), k = num(t); setKm(t); setFee(k === null ? "" : String(Math.round(k * o.per_km))); setMsg(""); }} placeholder="0" /></label>
        <label>Charge, Rs.<input inputMode="numeric" value={fee} onChange={(e) => { setFee(e.target.value); setMsg(""); }} placeholder={`${o.per_km} per km`} /></label></div>
      {msg && <p className="err" role="alert">{msg}</p>}
      <button className="btn dark"><span>{busy ? "Saving" : "Save delivery charge"}</span></button>
    </form>
  );
}

function Slip({ o, close, run }: { o: Order; close: () => void; run: Run }) {
  const [url, setUrl] = useState(""), [bad, setBad] = useState(false), [busy, setBusy] = useState(false), box = useRef<HTMLDialogElement>(null), odd = /\.(pdf|hei[cf])$/i.test(o.slip_path ?? "");
  useEffect(() => { box.current?.showModal(); slipUrl(o.slip_path!).then(setUrl, () => setBad(true)); }, [o.slip_path]);
  const mark = async (p: Parameters<typeof setOrder>[1], t: string) => { if (busy) return; setBusy(true); if (await run(() => setOrder(o.id, p), t)) close(); setBusy(false); };
  return (
    <dialog ref={box} onClose={close} className="slipbox">
      <div className="top"><h2>{o.name}</h2><button className="round" aria-label="Close" onClick={() => box.current?.close()}>&times;</button></div>
      <p>Look for <b>{rs(o.subtotal)}</b>, the price of the cookies, with reference <b>{o.code}</b> in your bank account.</p>
      {bad ? <p className="err">The slip didn&apos;t open. Close this and try again.</p> : !url ? <p>Opening the slip</p> : odd ? <a className="btn gold" href={url} target="_blank" rel="noreferrer"><span>Open the slip file</span></a> : <a href={url} target="_blank" rel="noreferrer"><img src={url} alt={`Transfer slip from ${o.name}`} /></a>}
      {o.payment_status !== "paid" && <div className="acts"><button className="btn dark" onClick={() => mark({ payment_status: "paid", ...(o.status === "received" && o.delivery_fee !== null && { status: "confirmed" }) }, o.status !== "received" ? "Marked as paid" : o.delivery_fee !== null ? "Paid and confirmed" : "Paid. Set the delivery charge next")}><span>The money is in, mark as paid</span></button><button className="mini" onClick={() => mark({ payment_status: "unpaid" }, `Ask ${o.name.split(" ")[0]} for a new slip`)}>Not right, ask for a new slip</button></div>}
    </dialog>
  );
}
