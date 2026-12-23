"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { ART } from "@/lib/art";
import { clamp, ease, lerp, reduced, useFrame } from "./motion";
import { useShop } from "./Shop";

type Part = { img: string; label?: string; cls: string; x: number; y: number; r?: number; z: number; k: number; top?: boolean };

function layout(slug: string) {
  const { show } = ART[slug], n = show.length, rows = (n - (n % 2)) / 2;
  const mid = n % 2 ? show.find((x) => x[1] === "Honey" || x[1] === "Dark chocolate") : undefined;
  const parts: Part[] = [{ img: `${slug}_base`, cls: "ck", x: 0, y: 0.315, z: 0.2, k: 1 }];
  // Labelled ingredients run down both sides
  show.filter((x) => x !== mid).forEach(([img, label], j) => {
    const row = j >> 1, right = j % 2;
    parts.push({ img, label, cls: "it", x: right ? 0.74 : -0.74, y: (rows === 1 ? 0 : lerp(-0.31, 0.27, row / (rows - 1))) + (right ? 0.03 : -0.01), r: (right ? 12 : -12) + (row % 2 ? 8 : -6), z: 1 + ((j * 7) % 3) * 0.35, k: 1 });
  });
  if (mid) parts.push({ img: mid[0], label: mid[1], cls: "it", x: 0, y: -0.015, r: 6, z: 1.3, k: 0.9 });
  // Loose pieces fall through the middle
  const pool = show.flatMap(([i]) => (/oat|choc/.test(i) ? [i, i.slice(0, -1) + 1, i.slice(0, -1) + 2] : /seed|almond|cran/.test(i) ? [i] : []));
  const spots = [[-0.3, -0.045], [0.29, -0.06], [-0.23, 0.1], [0.25, 0.085], [-0.02, -0.07], [0.03, 0.06], [-0.13, 0.02]];
  spots.slice(0, mid ? 4 : 7).forEach(([x, y], j) => parts.push({ img: pool[j % pool.length], cls: "it bit", x, y: mid && y > 0 ? y + 0.035 : y, r: 47 * j - 80, z: 0.6 + (j % 3) * 0.4, k: 0.42 + (j % 3) * 0.07 }));
  parts.push({ img: `${slug}_top`, cls: "ck cap", x: 0, y: -0.3, z: 1.4, k: 1, top: true });
  return { parts, rows };
}

export default function Apart() {
  const { cookies } = useShop();
  const list = cookies.filter((c) => ART[c.slug]);
  const [cur, setCur] = useState(() => (list.find((c) => c.slug === "granola") ?? list[0])?.slug);
  const { parts, rows } = useMemo(() => (cur ? layout(cur) : { parts: [], rows: 1 }), [cur]);
  const root = useRef<HTMLDivElement>(null), stage = useRef<HTMLDivElement>(null), m = useRef({ W: 0, H: 0, C: 0, pop: 1 });

  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const measure = () => {
      const W = el.clientWidth, H = el.clientHeight, C = Math.min(W * 0.54, H * 0.45, 470);
      Object.assign(m.current, { W, H, C });
      el.style.setProperty("--c", C + "px");
      el.style.setProperty("--s", Math.min(W * 0.19, H * (rows > 3 ? 0.115 : 0.15), 150) + "px");
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [rows]);

  useFrame(({ t, vh, mx, my, still }) => {
    const box = root.current, st = stage.current, g = m.current;
    if (!box || !st) return;
    const r = box.getBoundingClientRect();
    if (r.top > vh || r.bottom < 0) return;
    g.pop = lerp(g.pop, 1, 0.09);
    const p = still ? 1 : clamp((-(r.top - 68 - vh * 0.12) / (r.height - vh)) * 1.28), e = ease(p) * (still ? 1 : lerp(0.25, 1, g.pop));
    const half = Math.min(g.W, 900) / 2, nar = clamp((g.W - 380) / 420);
    parts.forEach((q, i) => {
      const el = st.children[i] as HTMLElement | undefined;
      if (!el) return;
      const bob = still ? 0 : Math.sin(t / 1300 + i * 1.3) * 5 * e * q.z;
      if (q.r === undefined) {
        el.style.transform = `translate3d(${mx * q.z * 14 * e * nar}px,${lerp(q.top ? 0 : g.C * 0.1, q.y * g.H, e) + bob * 0.7 + g.H * 0.02}px,0) rotate(${lerp(-10, q.top ? -3 : 2, e)}deg)`;
        return;
      }
      const ee = clamp(e * 1.15 - (q.k < 1 ? 0.15 : 0)), label = el.children[1] as HTMLElement | undefined;
      el.style.transform = `translate3d(${q.x * half * lerp(0.12, 1, ee) + mx * q.z * 20 * e * nar}px,${lerp(g.C * 0.05, q.y * g.H, ee) + bob + my * q.z * 8 * e}px,0) scale(${lerp(0.15, 1, ee) * q.k})`;
      (el.children[0] as HTMLElement).style.transform = `rotate(${q.r + (1 - ee) * 220 * (i % 2 ? 1 : -1)}deg)`;
      if (label) label.style.opacity = String(clamp((ee - 0.72) * 5));
    });
  });

  if (!cur) return null;
  const c = list.find((x) => x.slug === cur)!;
  return (
    <div className="apart" ref={root}>
      <div className="pin">
        <svg className="wave" viewBox="0 0 1440 90" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0H1440V34C1290 88 1130 78 960 46S620 -6 430 38 130 92 0 52Z" /></svg>
        <div className="say">
          <h2>Take one apart</h2>
          <div className="tabs" role="group" aria-label="Choose a cookie">
            {list.map((x) => <button key={x.slug} aria-pressed={x.slug === cur} onClick={() => { m.current.pop = reduced() ? 1 : 0; setCur(x.slug); }}>{x.name}</button>)}
          </div>
          <p aria-live="polite">{ART[cur].also}</p>
        </div>
        <div className="stage" ref={stage}>
          {parts.map((q, i) => (
            <div key={cur + i} className={q.cls}><img src={`/img/${q.img}.webp`} alt={q.top ? `${c.full_name}, split open to show its ingredients` : ""} />{q.label && <span>{q.label}</span>}</div>
          ))}
        </div>
      </div>
    </div>
  );
}
