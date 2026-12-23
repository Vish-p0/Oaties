"use client";
import { useEffect, useRef } from "react";

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
export const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** What every animation gets each frame. `still` means the visitor asked for less motion. */
export type Frame = { t: number; dt: number; vh: number; sy: number; vel: number; mx: number; my: number; still: boolean };

const subs = new Set<(f: Frame) => void>();
const s = { last: 0, sy: 0, vel: 0, mx: 0, my: 0, tx: 0, ty: 0, raf: 0 };

function onMove(e: PointerEvent) {
  if (e.pointerType !== "mouse") return;
  s.tx = (e.clientX / innerWidth) * 2 - 1;
  s.ty = (e.clientY / innerHeight) * 2 - 1;
}
let mq: MediaQueryList | null = null;
function loop(t: number) {
  const dt = Math.min(50, t - s.last || 16), sy = scrollY;
  s.last = t;
  s.vel = lerp(s.vel, sy - s.sy, 0.15);
  s.sy = sy;
  s.mx = lerp(s.mx, s.tx, 0.07);
  s.my = lerp(s.my, s.ty, 0.07);
  const f = { t, dt, vh: innerHeight, sy, vel: s.vel, mx: s.mx, my: s.my, still: mq!.matches };
  subs.forEach((cb) => cb(f));
  s.raf = requestAnimationFrame(loop);
}

/** One shared frame loop for the whole site; it stops when nothing is using it. */
export function useFrame(cb: (f: Frame) => void) {
  const ref = useRef(cb);
  useEffect(() => { ref.current = cb; });
  useEffect(() => {
    const run = (f: Frame) => ref.current(f);
    if (!subs.size) {
      mq ??= matchMedia("(prefers-reduced-motion: reduce)");
      s.sy = scrollY;
      addEventListener("pointermove", onMove, { passive: true });
      s.raf = requestAnimationFrame(loop);
    }
    subs.add(run);
    return () => {
      subs.delete(run);
      if (!subs.size) { cancelAnimationFrame(s.raf); removeEventListener("pointermove", onMove); }
    };
  }, []);
}
