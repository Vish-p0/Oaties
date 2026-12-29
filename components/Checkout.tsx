"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { placeOrder, type Field } from "@/lib/actions";
import { dayLabel, plural, rs } from "@/lib/format";
import { readLocation } from "@/lib/location";
import { visit } from "@/lib/visits";
import { LineRow, Sums } from "./Lines";
import LocationField from "./LocationField";
import { Go, useShop } from "./Shop";

const BLANK = { name: "", phone: "", area: "", address: "", location: "", note: "" };
const KEY = "oaties-details";
type Errors = Partial<Record<Field, string>>;
/** What's been filled in so far, kept while the customer goes back to the menu for another pack */
let draft: { v: typeof BLANK; day: string; pay: "bank" | "cod"; keep: boolean } | null = null;

export default function Checkout() {
  const { lines, ready, count, subtotal, info, go, clear, setOpen } = useShop(), router = useRouter();
  const [v, setV] = useState(BLANK), [day, setDay] = useState(""), [pay, setPay] = useState<"bank" | "cod">("bank");
  const [err, setErr] = useState<Errors>({}), [busy, setBusy] = useState(false), [keep, setKeep] = useState(false);
  const form = useRef<HTMLFormElement>(null), sending = useRef(false), [placed, setPlaced] = useState(false);

  useEffect(() => {
    if (draft) { setV(draft.v); setDay(draft.day); setPay(draft.pay); setKeep(draft.keep); return; }
    try { const s = JSON.parse(localStorage.getItem(KEY) ?? "null"); if (s) { setV({ ...BLANK, ...s, note: "" }); setKeep(true); } } catch {}
  }, []);
  useEffect(() => { if (v !== BLANK || day) draft = { v, day, pay, keep }; }, [v, day, pay, keep]);

  const set = (k: keyof typeof BLANK) => (e: { target: { value: string } }) => { setV((o) => ({ ...o, [k]: e.target.value })); setErr((o) => ({ ...o, [k]: undefined })); };
  const focus = (f: Field) => requestAnimationFrame(() => (f === "day" ? form.current?.querySelector<HTMLElement>("button.day:not(.full)") : document.getElementById(`f-${f}`))?.focus());
  const field = (k: "name" | "phone" | "area" | "address") => ({ id: `f-${k}`, value: v[k], onChange: set(k), "aria-describedby": `e-${k}`, "aria-invalid": err[k] ? true : undefined });
  const E = ({ k }: { k: Field }) => <p className="err" id={`e-${k}`} aria-live="polite">{err[k]}</p>;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (sending.current) return;
    if (!lines.length) return setOpen(true);
    const n: Errors = {};
    if (!day) n.day = "Choose a delivery day.";
    if (!v.name.trim()) n.name = "Enter your name.";
    if (!/^(?:0|\+?94)\d{9}$/.test(v.phone.replace(/[\s()-]/g, ""))) n.phone = "Enter a Sri Lankan phone number, like 077 123 4567.";
    if (!v.area) n.area = "Choose your area.";
    if (v.address.trim().length < 5) n.address = "Enter the full address to deliver to.";
    const location = readLocation(v.location);
    if (!location) n.location = v.location.trim() ? "That isn't a Google Maps link. In Google Maps, open the place, tap Share and copy the link." : "Use your current location or paste a Google Maps link.";
    setErr(n);
    const bad = (["day", "name", "phone", "area", "address", "location"] as Field[]).find((k) => n[k]);
    if (bad || !location) return focus(bad ?? "location");
    sending.current = true; setBusy(true);
    let r: Awaited<ReturnType<typeof placeOrder>>;
    try { r = await placeOrder({ ...v, location, day, pay, items: lines.map((l) => ({ pack: l.pack.id, qty: l.qty })) }); }
    catch { r = { field: "form", message: "We couldn't reach the shop. Check your connection, then try again." }; }
    sending.current = false; setBusy(false);
    if ("token" in r) {
      try { if (keep) localStorage.setItem(KEY, JSON.stringify({ name: v.name, phone: v.phone, area: v.area, address: v.address, location })); else localStorage.removeItem(KEY); } catch {}
      draft = null; visit(3); setPlaced(true); clear(); go(`/order/${r.token}`);
      return;
    }
    setErr({ [r.field]: r.message });
    if (r.field === "day" || r.field === "cart") { if (r.field === "day") setDay(""); router.refresh(); }
    focus(r.field);
  }

  if (!ready || placed) return <div className="checkout" style={{ minHeight: "70vh" }}><h1>{placed ? "Order placed" : "Checkout"}</h1></div>;
  if (!lines.length) return (
    <div className="done"><h1>Checkout</h1><p>{err.cart ?? "Your cart is empty. Add a pack from the menu to check out."}</p><p style={{ marginTop: 24 }}><Go className="btn dark" href="/menu"><span>See the menu</span></Go></p></div>
  );
  return (
    <div className="checkout">
      <div className="cohead">
        <Go className="back" href="/menu"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 4 6.5 10l6 6" /></svg>Back to menu</Go>
        <h1>Checkout</h1>
      </div>
      <form id="form" ref={form} onSubmit={submit} noValidate>
        <fieldset><legend>Delivery day</legend><p className="hint">Choose the date you want your order delivered.</p>
          {info.days.length ? <div className="days">{info.days.map((d) => {
            const off = d.left < count, on = day === d.day;
            return <button type="button" key={d.day} className={off ? "day full" : "day"} aria-pressed={on} aria-disabled={off || undefined} onClick={() => { if (!off) { setDay(d.day); setErr((o) => ({ ...o, day: undefined })); } }}>
              <b>{dayLabel(d.day)}</b><span>{!d.left ? "Fully booked" : off ? `Only ${plural(d.left, "pack")} left` : `${plural(d.left, "pack")} left`}</span></button>;
          })}</div> : <p className="nodays">No delivery days are open right now. Check back soon, or message @oatieslk on Instagram.</p>}
          {E({ k: "day" })}
        </fieldset>
        <fieldset><legend>Your details</legend>
          <label htmlFor="f-name">Name</label><input {...field("name")} autoComplete="name" maxLength={80} />{E({ k: "name" })}
          <label htmlFor="f-phone">Phone</label><input {...field("phone")} type="tel" autoComplete="tel" placeholder="07X XXX XXXX" maxLength={20} />{E({ k: "phone" })}
          <label htmlFor="f-area">Area</label>
          <select {...field("area")}><option value="">Choose your area</option>{info.areas.map((a) => <option key={a}>{a}</option>)}</select>{E({ k: "area" })}
          <label htmlFor="f-address">Delivery address</label><textarea {...field("address")} rows={3} autoComplete="street-address" maxLength={300} />{E({ k: "address" })}
          <LocationField value={v.location} onChange={(x) => set("location")({ target: { value: x } })} error={err.location} />
          <label htmlFor="f-note">Note for Ama (optional)</label><input id="f-note" value={v.note} onChange={set("note")} maxLength={300} />
          <label className="check"><input type="checkbox" checked={keep} onChange={(e) => setKeep(e.target.checked)} /> Remember my details on this device</label>
        </fieldset>
        <fieldset><legend>Payment</legend><div className="pays">
          <label className="pay"><input type="radio" name="pay" checked={pay === "bank"} onChange={() => setPay("bank")} /><span><b>Bank transfer</b>Transfer for the cookies, then pay delivery in cash</span></label>
          <label className="pay"><input type="radio" name="pay" checked={pay === "cod"} onChange={() => setPay("cod")} /><span><b>Cash on delivery</b>Pay for the cookies and delivery when they arrive</span></label>
        </div></fieldset>
        <button className="btn dark wide" aria-busy={busy}><span>{busy ? "Placing your order" : `Place order, ${rs(subtotal)} + delivery`}</span></button>
        <p className="err" id="e-form" role="alert">{err.form ?? err.cart}</p>
      </form>
      <aside id="summary" aria-label="Order summary">
        <h2>Your order</h2>
        {lines.map((l) => <LineRow key={l.pack.id} line={l} />)}
        <p className="sum"><span>Delivery day</span><span>{day ? dayLabel(day) : "Not chosen yet"}</span></p>
        <Sums subtotal={subtotal} perKm={info.perKm} />
        <button className="link" type="button" onClick={() => setOpen(true)}>Change cart</button>
      </aside>
    </div>
  );
}
