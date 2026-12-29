"use client";
import { useEffect, useRef, useState } from "react";
import type { Cookie } from "@/lib/types";
import { flyToCart } from "./flyToCart";
import { useShop } from "./Shop";

export default function AddButton({ cookie, pack }: { cookie: Cookie; pack: string }) {
  const { add, bumpCart } = useShop(), [done, setDone] = useState(false), timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  if (cookie.status !== "live") return <p className="soldout">Sold out for now</p>;
  return (
    <button className="btn dark" onClick={(e) => {
      const img = e.currentTarget.closest("article")?.querySelector<HTMLImageElement>("img[data-spin]");
      add(pack, 1);
      if (img) flyToCart(img.src, img.getBoundingClientRect(), bumpCart); else bumpCart();
      setDone(true); clearTimeout(timer.current); timer.current = window.setTimeout(() => setDone(false), 1400);
    }}><span aria-live="polite">{done ? "Added" : "Add to cart"}</span></button>
  );
}
