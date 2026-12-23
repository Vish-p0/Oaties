"use client";
import { useState } from "react";
import { dayLabel, plural } from "@/lib/format";
import type { Run } from "./Admin";
import { defaultCutoff, saveDay, today, type AdminDay, type All } from "./data";

const toLocal = (iso: string) => new Date(new Date(iso).getTime() + 5.5 * 36e5).toISOString().slice(0, 16);

export default function Dates({ all: { days, settings }, run }: { all: All; run: Run }) {
  const [add, setAdd] = useState(""), list = days.filter((d) => d.day >= today());
  return (
    <>
      <p className="lead">Weekends open by themselves for the next {plural(settings.weeks_ahead, "week")}. Close any you can&apos;t bake for.</p>
      <div className="cards">{list.map((d) => <DayCard key={`${d.day}${d.capacity}${d.cutoff}`} d={d} run={run} />)}</div>
      <form className="addday" onSubmit={async (e) => {
        e.preventDefault();
        if (!add) return;
        if (await run(async () => saveDay({ day: add, capacity: settings.default_capacity, cutoff: await defaultCutoff(add), is_open: true }), `${dayLabel(add)} is open`)) setAdd("");
      }}><label htmlFor="newday">Open another day</label><div className="inline"><input id="newday" type="date" min={today()} value={add} onChange={(e) => setAdd(e.target.value)} /><button className="btn dark"><span>Open day</span></button></div></form>
    </>
  );
}

function DayCard({ d, run }: { d: AdminDay; run: Run }) {
  const [cap, setCap] = useState(String(d.capacity)), [cut, setCut] = useState(toLocal(d.cutoff));
  const n = Number(cap), ok = cap !== "" && Number.isInteger(n) && n >= 0 && cut !== "", dirty = cap !== String(d.capacity) || cut !== toLocal(d.cutoff), past = new Date(d.cutoff) <= new Date();
  const base = { day: d.day, capacity: d.capacity, cutoff: d.cutoff, is_open: d.is_open };
  return (
    <article className={d.is_open ? "ocard" : "ocard cancelled"}>
      <div className="top"><h3>{dayLabel(d.day, "long")}</h3><label className="switch"><input type="checkbox" checked={d.is_open} onChange={(e) => run(() => saveDay({ ...base, is_open: e.target.checked }), `${dayLabel(d.day)} is ${e.target.checked ? "open" : "closed"}`)} /><span>{d.is_open ? "Open" : "Closed"}</span></label></div>
      <p>{plural(d.booked, "pack")} ordered{d.is_open && (past ? ". Orders have closed." : d.booked >= d.capacity ? ". Fully booked." : `, ${d.capacity - d.booked} left.`)}{!d.is_open && d.booked > 0 && ". These orders still stand, so let those customers know."}</p>
      <div className="pair wide2"><label>Most packs<input type="number" inputMode="numeric" min={0} value={cap} onChange={(e) => setCap(e.target.value)} /></label><label>Orders close<input type="datetime-local" value={cut} onChange={(e) => setCut(e.target.value)} /></label></div>
      {dirty && <button className="btn dark" aria-disabled={!ok} onClick={() => ok && run(() => saveDay({ ...base, capacity: n, cutoff: `${cut}:00+05:30` }), `${dayLabel(d.day)} saved`)}><span>{ok ? "Save" : "Fill in both boxes"}</span></button>}
    </article>
  );
}
