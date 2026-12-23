"use client";
import { useState } from "react";
import { findOrder } from "@/lib/actions";
import { useShop } from "./Shop";

export default function FindOrder() {
  const { go } = useShop(), [msg, setMsg] = useState(""), [busy, setBusy] = useState(false);
  return (
    <div className="done">
      <h1>Find my order</h1>
      <form className="find" onSubmit={async (e) => {
        e.preventDefault();
        const d = new FormData(e.currentTarget), code = String(d.get("code")).trim(), phone = String(d.get("phone")).trim();
        if (!code || !phone) return setMsg("Enter both your order number and phone number.");
        setBusy(true); setMsg("");
        try { const t = await findOrder(code, phone); if (t) return go(`/order/${t}`); setMsg("No order matches those two. Check the number and the phone you ordered with."); }
        catch { setMsg("We couldn't look that up. Try again in a minute."); }
        finally { setBusy(false); }
      }}>
        <label htmlFor="q-code">Order number</label><input id="q-code" name="code" placeholder="OAT-XXXXX" autoCapitalize="characters" autoComplete="off" />
        <label htmlFor="q-phone">Phone number you ordered with</label><input id="q-phone" name="phone" type="tel" autoComplete="tel" />
        <p className="err" aria-live="polite">{msg}</p>
        <button className="btn dark"><span>{busy ? "Looking" : "Find order"}</span></button>
      </form>
    </div>
  );
}
