"use client";
import { useEffect, useRef, useState } from "react";
import type { Cookie } from "@/lib/types";
import { lerp, reduced } from "./motion";
import { useShop } from "./Shop";

export default function AddButton({ cookie, pack, qty = 1 }: { cookie: Cookie; pack: string; qty?: number }) {
  const { add, bumpCart } = useShop(), [done, setDone] = useState(false), timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  if (cookie.status !== "live") return <p className="soldout">Sold out for now</p>;

  // The cookie jumps from its picture into the cart button
  const fly = (from: HTMLImageElement | null | undefined) => {
    const to = document.getElementById("cartbtn");
    if (!from || !to || reduced()) return bumpCart();
    const a = from.getBoundingClientRect(), b = to.getBoundingClientRect(), s = Math.min(a.width, 260), c = new Image();
    c.src = from.src; c.className = "fly"; c.style.width = s + "px"; document.body.append(c);
    const x0 = a.left + a.width / 2 - s / 2, y0 = a.top + a.height / 2 - s / 2, x1 = b.left + b.width / 2 - s / 2, y1 = b.top + b.height / 2 - s / 2;
    const frames = Array.from({ length: 17 }, (_, i) => { const t = i / 16; return { transform: `translate(${lerp(x0, x1, t)}px,${lerp(y0, y1, t * t) - Math.sin(t * Math.PI) * 90}px) rotate(${t * 300}deg) scale(${lerp(1, 0.12, t)})` }; });
    c.animate(frames, { duration: 750, easing: "cubic-bezier(.45,0,.7,1)" }).onfinish = () => { c.remove(); bumpCart(); };
  };
  return (
    <button className="btn dark" data-mag onClick={(e) => {
      add(pack, qty); fly(e.currentTarget.closest("article")?.querySelector<HTMLImageElement>("img[data-spin]"));
      setDone(true); clearTimeout(timer.current); timer.current = window.setTimeout(() => setDone(false), 1400);
    }}><span aria-live="polite">{done ? "Added" : "Add to cart"}</span></button>
  );
}
