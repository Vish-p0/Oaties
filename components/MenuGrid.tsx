"use client";
import { useEffect, useRef, useState } from "react";
import type { Cookie } from "@/lib/types";
import { rs } from "@/lib/format";
import CookiePopup from "./CookiePopup";
import { reduced } from "./motion";
import { useShop } from "./Shop";

export default function MenuGrid() {
  const { cookies } = useShop(), [open, setOpen] = useState<{ cookie: Cookie; from?: DOMRect } | null>(null);
  const grid = useRef<HTMLUListElement>(null), arrived = useRef(false);
  const show = (cookie: Cookie) => setOpen({ cookie, from: grid.current?.querySelector(`#c-${cookie.slug} img`)?.getBoundingClientRect() });

  // Links from the home page (/menu#c-granola) open that cookie, once the page transition has cleared
  useEffect(() => {
    if (arrived.current) return;
    const c = cookies.find((x) => `#c-${x.slug}` === location.hash);
    if (!c) return;
    const id = setTimeout(() => { arrived.current = true; history.replaceState(history.state, "", location.pathname); show(c); }, reduced() ? 0 : 650);
    return () => clearTimeout(id);
  }, [cookies]);

  return (
    <>
      <ul className="mgrid" ref={grid}>
        {cookies.map((c) => {
          const p = c.packs[0];
          return (
            <li key={c.id} id={`c-${c.slug}`}>
              <button className="mtile" style={{ "--bg": c.color } as React.CSSProperties} aria-haspopup="dialog" onClick={() => show(c)}>
                <img src={c.image_url || "/img/logo.webp"} alt="" />
                <span className="mname">{c.full_name}</span>
                <span className="msize">{c.packs.length > 1 && "From "}{p.size} cookies</span>
                <span className="mcost">{c.status === "live" ? <><b>{rs(p.price)}</b>{p.old_price && <s>{rs(p.old_price)}</s>}</> : <b>Sold out</b>}</span>
                <span className="mplus" aria-hidden="true"><svg viewBox="0 0 20 20"><path d="M10 3v14M3 10h14" /></svg></span>
              </button>
            </li>
          );
        })}
      </ul>
      {open && <CookiePopup key={open.cookie.id} cookie={open.cookie} from={open.from} onClosed={() => setOpen(null)} />}
    </>
  );
}
