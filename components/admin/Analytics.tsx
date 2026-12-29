"use client";
import { useEffect, useMemo, useState } from "react";
import { dayLabel, DOW, plural, rs } from "@/lib/format";
import { today, visitStats, type All, type Order, type Visits } from "./data";
import { NAMES } from "./OrderBox";
import { owes, type Look } from "./Orders";
import "./analytics.css";

const PERIODS = [["4 weeks", 28], ["3 months", 91], ["12 months", 365], ["All time", 0]] as const;
type Metric = "sales" | "orders" | "packs" | "average";
const METRICS: Record<Metric, string> = { sales: "Sales", orders: "Orders", packs: "Packs sold", average: "Average order" };

const at = (d: string) => new Date(d + "T00:00:00Z"), shift = (d: string, n: number) => new Date(+at(d) + n * 864e5).toISOString().slice(0, 10), weekday = (d: string) => at(d).getUTCDay();
const monday = (d: string) => shift(d, -((weekday(d) + 6) % 7)), show = (d: string, o: Intl.DateTimeFormatOptions) => at(d).toLocaleDateString("en-GB", { timeZone: "UTC", ...o }), short = (d: string) => show(d, { day: "numeric", month: "short" });
const placedOn = (o: Order) => new Date(+new Date(o.created_at) + 5.5 * 36e5).toISOString().slice(0, 10); // Sri Lanka date
const sum = <T,>(a: T[], f: (x: T) => number) => a.reduce((s, x) => s + f(x), 0), share = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0), count = (n: number) => n.toLocaleString("en-US");
const packs = (os: Order[]) => sum(os, (o) => sum(o.order_items, (i) => i.qty)), sales = (os: Order[]) => sum(os, (o) => o.subtotal);
const measure = (m: Metric, os: Order[]) => (m === "sales" ? sales(os) : m === "orders" ? os.length : m === "packs" ? packs(os) : os.length ? Math.round(sales(os) / os.length) : 0);
const money = (m: Metric) => m === "sales" || m === "average", say = (m: Metric, n: number) => (money(m) ? rs(n) : count(n));

