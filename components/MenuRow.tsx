"use client";
import { useState } from "react";
import type { Cookie } from "@/lib/types";
import { eachPrice, rs } from "@/lib/format";
import { clamp } from "./motion";
import AddButton from "./AddButton";
import Tilt, { Bits, VName } from "./Tilt";

export default function MenuRow({ cookie: c }: { cookie: Cookie }) {
  const [id, setId] = useState(c.packs[0].id), [qty, setQty] = useState(1);
  const pack = c.packs.find((p) => p.id === id) ?? c.packs[0];
  return (
    <Tilt className="row" id={`c-${c.slug}`} style={{ "--bg": c.color } as React.CSSProperties}>
      <VName name={c.name} />
      <div className="show in"><img className="big" src={c.image_url || "/img/logo.webp"} alt={c.full_name} data-spin="" /><Bits cookie={c} /></div>
      <div className="info">
        <h2>{c.full_name}</h2>
        <fieldset className="packs"><legend className="sr">Pack size</legend>
          {c.packs.map((p) => (
            <label className="pack" key={p.id}><input type="radio" name={`pk-${c.slug}`} checked={p.id === pack.id} onChange={() => setId(p.id)} />
              <span>{p.size} cookies<b>{rs(p.price)}</b>{p.old_price && <s>{rs(p.old_price)}</s>}</span></label>
          ))}
        </fieldset>
        <div className="buy">
          {c.status === "live" && <span className="qty"><button aria-label="Fewer packs" onClick={() => setQty((q) => clamp(q - 1, 1, 20))}>&minus;</button><b aria-live="polite">{qty}</b><button aria-label="More packs" onClick={() => setQty((q) => clamp(q + 1, 1, 20))}>+</button></span>}
          <AddButton cookie={c} pack={pack.id} qty={qty} />
        </div>
        <dl>
          <div><dt>{rs(eachPrice({ packs: [pack] }))} a cookie, {c.weight_g}g each</dt></div>
          {c.ingredients && <div><dt>Ingredients</dt><dd>{c.ingredients}</dd></div>}
          {c.contains && <div><dt>Contains</dt><dd>{c.contains}</dd></div>}
        </dl>
      </div>
    </Tilt>
  );
}
