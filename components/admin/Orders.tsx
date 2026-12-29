"use client";
import { useMemo, useState } from "react";
import { dayLabel, plural, rs } from "@/lib/format";
import type { OrderStatus } from "@/lib/types";
import type { Run } from "./Admin";
import { Icon } from "./Box";
import { packCount, setOrder, today, type All, type Order } from "./data";
import OrderBox, { NAMES } from "./OrderBox";

/** What to show first when another page opens Orders */
export type Look = { text?: string; status?: Status };
type Status = "" | "todo" | "owed" | OrderStatus;
type Tone = "do" | "hot" | "ok" | "off" | "";
/** One label per order: the next thing to do, or where it has got to */
function stateOf(o: Order): [Tone, string] {
  if (o.status === "cancelled") return ["off", "Cancelled"];
  if (o.payment_status === "slip_sent") return ["hot", "Check slip"];
  if (o.status === "delivered") return o.payment_status === "paid" ? ["ok", "Delivered"] : ["do", o.payment_method === "cod" ? "Collect cash" : "Not paid"];
  if (o.delivery_fee === null) return ["do", "Set delivery"];
  if (o.status === "received") return o.payment_method === "bank" && o.payment_status === "unpaid" ? ["", "Waiting for slip"] : ["do", "Confirm"];
  return ["", NAMES[o.status]];
}
export const owes = (o: Order) => o.status === "delivered" && o.payment_status !== "paid";
const todo = (o: Order) => ["do", "hot"].includes(stateOf(o)[0]);
const rank = (o: Order) => (o.status === "cancelled" ? 3 : todo(o) ? 0 : o.status === "delivered" ? 2 : 1);

export default function Orders({ all: { days, orders }, run, day, setDay, look: start }: { all: All; run: Run; day: string; setDay: (d: string) => void; look: Look }) {
  const [text, setText] = useState(start.text ?? ""), [status, setStatus] = useState<Status>(start.status ?? ""), [openId, setOpenId] = useState(""), [tally, setTally] = useState(false);
  const now = today(), counts = useMemo(() => { const m = new Map<string, number>(); for (const o of orders) if (o.status !== "cancelled") m.set(o.day, (m.get(o.day) ?? 0) + 1); return m; }, [orders]);
  const up = days.filter((d) => d.day >= now), past = days.filter((d) => d.day < now).reverse();
  // Starts on the next date that has orders
  const first = (up.find((d) => counts.get(d.day)) ?? up[0])?.day ?? "past";
  const pick = day === "up" || day === "past" || day === "all" || days.some((d) => d.day === day) ? day : first;
  const mine = orders.filter((o) => (pick === "all" ? true : pick === "up" ? o.day >= now : pick === "past" ? o.day < now : o.day === pick));

  const t = text.trim().toLowerCase(), digits = t.replace(/\D/g, "").replace(/^94/, "0"), many = !!t || pick === "all" || pick === "up" || pick === "past";
  const list = (t ? orders.filter((o) => `${o.name} ${o.code}`.toLowerCase().includes(t) || (digits.length > 2 && o.phone.includes(digits))) : mine)
    .filter((o) => !status || (status === "todo" ? todo(o) : status === "owed" ? owes(o) : o.status === status))
    .sort((a, b) => rank(a) - rank(b) || (a.day === b.day ? 0 : (a.day < b.day ? -1 : 1) * (pick === "past" || pick === "all" || t ? -1 : 1)));
  const waiting = list.filter(todo).length, live = list.filter((o) => o.status !== "cancelled").length, shown = status === "cancelled" ? list.length : live;

  const i = days.findIndex((d) => d.day === pick), go = (d: string) => { setDay(d); setText(""); };
  const step = (n: 1 | -1) => (i < 0 ? (n > 0 ? up[0]?.day : past[0]?.day) : days[i + n]?.day);
  const option = (d: { day: string }) => <option key={d.day} value={d.day}>{dayLabel(d.day)}, {plural(counts.get(d.day) ?? 0, "order")}</option>;
  const box = orders.find((o) => o.id === openId);

  return (
    <div className="orders">
      <div className="tools">
        <label className="asearch"><span className="sr">Search by name, phone or order number</span><Icon d="M14 8.5a5.5 5.5 0 1 1-11 0 5.5 5.5 0 0 1 11 0ZM13 13l4.5 4.5" /><input type="search" placeholder="Search orders" value={text} onChange={(e) => setText(e.target.value)} /></label>
        <select className="stpick" aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value as typeof status)}><option value="">Any status</option><option value="todo">To deal with</option><option value="owed">Money to collect</option>{Object.entries(NAMES).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select>
        <div className="when">
          <button className="sq" aria-label="Earlier date" disabled={!step(-1)} onClick={() => go(step(-1)!)}><Icon d="M12.5 4 6.5 10l6 6" /></button>
          <select aria-label="Delivery date" value={pick} onChange={(e) => go(e.target.value)}>
            <option value="all">All dates</option><option value="up">All upcoming</option>{up.length > 0 && <optgroup label="Upcoming">{up.map(option)}</optgroup>}{past.length > 0 && <optgroup label="Past">{past.map(option)}</optgroup>}<option value="past">All past</option>
          </select>
          <button className="sq" aria-label="Later date" disabled={!step(1)} onClick={() => go(step(1)!)}><Icon d="m7.5 4 6 6-6 6" /></button>
        </div>
      </div>
      <Tally orders={mine} title={pick === "all" ? "All dates" : pick === "up" ? "All upcoming dates" : pick === "past" ? "All past dates" : dayLabel(pick, "long")} past={pick === "past" || pick === "all" || pick < now} open={tally} setOpen={setTally} onPick={setOpenId} run={run} />
      <div className="results">
        <p className="count" aria-live="polite"><b>{plural(shown, "order")}</b>{t ? " found in all dates" : waiting ? `, ${waiting} to deal with` : ""}</p>
        <div className="alist">
          {list.map((o) => {
            const [look, label] = stateOf(o);
            return (
              <button key={o.id} className={o.status === "cancelled" ? "orow off" : "orow"} onClick={() => setOpenId(o.id)}>
                <span className="no">{o.code}<em>, {many ? dayLabel(o.day) : plural(o.order_items.reduce((s, x) => s + x.qty, 0), "pack")}</em></span>
                <span className="who"><b>{o.name}</b><small>{many ? dayLabel(o.day) : o.area}</small></span>
                <span className="what">{o.order_items.map((x) => `${x.qty} × ${x.cookie_name.replace(/^Oaties | Oaties$/, "")} (${x.pack_size})`).join(", ")}</span>
                <span className="amt">{rs(o.total)}</span><span className={`st ${look}`}>{label}</span>
              </button>
            );
          })}
          {!list.length && <p className="quiet">{t ? "No order matches that. Try part of the name, phone or order number." : status ? "No orders with that status on this date." : "No orders for this date yet. New ones show up by themselves."}</p>}
        </div>
      </div>
      {box && <OrderBox key={box.id} o={box} run={run} close={() => setOpenId("")} />}
    </div>
  );
}