/** Orders count on their delivery day, once it has come. Cancelled ones are kept apart. */
export default function Analytics({ all: { orders, days, cookies }, onSee }: { all: All; onSee: (day: string, look?: Look) => void }) {
  const [period, setPeriod] = useState<number>(91), [metric, setMetric] = useState<Metric>("sales"), [by, setBy] = useState<"packs" | "sales">("packs"), [table, setTable] = useState(false);
  const now = today(), came = useMemo(() => orders.filter((o) => o.day <= now), [orders, now]);
  const first = useMemo(() => came.reduce((d, o) => (o.status !== "cancelled" && o.day < d ? o.day : d), now), [came, now]);
  const from = period ? shift(now, 1 - period) : first, start = from > first ? from : first, range = first < now ? start : from;
  const inside = came.filter((o) => o.day >= from), os = inside.filter((o) => o.status !== "cancelled"), off = inside.filter((o) => o.status === "cancelled");
  const before = period ? shift(from, -period) : "", prev = period && first <= shift(before, 6) ? came.filter((o) => o.status !== "cancelled" && o.day >= before && o.day < from) : [];
  const lastTime = `the ${PERIODS.find((p) => p[1] === period)![0]} before`, owed = came.filter(owes);

  const top = (
    <div className="antop">
      <div className="seg" role="group" aria-label="Period">{PERIODS.map(([name, n]) => <button key={n} aria-pressed={n === period} onClick={() => setPeriod(n)}>{name}</button>)}</div>
      <span className="when2">{show(range, { day: "numeric", month: "short", ...(range.slice(0, 4) !== now.slice(0, 4) && { year: "numeric" }) })} to {show(now, { day: "numeric", month: "short", year: "numeric" })}</span>
      {inside.length > 0 && <button className="mini" onClick={() => download(inside, `oaties-orders-${start}-to-${now}.csv`)}>Download orders</button>}
    </div>
  );
  if (!os.length) return (
    <div className="an">{top}
      <div className="none"><h2>{came.length ? "No orders in this period" : "No delivered orders yet"}</h2><p>{came.length ? "Choose a longer period to see more." : "Your sales, best sellers and customers show up here after your first delivery day."}</p></div>
      <div className="anpairs"><Visitors period={period} from={from} now={now} /></div>
    </div>
  );

  // One bar per delivery day, week or month, whichever suits the period
  const unit = period === 28 ? "day" : period === 91 ? "week" : "month", groups = new Map<string, { label: string; x: string; os: Order[] }>();
  const keyOf = (d: string) => (unit === "day" ? d : unit === "week" ? monday(d) : d.slice(0, 7));
  const dates = [...new Set([...days.filter((d) => d.day >= start && d.day <= now).map((d) => d.day), ...os.map((o) => o.day)])].sort();
  for (const d of dates) if (!groups.has(keyOf(d))) groups.set(keyOf(d), { label: unit === "day" ? dayLabel(d) : unit === "week" ? `Week of ${short(d)}` : show(d, { month: "long", year: "numeric" }), x: unit === "month" ? show(d, { month: "short" }) : short(d), os: [] });
  for (const o of os) groups.get(keyOf(o.day))!.os.push(o);
  const bars = [...groups].map(([key, g]) => ({ key, label: g.label, x: g.x, value: measure(metric, g.os), rows: [["Sales", rs(sales(g.os))], ["Orders", count(g.os.length)], ["Packs", count(packs(g.os))]] as [string, string][] }));

  const kinds = new Map<string, { packs: number; sales: number; sizes: Map<number, number> }>();
  for (const o of os) for (const i of o.order_items) { const k = kinds.get(i.cookie_name) ?? { packs: 0, sales: 0, sizes: new Map() }; k.packs += i.qty; k.sales += i.qty * i.unit_price; k.sizes.set(i.pack_size, (k.sizes.get(i.pack_size) ?? 0) + i.qty); kinds.set(i.cookie_name, k); }
  const sold = [...kinds].sort((a, b) => b[1][by] - a[1][by]), best = sold[0];

  // Days that were closed and never sold anything don't count against her
  const run = days.filter((d) => d.day >= start && d.day <= now && d.capacity > 0 && (d.is_open || d.booked > 0)), full = run.filter((d) => d.booked >= d.capacity).length;
  const fill = [6, 0, 1, 2, 3, 4, 5].flatMap((w) => { const ds = run.filter((d) => weekday(d.day) === w); return ds.length ? [[DOW[w] + "s", share(sum(ds, (d) => Math.min(d.booked, d.capacity)), sum(ds, (d) => d.capacity))] as const] : []; });

  // Phone numbers tell customers apart
  const since = new Map<string, string>(); for (const o of orders) if (o.status !== "cancelled" && o.day < (since.get(o.phone) ?? "9")) since.set(o.phone, o.day);
  const people = new Map<string, { name: string; n: number; spent: number }>(); for (const o of os) { const p = people.get(o.phone) ?? { name: o.name, n: 0, spent: 0 }; p.n++; p.spent += o.subtotal; people.set(o.phone, p); }
  const back = [...people].filter(([phone, p]) => p.n > 1 || since.get(phone)! < from).length, regulars = [...people].sort((a, b) => b[1].spent - a[1].spent || b[1].n - a[1].n).slice(0, 5);

  const week = [1, 2, 3, 4, 5, 6, 0].map((w) => { const n = os.filter((o) => weekday(placedOn(o)) === w).length; return { key: DOW[w], label: DOW[w], x: DOW[w].slice(0, 3), value: n, rows: [["Orders", count(n)], ["Share", `${share(n, os.length)}%`]] as [string, string][] }; });
  const busy = week.reduce((a, b) => (b.value > a.value ? b : a));
  const areas = [...new Set(os.map((o) => o.area))].map((a) => { const list = os.filter((o) => o.area === a), km = list.filter((o) => o.delivery_km !== null), fee = list.filter((o) => o.delivery_fee !== null); return { a, list, km: km.length ? Math.round(sum(km, (o) => o.delivery_km!) / km.length) : null, fee: fee.length ? Math.round(sum(fee, (o) => o.delivery_fee!) / fee.length) : null }; }).sort((a, b) => b.list.length - a.list.length);
  const bank = os.filter((o) => o.payment_method === "bank").length;

  return (
    <div className="an">{top}
      {owed.length > 0 && <div className="owed"><p><b>{rs(sum(owed, (o) => o.total))}</b> still to collect from {plural(owed.length, "delivered order")}</p><button className="mini" onClick={() => onSee("all", { status: "owed" })}>See orders</button></div>}
      <div className="figs" role="group" aria-label="Choose what the chart shows">
        {(Object.keys(METRICS) as Metric[]).map((m) => {
          const a = measure(m, os), b = measure(m, prev), change = b ? Math.round(((a - b) / b) * 100) : 0;
          return <button key={m} className="fig" aria-pressed={m === metric} onClick={() => setMetric(m)}><span>{METRICS[m]}</span><strong>{say(m, a)}</strong>{b > 0 && <small>{change ? <><b>{Math.abs(change)}% {change > 0 ? "up" : "down"}</b> on {lastTime}</> : `Same as ${lastTime}`}</small>}</button>;
        })}
      </div>
      <section>
        <h2 className="sr">{METRICS[metric]} by {unit}</h2>
        <Columns bars={bars} name={`${METRICS[metric]} by ${unit}`} format={(n) => say(metric, n)} />
        <button className="link" aria-expanded={table} onClick={() => setTable(!table)}>{table ? "Hide the table" : "Show as a table"}</button>
        {table && <table><thead><tr><th>{unit[0].toUpperCase() + unit.slice(1)}</th><th>Orders</th><th>Packs</th><th>Sales</th></tr></thead><tbody>{[...bars].reverse().map((b) => <tr key={b.key}><td>{b.label.replace("Week of ", "")}</td><td>{b.rows[1][1]}</td><td>{b.rows[2][1]}</td><td>{b.rows[0][1]}</td></tr>)}</tbody></table>}
      </section>
      <div className="anpairs">
        <section>
          <Head title="What sells" sub={`${best[0]} leads with ${share(best[1][by], sum(sold, (k) => k[1][by]))}% of ${by}`}><div className="seg sm" role="group" aria-label="Measure">{(["packs", "sales"] as const).map((k) => <button key={k} aria-pressed={k === by} onClick={() => setBy(k)}>{k === "packs" ? "Packs" : "Sales"}</button>)}</div></Head>
          <ul className="hbars">{sold.map(([name, k]) => (
            <li key={name}><img src={cookies.find((c) => c.full_name === name)?.image_url || "/img/logo.webp"} alt="" /><b>{name}</b><Bar of={k[by] / best[1][by]}>{by === "packs" ? count(k.packs) : rs(k.sales)}</Bar>
              {k.sizes.size > 1 && <small>{[...k.sizes].sort((a, b) => a[0] - b[0]).map(([s, q]) => `${q} × pack of ${s}`).join(", ")}</small>}</li>))}</ul>
        </section>
        <section>
          <Head title="How full your dates get" sub="Packs ordered, out of the most you can make" />
          {fill.map(([name, n]) => <div className="meter" key={name}><p><b>{name}</b><strong>{n}%</strong></p><div><i style={{ width: `${n}%` }} /></div></div>)}
          <p className="aside">{full ? <><b>{full} of {plural(run.length, "date")}</b> sold out completely.</> : `None of the ${plural(run.length, "date")} sold out.`} {off.length ? <><b>{plural(off.length, "order")}</b> cancelled, worth {rs(sales(off))}.</> : "No orders were cancelled."}</p>
        </section>
        <Visitors period={period} from={from} now={now} />
        <section>
          <Head title="Your customers" sub={`${plural(people.size, "person", "people")} ordered in this period`} />
          <Split a={[`${back} came back`, "Ordered before"]} b={[`${people.size - back} new`, "Their first order"]} of={back / people.size} />
          <ol className="best" aria-label="Best customers">{regulars.map(([phone, p]) => <li key={phone}><button onClick={() => onSee("all", { text: phone })}><b>{p.name}</b><span>{plural(p.n, "order")}</span><b>{rs(p.spent)}</b></button></li>)}</ol>
        </section>
        <section>
          <Head title="When people order" sub={`${busy.label} is the busiest day, with ${share(busy.value, os.length)}% of orders`} />
          <Columns bars={week} name="Orders placed on each day of the week" format={count} small />
        </section>
        <section>
          <Head title="Where orders go" sub={`${rs(sum(os, (o) => o.delivery_fee ?? 0))} in delivery charges, not counted in sales`} />
          <table><thead><tr><th>Area</th><th>Orders</th><th>Sales</th><th>Usual trip</th></tr></thead><tbody>{areas.map((r) => <tr key={r.a}><td>{r.a}</td><td>{r.list.length}</td><td>{rs(sales(r.list))}</td><td>{[r.km !== null && `${r.km} km`, r.fee !== null && rs(r.fee)].filter(Boolean).join(", ") || "Not set"}</td></tr>)}</tbody></table>
        </section>
        <section>
          <Head title="How people pay" sub={bank * 2 === os.length ? "Half bank transfer, half cash" : bank * 2 > os.length ? "Most pay by bank transfer" : "Most pay cash on delivery"} />
          <Split a={[`Bank transfer, ${share(bank, os.length)}%`, plural(bank, "order")]} b={[`Cash on delivery, ${100 - share(bank, os.length)}%`, plural(os.length - bank, "order")]} of={bank / os.length} />
        </section>
      </div>
    </div>
  );
}

