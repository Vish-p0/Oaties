"use client";
import { useState } from "react";
import { DOW } from "@/lib/format";
import { supabase } from "@/lib/supabase";
import type { Run } from "./Admin";
import { defaultCutoff, saveDay, saveSettings, today, type All } from "./data";

export default function Setup({ all: { settings: s, days }, run }: { all: All; run: Run }) {
  const [v, setV] = useState({ ...s, areas: s.areas.join(", "), per_km: String(s.per_km), default_capacity: String(s.default_capacity), weeks_ahead: String(s.weeks_ahead), cutoff_dow: String(s.cutoff_dow), cutoff_time: s.cutoff_time.slice(0, 5) });
  const [now, setNow] = useState(false), [msg, setMsg] = useState("");
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => setV((o) => ({ ...o, [k]: e.target.value }));
  const placeholder = !/[1-9]/.test(s.bank_account_no);
  return (
    <form className="editor" noValidate onSubmit={async (e) => {
      e.preventDefault();
      const areas = v.areas.split(",").map((a) => a.trim()).filter(Boolean), num = (x: string) => /^\d+$/.test(x);
      const bad = !num(v.per_km) || !num(v.default_capacity) ? "Enter the delivery charge and pack limit as whole numbers." : !areas.length ? "Enter at least one delivery area." : !num(v.weeks_ahead) || +v.weeks_ahead < 1 || +v.weeks_ahead > 12 ? "Weeks to open must be between 1 and 12." : !v.cutoff_time ? "Choose a closing time." : "";
      setMsg(bad); if (bad) return;
      await run(async () => {
        await saveSettings({ per_km: +v.per_km, areas, default_capacity: +v.default_capacity, weeks_ahead: +v.weeks_ahead, cutoff_dow: +v.cutoff_dow, cutoff_time: v.cutoff_time, bank_name: v.bank_name.trim(), bank_branch: v.bank_branch.trim(), bank_account_name: v.bank_account_name.trim(), bank_account_no: v.bank_account_no.trim() });
        if (now) for (const d of days.filter((x) => x.day > today())) await saveDay({ day: d.day, is_open: d.is_open, capacity: +v.default_capacity, cutoff: await defaultCutoff(d.day) });
      }, "Settings saved");
    }}>
      <fieldset><legend>Bank details</legend>
        {placeholder && <p className="warn">These are placeholders. Until you add a real account number, customers are told you&apos;ll send the details yourself.</p>}
        <label>Bank<input value={v.bank_name} onChange={set("bank_name")} /></label><label>Branch<input value={v.bank_branch} onChange={set("bank_branch")} /></label>
        <label>Account name<input value={v.bank_account_name} onChange={set("bank_account_name")} /></label><label>Account number<input inputMode="numeric" value={v.bank_account_no} onChange={set("bank_account_no")} /></label>
      </fieldset>
      <fieldset><legend>Delivery</legend><label>Charge per km, Rs.<input inputMode="numeric" value={v.per_km} onChange={set("per_km")} /></label><p className="fine">A new charge applies to new orders. Orders already placed keep the one the customer saw.</p><label>Areas, separated by commas<input value={v.areas} onChange={set("areas")} /></label></fieldset>
      <fieldset><legend>Every weekend</legend>
        <label>Most packs a day<input inputMode="numeric" value={v.default_capacity} onChange={set("default_capacity")} /></label>
        <div className="pair"><label>Orders close on<select value={v.cutoff_dow} onChange={set("cutoff_dow")}>{DOW.map((d, i) => <option key={d} value={i}>{d}</option>)}</select></label><label>At<input type="time" value={v.cutoff_time} onChange={set("cutoff_time")} /></label></div>
        <label>Weeks to open ahead<input inputMode="numeric" value={v.weeks_ahead} onChange={set("weeks_ahead")} /></label>
        <label className="check"><input type="checkbox" checked={now} onChange={(e) => setNow(e.target.checked)} /> Also change the days already listed under Dates</label>
      </fieldset>
      <p className="err" role="alert">{msg}</p>
      <button className="btn dark wide"><span>Save settings</span></button>
      <button type="button" className="mini" onClick={() => supabase().auth.signOut()}>Sign out</button>
    </form>
  );
}