/** Packs needed of each kind, with the orders they're for. A side panel on wide screens, one folding bar on phones. */
function Tally({ orders, title, past, open, setOpen, onPick, run }: { orders: Order[]; title: string; past: boolean; open: boolean; setOpen: (o: boolean) => void; onPick: (id: string) => void; run: Run }) {
  const live = orders.filter((o) => o.status !== "cancelled"), ready = live.filter((o) => o.status === "confirmed");
  const kinds = new Map<string, { n: number; sizes: Map<number, number>; from: Map<string, string> }>();
  for (const o of live) for (const i of o.order_items) {
    const k = kinds.get(i.cookie_name) ?? { n: 0, sizes: new Map(), from: new Map() };
    k.n += i.qty; k.sizes.set(i.pack_size, (k.sizes.get(i.pack_size) ?? 0) + i.qty); k.from.set(o.id, o.code); kinds.set(i.cookie_name, k);
  }
  return (
    <aside className={open ? "tally open" : "tally"} aria-label="Packs needed">
      <button className="thead" aria-expanded={open} onClick={() => setOpen(!open)}><span><b>{past ? "Packs made" : "Packs needed"}</b>{title}</span><strong>{packCount(live)}</strong></button>
      <div className="tbody">
        {[...kinds].sort((a, b) => b[1].n - a[1].n).map(([name, k]) => (
          <div className="kind" key={name}>
            <p><span><b>{name}</b><small>{[...k.sizes].sort((a, b) => a[0] - b[0]).map(([s, q]) => `${q} × pack of ${s}`).join(", ")}</small></span><strong>{k.n}</strong></p>
            <div className="codes">{[...k.from].map(([id, code]) => <button key={id} onClick={() => onPick(id)}>{code}</button>)}</div>
          </div>
        ))}
        <p className="value"><span>Order value</span><b>{rs(live.reduce((s, o) => s + o.total, 0))}</b></p>
        {ready.length > 1 && !past && <button className="btn dark" onClick={() => run(() => Promise.all(ready.map((o) => setOrder(o.id, { status: "baking" }))), `${ready.length} orders set to baking`)}><span>Start baking all {ready.length} confirmed</span></button>}
      </div>
    </aside>
  );
}
