"use client";
import { useEffect } from "react";

/** Buttons marked data-mag lean towards a nearby mouse. Touch screens and reduced motion are left alone. */
export default function Magnetic() {
  useEffect(() => {
    if (!matchMedia("(hover:hover) and (pointer:fine)").matches) return;
    const off = new WeakMap<HTMLElement, [number, number]>();
    const move = (e: PointerEvent) => {
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      document.querySelectorAll<HTMLElement>("[data-mag]").forEach((b) => {
        const r = b.getBoundingClientRect(), [ox, oy] = off.get(b) ?? [0, 0];
        if (!r.width || r.bottom < -60 || r.top > innerHeight + 60) return;
        const dx = e.clientX - (r.left - ox + r.width / 2), dy = e.clientY - (r.top - oy + r.height / 2);
        const near = Math.abs(dx) < r.width / 2 + 34 && Math.abs(dy) < r.height / 2 + 34;
        if (!near && !ox && !oy) return;
        const x = near ? dx * 0.28 : 0, y = near ? dy * 0.38 : 0, label = b.querySelector<HTMLElement>("span");
        off.set(b, [x, y]);
        b.style.transform = near ? `translate(${x}px,${y}px)` : "";
        if (label) label.style.transform = near ? `translate(${x * 0.35}px,${y * 0.35}px)` : "";
      });
    };
    document.addEventListener("pointermove", move, { passive: true });
    return () => document.removeEventListener("pointermove", move);
  }, []);
  return null;
}
