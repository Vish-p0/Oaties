"use client";
import { useRef } from "react";
import type { Cookie } from "@/lib/types";
import { ART } from "@/lib/art";
import { clamp, lerp, reduced, useFrame } from "./motion";

/** Leans towards the mouse, and moves its cookie and loose pieces at different depths while scrolling. */
export default function Tilt({ children, ...rest }: React.HTMLAttributes<HTMLElement>) {
  const el = useRef<HTMLElement>(null), p = useRef({ x: 0, y: 0, tx: 0, ty: 0 });
  useFrame(({ t, vh, still }) => {
    const e = el.current, v = p.current;
    if (!e) return;
    const r = e.getBoundingClientRect();
    if (r.top > vh + 80 || r.bottom < -80) return;
    const s = still ? 0 : clamp((r.top + r.height / 2 - vh / 2) / vh, -1, 1);
    v.x = lerp(v.x, v.tx, 0.1); v.y = lerp(v.y, v.ty, 0.1);
    const spin = e.querySelector<HTMLElement>("[data-spin]");
    if (spin) spin.style.transform = `translate3d(${v.x * 14}px,${s * -34 + v.y * 12}px,60px) rotate(${s * 55 + v.x * 6}deg)`;
    e.querySelectorAll<HTMLElement>(".pb").forEach((b, i) => {
      const z = Number(b.dataset.z);
      b.style.transform = `translate3d(${v.x * 20 * z}px,${s * 70 * z + v.y * 16 * z + (still ? 0 : Math.sin(t / 1200 + i * 2) * 5)}px,${70 + z * 30}px) rotate(${s * 70 * (i % 2 ? 1 : -1) + v.x * 10}deg)`;
    });
  });
  const lean = (x: number, y: number) => {
    p.current.tx = x; p.current.ty = y;
    const inner = el.current?.querySelector<HTMLElement>(".in");
    if (inner) inner.style.transform = x || y ? `rotateY(${x * 7}deg) rotateX(${-y * 6}deg)` : "";
  };
  return (
    <article {...rest} ref={el} onPointerLeave={() => lean(0, 0)} onPointerMove={(e) => {
      if (e.pointerType !== "mouse" || reduced()) return;
      const r = e.currentTarget.getBoundingClientRect();
      lean(((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1);
    }}>{children}</article>
  );
}

export const VName = ({ name }: { name: string }) => (
  <div className="vname" style={{ "--n": Math.max(4.1, name.length * 0.6) } as React.CSSProperties} aria-hidden="true"><span>{name}</span></div>
);
export const Bits = ({ cookie }: { cookie: Cookie }) => (
  <>{ART[cookie.slug]?.bits.map(([img, x, y, w, z], i) => <img key={i} className="pb" data-z={z} src={`/img/${img}.webp`} alt="" style={{ left: `${x}%`, top: `${y}%`, "--w": `${w}%` } as React.CSSProperties} />)}</>
);
