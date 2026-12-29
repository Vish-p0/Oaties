"use client";
import { useEffect, useRef, useState } from "react";
import type { Cookie } from "@/lib/types";
import { eachPrice, rs } from "@/lib/format";
import { flyToCart } from "./flyToCart";
import { clamp, reduced } from "./motion";
import { useShop } from "./Shop";

/** Everything about one cookie, over a blurred page. The cookie travels here from its tile. */
export default function CookiePopup({ cookie: c, from, onClosed }: { cookie: Cookie; from?: DOMRect; onClosed: () => void }) {
  const { add, bumpCart } = useShop();
  const [id, setId] = useState(c.packs[0].id), [qty, setQty] = useState(1), [closing, setClosing] = useState(false);
  const box = useRef<HTMLDialogElement>(null), img = useRef<HTMLImageElement>(null), busy = useRef(false);
  const pack = c.packs.find((p) => p.id === id) ?? c.packs[0], src = c.image_url || "/img/logo.webp";

  useEffect(() => {
    const d = box.current!, root = document.documentElement;
    if (!d.open) d.showModal();
    root.style.overflow = "hidden";
    if (from && img.current && !reduced()) {
      const b = img.current.getBoundingClientRect();
      if (b.width) img.current.animate([{ transform: `translate(${from.x + from.width / 2 - b.x - b.width / 2}px,${from.y + from.height / 2 - b.y - b.height / 2}px) scale(${from.width / b.width}) rotate(-30deg)` }, { transform: "none" }], { duration: 650, easing: "cubic-bezier(.2,.8,.2,1)" });
    }
    return () => { root.style.overflow = ""; };
  }, [from]);

  const close = (then?: () => void) => {
    if (busy.current) return;
    busy.current = true; setClosing(true);
    setTimeout(() => { box.current?.close(); then?.(); }, reduced() ? 0 : 200);
  };
  const buy = () => {
    if (busy.current || !img.current) return;
    const rect = img.current.getBoundingClientRect();
    add(pack.id, qty);
    close(() => flyToCart(src, rect, bumpCart));
  };

  return (
    <dialog className={closing ? "pop closing" : "pop"} ref={box} aria-labelledby="pop-title" style={{ "--bg": c.color } as React.CSSProperties}
      onClose={onClosed} onCancel={(e) => { e.preventDefault(); close(); }} onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div className="psheet">
        <div className="pside" />
        <div className="pinfo">
          <h2 id="pop-title">{c.full_name}</h2>
          {c.packs.length > 1 ? (
            <fieldset className="packs"><legend className="sr">Pack size</legend>
              {c.packs.map((p) => (
                <label className="pack" key={p.id}><input type="radio" name="pack" checked={p.id === pack.id} onChange={() => setId(p.id)} />
                  <span>{p.size} cookies<b>{rs(p.price)}</b>{p.old_price && <s>{rs(p.old_price)}</s>}</span></label>
              ))}
            </fieldset>
          ) : <p className="pone"><b>{rs(pack.price)}</b>{pack.old_price && <s>{rs(pack.old_price)}</s>}<span>for {pack.size} cookies</span></p>}
          <div className="buy">
            {c.status === "live" ? (
              <>
                <span className="qty"><button aria-label="Fewer packs" onClick={() => setQty((q) => clamp(q - 1, 1, 20))}>&minus;</button><b aria-live="polite">{qty}</b><button aria-label="More packs" onClick={() => setQty((q) => clamp(q + 1, 1, 20))}>+</button></span>
                <button className="btn dark" onClick={buy}><span>Add to cart, {rs(pack.price * qty)}</span></button>
              </>
            ) : <p className="soldout">Sold out for now</p>}
          </div>
          <dl>
            <div><dt>Each cookie</dt><dd>{rs(eachPrice({ packs: [pack] }))}, {c.weight_g}g</dd></div>
            {c.ingredients && <div><dt>Ingredients</dt><dd>{c.ingredients}</dd></div>}
            {c.contains && <div><dt>Contains</dt><dd>{c.contains}</dd></div>}
          </dl>
        </div>
      </div>
      <img className="pimg" ref={img} src={src} alt="" />
      <button className="round pclose" aria-label="Close" onClick={() => close()}>&times;</button>
    </dialog>
  );
}