/** Different people who opened the shop, and how many of them went on to order */
function Visitors({ period, from, now }: { period: number; from: string; now: string }) {
  type Got = { v: Visits | null; prev: number; period: number; start: string; unit: "day" | "week" | "month" };
  const [got, setGot] = useState<Got | null>(null), first = period ? from : "2020-01-01";
  useEffect(() => {
    let on = true;
    const unit = period === 28 ? "day" : period === 91 ? "week" : "month", was = shift(first, -period), base = { period, start: first, unit } as const;
    Promise.all([visitStats(first, now, unit), period ? visitStats(was, shift(first, -1), unit) : null]).then(
      ([v, p]) => { if (on) setGot({ ...base, v, prev: p && v.since && v.since <= was ? p.visitors : 0 }); },
      (e) => { console.error(e); if (on) setGot({ ...base, v: null, prev: 0 }); });
    return () => { on = false; };
  }, [first, now, period]);
  if (!got?.v?.since) return <section className="wide2"><Head title="Shop visitors" sub={!got ? "Counting" : got.v ? "Nobody counted yet. New visitors show up here from now on. Your own visits don't count." : "The count didn't load. If you haven't yet, run 0004_visitors.sql in Supabase, then open this page again."} /></section>;

  // While another period loads, the last one stays up
  const { v, unit, start } = got, bars: Column[] = [];
  for (let d = v.since! > start ? v.since! : start, seen = ""; d <= now; d = shift(d, 1)) {
    const k = unit === "day" ? d : unit === "week" ? monday(d) : d.slice(0, 7) + "-01";
    if (k === seen) continue;
    seen = k;
    bars.push({ key: k, label: unit === "day" ? dayLabel(d) : unit === "week" ? `Week of ${short(k)}` : show(k, { month: "long", year: "numeric" }), x: unit === "month" ? show(k, { month: "short" }) : short(k), value: v.series[k] ?? 0, rows: [["Visitors", count(v.series[k] ?? 0)]] });
  }
  const change = got.prev ? Math.round(((v.visitors - got.prev) / got.prev) * 100) : 0;
  const steps: [string, number][] = [["Visited", v.visitors], ["Added to cart", v.cart], ["Ordered", v.ordered]];
  return (
    <section className="wide2 visits">
      <div>
        <Head title="Shop visitors" sub={v.since! > start ? `Counted since ${short(v.since!)}. Your own visits don't count.` : "Different people who opened the shop. Your own visits don't count."} />
        <p className="bigfig"><strong>{count(v.visitors)}</strong>{got.prev > 0 && <small>{change ? <b>{Math.abs(change)}% {change > 0 ? "up" : "down"}</b> : "Same"} on the {PERIODS.find((p) => p[1] === got.period)![0]} before</small>}</p>
        <ul className="hbars plain">{steps.map(([name, n]) => <li key={name}><b>{name}</b><Bar of={v.visitors ? n / v.visitors : 0}>{count(n)}</Bar></li>)}</ul>
        <p className="aside">{v.visitors ? <><b>{share(v.ordered, v.visitors)}%</b> of visitors ordered.</> : "No visitors in this period."}</p>
      </div>
      <Columns bars={bars} name={`Visitors by ${unit}`} format={count} small />
    </section>
  );
}

