"use client";
import { useEffect, useRef, useState } from "react";
import { dayLabel, deadline, plural } from "@/lib/format";
import type { Run } from "./Admin";
import Box, { Icon } from "./Box";
import { defaultCutoff, deleteDay, saveDay, today, type AdminDay, type All } from "./data";

const toLocal = (iso: string) => new Date(new Date(iso).getTime() + 5.5 * 36e5).toISOString().slice(0, 16);

export default function Dates({ all, run, onSee }: { all: All; run: Run; onSee: (day: string) => void }) {
  const [past, setPast] = useState(false), [open, setOpen] = useState<{ edit: AdminDay | null } | { del: AdminDay } | null>(null), now = new Date();
  const list = past ? all.days.filter((d) => d.day < today()).reverse() : all.days.filter((d) => d.day >= today()), close = () => setOpen(null);
  return (
    <div className="narrow">
      <div className="dhead">
        <div className="seg" role="group" aria-label="Which dates"><button aria-pressed={!past} onClick={() => setPast(false)}>Upcoming</button><button aria-pressed={past} onClick={() => setPast(true)}>Past</button></div>
        <button className="btn dark" onClick={() => setOpen({ edit: null })}><span>Add a date</span></button>
      </div>
      <div className="alist">
        {list.map((d) => past ? (
          <div className="drow old" key={d.day}><div><h2>{dayLabel(d.day, "long")}</h2><p>{plural(d.booked, "pack")} ordered</p></div><button className="mini" onClick={() => onSee(d.day)}>See orders</button></div>
        ) : (
          <div className={d.is_open ? "drow" : "drow shut"} key={d.day}>
            <div><h2>{dayLabel(d.day, "long")}</h2><p>{d.booked} of {d.capacity} packs ordered. {new Date(d.cutoff) <= now ? "Orders have closed." : `Orders close ${deadline(d.cutoff)}.`}</p></div>
            <label className="switch"><input type="checkbox" checked={d.is_open} aria-label={`Open for orders, ${dayLabel(d.day)}`} onChange={(e) => run(() => saveDay({ day: d.day, capacity: d.capacity, cutoff: d.cutoff, is_open: e.target.checked }), `${dayLabel(d.day)} is ${e.target.checked ? "open" : "closed"}`)} /><span>{d.is_open ? "Open" : "Closed"}</span></label>
            <button className="mini" aria-label={`Edit ${dayLabel(d.day)}`} onClick={() => setOpen({ edit: d })}>Edit</button>
            <button className="sq" aria-label={`Delete ${dayLabel(d.day)}`} onClick={() => setOpen({ del: d })}><Icon d="M3.5 5.5h13M8 5V3h4v2M5.5 5.5l.7 11.5h7.6l.7-11.5M8.5 9v5M11.5 9v5" /></button>
          </div>
        ))}
        {!list.length && <p className="quiet">{past ? "Past dates will show up here." : "No dates yet. Add one to start taking orders."}</p>}
      </div>
      {open && ("del" in open ? <Remove d={open.del} run={run} close={close} /> : <Edit d={open.edit} all={all} run={run} close={close} />)}
    </div>
  );
}

function Edit({ d, all: { days, settings }, run, close }: { d: AdminDay | null; all: All; run: Run; close: () => void }) {
  const [day, setDay] = useState(""), [cap, setCap] = useState(String(d?.capacity ?? settings.default_capacity)), [cut, setCut] = useState(d ? toLocal(d.cutoff) : ""), [msg, setMsg] = useState(""), [busy, setBusy] = useState(false);
  return (
    <Box title={d ? dayLabel(d.day, "long") : "Add a date"} sub={d ? `${plural(d.booked, "pack")} ordered so far` : "Customers can pick it as soon as you add it."} onClose={close} foot={<button className="btn dark" form="dateform"><span>{busy ? "Saving" : d ? "Save" : "Add date"}</span></button>}>
      <form id="dateform" className="fields" noValidate onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        const bad = !d && !day ? "Choose a date." : !d && day < today() ? "Choose a date from today on." : !d && days.some((x) => x.day === day) ? "That date is already on your list." : !/^\d+$/.test(cap) ? "Enter the most packs as a whole number." : d && !cut ? "Choose when orders close." : "";
        setMsg(bad); if (bad) return;
        setBusy(true);
        const ok = await run(async () => saveDay(d ? { day: d.day, capacity: +cap, cutoff: `${cut}:00+05:30`, is_open: d.is_open } : { day, capacity: +cap, cutoff: await defaultCutoff(day), is_open: true }), d ? `${dayLabel(d.day)} saved` : `${dayLabel(day)} is open`);
        setBusy(false); if (ok) close();
      }}>
        {!d && <label>Delivery date<input type="date" min={today()} value={day} onChange={(e) => setDay(e.target.value)} /></label>}
        <label>Most packs you can make<input inputMode="numeric" value={cap} onChange={(e) => setCap(e.target.value)} /></label>
        {d && <label>Orders close<input type="datetime-local" value={cut} onChange={(e) => setCut(e.target.value)} /></label>}
        <p className="err" role="alert">{msg}</p>
      </form>
    </Box>
  );
}

function Remove({ d, run, close }: { d: AdminDay; run: Run; close: () => void }) {
  const name = dayLabel(d.day);
  if (d.booked) return (
    <Box small title={`${name} has orders`} sub="A date with orders can't be deleted." onClose={close} foot={d.is_open ? <button className="btn dark" onClick={async () => { if (await run(() => saveDay({ day: d.day, capacity: d.capacity, cutoff: d.cutoff, is_open: false }), `${name} is closed`)) close(); }}><span>Close this date</span></button> : undefined}>
      <p>{d.is_open ? "Close it instead, so no new orders come in. The orders you have stay as they are." : "It's already closed, so no new orders can come in."}</p>
    </Box>
  );
  return (
    <Box small title={`Delete ${name}?`} sub="Customers won't be able to pick it any more." onClose={close} foot={<Hold label="Hold to delete" onDone={async () => { if (await run(() => deleteDay(d.day), `${name} deleted`)) close(); }} />}>
      <p>You can add the date again later if you change your mind.</p>
    </Box>
  );
}

/** Has to be held for a second and a half, by finger, mouse, Space or Enter. Letting go stops it. */
function Hold({ label, onDone }: { label: string; onDone: () => Promise<void> }) {
  const [on, setOn] = useState(false), [busy, setBusy] = useState(false), id = useRef(0);
  const stop = () => { clearTimeout(id.current); id.current = 0; setOn(false); };
  const start = () => { if (id.current || busy) return; setOn(true); id.current = window.setTimeout(async () => { setBusy(true); await onDone(); id.current = 0; setBusy(false); setOn(false); }, 1500); };
  useEffect(() => () => clearTimeout(id.current), []);
  const end = () => { if (!busy) stop(); };
  return (
    <button className={on ? "hold on" : "hold"} aria-busy={busy} onContextMenu={(e) => e.preventDefault()} onPointerDown={(e) => { if (e.button === 0) start(); }} onPointerUp={end} onPointerLeave={end} onPointerCancel={end} onBlur={end}
      onKeyDown={(e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); start(); } }} onKeyUp={end}>{label}<i aria-hidden="true">{busy ? "Deleting" : label}</i></button>
  );
}
