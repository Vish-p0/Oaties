"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { attachSlip } from "@/lib/actions";
import { dayLabel, rs } from "@/lib/format";
import { supabase } from "@/lib/supabase";
import type { OrderStatus, OrderView } from "@/lib/types";
import { Go } from "./Shop";

const STEPS: [OrderStatus, string][] = [["received", "Received"], ["confirmed", "Confirmed"], ["baking", "Baking"], ["on_the_way", "On the way"], ["delivered", "Delivered"]];
const TYPES: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", heic: "image/heic", heif: "image/heif", pdf: "application/pdf" };

export default function Order({ order: o, token }: { order: OrderView; token: string }) {
  const router = useRouter(), at = STEPS.findIndex(([s]) => s === o.status), day = dayLabel(o.day), over = o.status === "delivered" || o.status === "cancelled";
  const [copied, setCopied] = useState(false);

  // The progress updates by itself while the page is open
  useEffect(() => {
    if (over) return;
    const look = () => { if (!document.hidden) router.refresh(); };
    const id = setInterval(look, 30000);
    document.addEventListener("visibilitychange", look);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", look); };
  }, [over, router]);

  const title = o.status === "cancelled" ? "This order was cancelled" : o.status === "delivered" ? "Enjoy your cookies" : `Thank you, ${o.name.split(" ")[0]}`;
  return (
    <div className="done">
      <h1>{title}</h1>
      <p>Order <b>{o.code}</b> for <b>{day}</b>, delivered in {o.area}.</p>
      {o.status !== "cancelled" && <ol className="track">{STEPS.map(([s, l], i) => <li key={s} className={i <= at ? "on" : ""} aria-current={i === at ? "step" : undefined}>{l}</li>)}</ol>}
      {o.status === "cancelled" ? <p>If you didn&apos;t expect this, message @oatieslk on Instagram.</p>
        : o.pay === "bank" ? <Bank o={o} token={token} />
        : <div className="slip"><h2>{o.paid === "paid" ? "Paid" : "Pay when it arrives"}</h2><p>{o.paid === "paid" ? `Anavi has your ${rs(o.total)}. Thank you.` : `Have ${rs(o.total)} ready in cash on ${day}. Anavi will confirm your order before she bakes.`}</p></div>}
      <div className="receipt">
        <h2>Your order</h2>
        {o.items.map((i, n) => <p className="sum" key={n}><span>{i.qty} &times; {i.name}, pack of {i.size}</span><span>{rs(i.price * i.qty)}</span></p>)}
        <p className="sum"><span>Delivery</span><span>{rs(o.fee)}</span></p>
        <p className="sum tot"><span>Total</span><span>{rs(o.total)}</span></p>
      </div>
      <p className="fine">Keep this page&apos;s link to check your order. Lost it? <Go href="/find-order">Find it</Go> with {o.code} and your phone number.</p>
      <button className="btn dark" onClick={async () => { try { await navigator.clipboard.writeText(location.href); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch {} }}><span aria-live="polite">{copied ? "Link copied" : "Copy order link"}</span></button>
    </div>
  );
}

function Bank({ o, token }: { o: OrderView; token: string }) {
  const router = useRouter(), [busy, setBusy] = useState(false), [msg, setMsg] = useState("");
  if (o.paid === "paid") return <div className="slip"><h2>Payment received</h2><p>Anavi has checked your transfer of {rs(o.total)}. Thank you.</p></div>;
  const real = o.bank && /[1-9]/.test(o.bank.number);

  async function send(input: HTMLInputElement) {
    const f = input.files?.[0];
    if (!f || busy) return;
    const ext = (f.name.split(".").pop() ?? "").toLowerCase(), type = TYPES[ext];
    if (!type) { setMsg("Choose a photo or a PDF of your slip."); return; }
    if (f.size > 8 * 1024 * 1024) { setMsg("That file is over 8 MB. A screenshot of the slip works too."); return; }
    setBusy(true); setMsg("Uploading your slip");
    try {
      const path = `${token}/${crypto.randomUUID()}.${ext}`;
      const { error } = await supabase().storage.from("slips").upload(path, f, { contentType: type });
      if (error || !(await attachSlip(token, path))) throw error;
      setMsg(""); router.refresh();
    } catch { setMsg("Your slip didn't upload. Check your connection and try again."); }
    setBusy(false); input.value = "";
  }
  return (
    <div className="slip">
      <h2>{o.paid === "slip_sent" ? "We have your slip" : "Send your transfer slip"}</h2>
      {o.paid === "slip_sent" ? <p>Anavi will check it and confirm your order. Sent the wrong file? Upload another one.</p> : <p>Transfer <b>{rs(o.total)}</b> and use <b>{o.code}</b> as the reference.</p>}
      {o.paid !== "slip_sent" && (real ? <dl className="bank"><dt>Bank</dt><dd>{o.bank!.name}{o.bank!.branch && `, ${o.bank!.branch}`}</dd><dt>Name</dt><dd>{o.bank!.holder}</dd><dt>Account</dt><dd>{o.bank!.number}</dd></dl>
        : <p><b>Please don&apos;t transfer yet.</b> Anavi will send you her account details.</p>)}
      <label className="btn dark"><span>{busy ? "Uploading" : o.paid === "slip_sent" ? "Upload another slip" : "Choose slip photo or PDF"}</span><input type="file" id="slip" accept="image/*,.pdf" disabled={busy} onChange={(e) => send(e.currentTarget)} /></label>
      <p className="msg" aria-live="polite">{msg}</p>
    </div>
  );
}