const Head = ({ title, sub, children }: { title: string; sub: string; children?: React.ReactNode }) => <div className="anhead"><div><h2>{title}</h2><p>{sub}</p></div>{children}</div>;
const Bar = ({ of, children }: { of: number; children: React.ReactNode }) => <div className="hb"><i style={{ "--v": of } as React.CSSProperties} />{children}</div>;
const Split = ({ a, b, of }: { a: [string, string]; b: [string, string]; of: number }) => (
  <><div className="split" aria-hidden="true">{of > 0 && <i style={{ flex: of }} />}{of < 1 && <i className="b" style={{ flex: 1 - of }} />}</div>
    <ul className="key"><li><b>{a[0]}</b><small>{a[1]}</small></li><li className="b"><b>{b[0]}</b><small>{b[1]}</small></li></ul></>
);

type Column = { key: string; label: string; x: string; value: number; rows: [string, string][] };
/** Upright bars with round numbers up the side. Hover, tap or use the arrow keys for the details. */
function Columns({ bars, name, format, small }: { bars: Column[]; name: string; format: (n: number) => string; small?: boolean }) {
  const [on, setOn] = useState(-1), high = Math.max(1, ...bars.map((b) => b.value)), raw = high / 3, ten = 10 ** Math.floor(Math.log10(raw));
  const step = Math.max(1, [1, 2, 2.5, 5, 10].map((x) => x * ten).find((x) => x >= raw && Number.isInteger(x)) ?? 1), steps = Math.ceil(high / step), end = step * steps, peak = bars.findIndex((b) => b.value === high), tip = bars[on];
  const tick = (n: number) => (end >= 10000 ? (n ? `${n / 1000}K` : "0") : count(n)), n = bars.length, last = n - 1;
  // Dates thin out when they'd run into each other: sooner on phones than on wide screens
  const hide = (i: number) => (n > 7 ? ((last - i) % Math.ceil(n / (small ? 7 : 14)) ? " gone" : (last - i) % Math.ceil(n / 5) ? " thin" : "") : "");
  return (
    <div className={small ? "chart small" : "chart"}>
      <div className="ticks" aria-hidden="true">{Array.from({ length: steps + 1 }, (_, i) => <i key={i} style={{ bottom: `${(i / steps) * 100}%` }}><b>{tick(i * step)}</b></i>)}</div>
      <div className="uprights" role="group" aria-label={name} onPointerLeave={() => setOn(-1)} onKeyDown={(e) => {
        if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
        const to = e.target as HTMLElement; e.preventDefault();
        ((e.key === "ArrowRight" ? to.nextElementSibling : to.previousElementSibling) as HTMLElement | null)?.focus();
      }}>{bars.map((b, i) => (
        <button key={b.key} className={`up${hide(i)}`} style={{ "--v": b.value / end } as React.CSSProperties} tabIndex={i ? -1 : 0} aria-label={`${b.label}: ${b.rows.map((r) => r.join(" ")).join(", ")}`} onPointerEnter={() => setOn(i)} onFocus={() => setOn(i)} onClick={() => setOn(i)} onBlur={() => setOn(-1)}>
          <i />{i === peak && b.value > 0 && <u className={i === last && n > 4 ? "end" : ""}>{format(b.value)}</u>}<em className={i < last ? "" : n > 14 ? "end" : n > 7 ? "edge" : ""}>{b.x}</em></button>))}
      </div>
      {tip && <div className="antip" aria-hidden="true" style={{ "--x": (on + 0.5) / n, "--v": tip.value / end } as React.CSSProperties}><b>{tip.label}</b>{tip.rows.map(([k, x]) => <p key={k}><span>{k}</span><span>{x}</span></p>)}</div>}
    </div>
  );
}

