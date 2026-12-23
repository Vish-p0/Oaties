"use client";
import { useEffect, useRef, useState } from "react";
import { rs } from "@/lib/format";
import type { Cookie } from "@/lib/types";
import type { Run } from "./Admin";
import { deleteCookie, saveCookie, uploadPhoto, type All } from "./data";

const COLORS = [["#ecbd58", "Wheat"], ["#fdf6e2", "Cream"], ["#e08a3a", "Orange"], ["#f8e0a4", "Butter"], ["#d9a07a", "Clay"], ["#c9b27c", "Oat"]];
const STATUS = { live: "On sale", sold_out: "Sold out", hidden: "Hidden" } as const;
type Row = { size: string; price: string; old: string };

export default function Cookies({ all: { cookies }, run }: { all: All; run: Run }) {
  const [edit, setEdit] = useState<Cookie | "new" | null>(null);
  if (edit) return <Editor c={edit === "new" ? null : edit} all={cookies} run={run} close={() => { setEdit(null); scrollTo(0, 0); }} />;
  const body = (c: Cookie, status: Cookie["status"]) => ({ ...c, status, packs: c.packs.map((p) => ({ size: p.size, price: p.price, old_price: p.old_price })) });
  return (
    <>
      <button className="btn dark wide" onClick={() => { setEdit("new"); scrollTo(0, 0); }}><span>Add a cookie</span></button>
      <div className="cards" style={{ marginTop: 18 }}>{cookies.map((c) => (
        <article className={c.status === "hidden" ? "ocard cancelled" : "ocard"} key={c.id}>
          <div className="crow"><img src={c.image_url || "/img/logo.webp"} alt="" style={{ background: c.color }} /><div><h3>{c.full_name}</h3><p>{c.packs.map((p) => `${p.size} for ${rs(p.price)}`).join(", ")}</p></div></div>
          <div className="pair"><label>Shop status<select value={c.status} onChange={(e) => run(() => saveCookie(body(c, e.target.value as Cookie["status"])), `${c.name}: ${STATUS[e.target.value as Cookie["status"]].toLowerCase()}`)}>{Object.entries(STATUS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
            <button className="mini" onClick={() => { setEdit(c); scrollTo(0, 0); }}>Edit and prices</button></div>
        </article>))}</div>
    </>
  );
}

const slugify = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "cookie";

function Editor({ c, all, run, close }: { c: Cookie | null; all: Cookie[]; run: Run; close: () => void }) {
  const [v, setV] = useState({ name: c?.name ?? "", full_name: c?.full_name ?? "", weight_g: String(c?.weight_g ?? ""), ingredients: c?.ingredients ?? "", contains: c?.contains ?? "", color: c?.color ?? "#ecbd58", image_url: c?.image_url ?? "", status: c?.status ?? "live", sort: String(c?.sort ?? Math.max(0, ...all.map((x) => x.sort)) + 10) });
  const [packs, setPacks] = useState<Row[]>(c?.packs.map((p) => ({ size: String(p.size), price: String(p.price), old: p.old_price ? String(p.old_price) : "" })) ?? [{ size: "5", price: "", old: "" }]);
  const [photo, setPhoto] = useState<Blob | null>(null), [msg, setMsg] = useState(""), [busy, setBusy] = useState(false), [sure, setSure] = useState(false);
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => setV((o) => ({ ...o, [k]: e.target.value }));
  const pack = (i: number, k: keyof Row, x: string) => setPacks((o) => o.map((p, j) => (j === i ? { ...p, [k]: x } : p)));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    const whole = (s: string) => /^\d+$/.test(s) && Number(s) > 0;
    const bad = !v.name.trim() || !v.full_name.trim() ? "Enter both names." : !whole(v.weight_g) ? "Enter the weight of one cookie in grams."
      : !v.contains.trim() ? "Enter the allergens it contains, or \"No common allergens\"." : !packs.length ? "Add at least one pack." : packs.some((p) => !whole(p.size) || !whole(p.price) || (p.old && !whole(p.old))) ? "Enter each pack's size and price as whole numbers."
      : new Set(packs.map((p) => Number(p.size))).size < packs.length ? "Two packs have the same size." : !photo && !v.image_url ? "Add a photo." : "";
    setMsg(bad); if (bad) return;
    setBusy(true);
    let slug = c?.slug ?? slugify(v.name);
    if (!c) for (let i = 2; all.some((x) => x.slug === slug); i++) slug = `${slugify(v.name)}-${i}`;
    const ok = await run(async () => {
      const image_url = photo ? await uploadPhoto(photo) : v.image_url;
      await saveCookie({ ...v, id: c?.id ?? null, slug, name: v.name.trim(), full_name: v.full_name.trim(), image_url, weight_g: Number(v.weight_g), sort: Number(v.sort) || 100, packs: packs.map((p) => ({ size: Number(p.size), price: Number(p.price), old_price: p.old ? Number(p.old) : null })) });
    }, `${v.name.trim()} saved`);
    setBusy(false); if (ok) close();
  }
  return (
    <form className="editor" onSubmit={save} noValidate>
      <button type="button" className="mini" onClick={close}>Back to cookies</button>
      <h2>{c ? `Edit ${c.full_name}` : "Add a cookie"}</h2>
      <Photo url={v.image_url} color={v.color} onChange={setPhoto} />
      <label>Short name, for the big lettering<input value={v.name} maxLength={24} onChange={set("name")} placeholder="Granola" /></label>
      <label>Full name<input value={v.full_name} maxLength={60} onChange={set("full_name")} placeholder="Granola Oaties" /></label>
      <fieldset><legend>Packs and prices</legend>
        {packs.map((p, i) => <div className="packrow" key={i}>
          <label>Cookies<input inputMode="numeric" value={p.size} onChange={(e) => pack(i, "size", e.target.value)} /></label><label>Price, Rs.<input inputMode="numeric" value={p.price} onChange={(e) => pack(i, "price", e.target.value)} /></label>
          <label>Old price<input inputMode="numeric" value={p.old} onChange={(e) => pack(i, "old", e.target.value)} placeholder="None" /></label>
          <button type="button" className="round" aria-label={`Remove pack of ${p.size || "cookies"}`} onClick={() => setPacks((o) => o.filter((_, j) => j !== i))}>&times;</button></div>)}
        <button type="button" className="mini" onClick={() => setPacks((o) => [...o, { size: "", price: "", old: "" }])}>Add a pack size</button>
        <p className="fine">An old price shows crossed out beside the new one. Orders already placed keep the price they were made at.</p>
      </fieldset>
      <label>Ingredients<textarea rows={3} value={v.ingredients} onChange={set("ingredients")} /></label>
      <label>Contains (allergens)<input value={v.contains} onChange={set("contains")} placeholder="Gluten, oats and milk" /></label>
      <div className="pair"><label>Weight of one, grams<input inputMode="numeric" value={v.weight_g} onChange={set("weight_g")} /></label><label>Place in menu<input inputMode="numeric" value={v.sort} onChange={set("sort")} /></label></div>
      <fieldset><legend>Background</legend><div className="swatches">{(COLORS.some(([h]) => h === v.color) ? COLORS : [...COLORS, [v.color, "Current"]]).map(([h, n]) => <label key={h}><input type="radio" name="color" checked={v.color === h} onChange={() => setV((o) => ({ ...o, color: h }))} /><span style={{ background: h }} />{n}</label>)}</div></fieldset>
      <p className="err" role="alert">{msg}</p>
      <button className="btn dark wide"><span>{busy ? "Saving" : "Save cookie"}</span></button>
      {c && (sure ? <div className="acts two"><button type="button" className="btn red" onClick={async () => { if (await run(() => deleteCookie(c.id), `${c.name} deleted`)) close(); }}><span>Yes, delete it</span></button><button type="button" className="mini" onClick={() => setSure(false)}>Keep it</button></div> : <button type="button" className="mini" onClick={() => setSure(true)}>Delete this cookie</button>)}
    </form>
  );
}

/** Photos with a clear background are used as they are; ordinary photos are cut to a circle around the cookie. */
function Photo({ url, color, onChange }: { url: string; color: string; onChange: (b: Blob | null) => void }) {
  const [img, setImg] = useState<ImageBitmap | null>(null), [clear, setClear] = useState(false), [zoom, setZoom] = useState(100), [x, setX] = useState(50), [y, setY] = useState(50), [msg, setMsg] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null), cb = useRef(onChange);
  useEffect(() => { cb.current = onChange; });
  useEffect(() => {
    const cv = canvas.current;
    if (!img || !cv) return;
    const S = 900, g = cv.getContext("2d")!, w = img.width, h = img.height;
    cv.width = cv.height = S; g.clearRect(0, 0, S, S);
    if (clear) { const k = S / Math.max(w, h); g.drawImage(img, (S - w * k) / 2, (S - h * k) / 2, w * k, h * k); }
    else { const side = Math.min(w, h) / (zoom / 100); g.save(); g.beginPath(); g.arc(S / 2, S / 2, S / 2 - 2, 0, 7); g.clip(); g.drawImage(img, (w - side) * (x / 100), (h - side) * (y / 100), side, side, 0, 0, S, S); g.restore(); }
    let stop = false;
    // Safari can't write WebP and gives a PNG instead, which is fine
    cv.toBlob((b) => { if (!stop) cb.current(b); }, "image/webp", 0.88);
    return () => { stop = true; };
  }, [img, clear, zoom, x, y]);
  async function pick(f?: File) {
    if (!f) return;
    try {
      const b = await createImageBitmap(f), t = document.createElement("canvas"); t.width = t.height = 16;
      const g = t.getContext("2d", { willReadFrequently: true })!; g.drawImage(b, 0, 0, 16, 16);
      const a = (px: number, py: number) => g.getImageData(px, py, 1, 1).data[3];
      setClear([a(0, 0), a(15, 0), a(0, 15), a(15, 15)].every((v) => v < 40)); setZoom(100); setX(50); setY(50); setImg(b); setMsg("");
    } catch { setMsg("That photo can't be opened here. Save it as a JPG or PNG and try again."); }
  }
  return (
    <div className="photoedit">
      <div className="preview" style={{ background: color }}>{img ? <canvas ref={canvas} role="img" aria-label="Preview of the cookie photo" /> : url ? <img src={url} alt="Current photo" /> : <p>No photo yet</p>}</div>
      <div><label className="btn gold"><span>{url || img ? "Change photo" : "Choose photo"}</span><input type="file" accept="image/*" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} /></label>
        {img && !clear ? <><label>Zoom<input type="range" min={100} max={300} value={zoom} onChange={(e) => setZoom(+e.target.value)} /></label><label>Left and right<input type="range" min={0} max={100} value={x} onChange={(e) => setX(+e.target.value)} /></label><label>Up and down<input type="range" min={0} max={100} value={y} onChange={(e) => setY(+e.target.value)} /></label></>
          : <p className="fine">Photograph one cookie from above. A PNG with the background removed looks best.</p>}
        <p className="err" aria-live="polite">{msg}</p></div>
    </div>
  );
}