/** One line per order, for Excel or Google Sheets */
function download(os: Order[], file: string) {
  // A leading = + - or @ would run as a formula, so those get an apostrophe
  const cell = (x: string | number | null) => { const s = String(x ?? ""), safe = typeof x === "string" && /^[=+\-@\t\r]/.test(s) ? `'${s}` : s; return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe; };
  const rows = [["Order no.", "Delivery date", "Ordered on", "Name", "Phone", "Area", "Address", "Items", "Packs", "Cookies, Rs.", "Distance, km", "Delivery, Rs.", "Total, Rs.", "Payment", "Paid", "Status", "Note"],
    ...[...os].sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : a.created_at < b.created_at ? -1 : 1)).map((o) => [o.code, o.day, placedOn(o), o.name, o.phone.replace(/^(\d{3})(\d{3})(\d+)$/, "$1 $2 $3"), o.area, o.address,
      o.order_items.map((i) => `${i.qty} x ${i.cookie_name} (pack of ${i.pack_size})`).join("; "), packs([o]), o.subtotal, o.delivery_km, o.delivery_fee, o.total, o.payment_method === "bank" ? "Bank transfer" : "Cash on delivery", o.payment_status === "paid" ? "Yes" : "No", NAMES[o.status], o.note])];
  const a = document.createElement("a"), url = URL.createObjectURL(new Blob(["\ufeff" + rows.map((r) => r.map(cell).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" }));
  a.href = url; a.download = file; a.click(); setTimeout(() => URL.revokeObjectURL(url), 5000);
}
