"use client";
import { useEffect, useRef } from "react";
import { ART } from "@/lib/art";
import { dayLabel } from "@/lib/format";
import { clamp, useFrame } from "./motion";
import { Word } from "./Chrome";
import { Go, useShop } from "./Shop";

export default function Hero() {
  const { cookies, info } = useShop();
  const root = useRef<HTMLDivElement>(null), lane = useRef<HTMLDivElement>(null), m = useRef({ w: 0, step: 0, off: 0 });
  // Enough riders to fill a wide screen and loop without a gap
  const riders = cookies.length ? Array.from({ length: Math.ceil(8 / cookies.length) * cookies.length }, (_, i) => cookies[i % cookies.length]) : [];
  const next = info.days.find((d) => d.left > 0);

  useEffect(() => {
    const measure = () => {
      if (!root.current || !lane.current) return;
      const H = root.current.clientHeight, narrow = innerWidth < 821;
      const w = Math.min(innerWidth * (narrow ? 0.86 : 0.4), H * (narrow ? 0.5 : 0.62));
      lane.current.style.setProperty("--cw", w + "px");
      m.current.w = w; m.current.step = w * (narrow ? 1.12 : 1.16);
    };
    measure();
    addEventListener("resize", measure);
    return () => removeEventListener("resize", measure);
  }, []);

  useFrame(({ t, dt, vh, sy, vel, mx, my, still }) => {
    if (sy > vh * 1.2 || !lane.current || !root.current) return;
    const { w, step } = m.current, els = lane.current.children, span = step * els.length, k = clamp(sy / vh);
    if (!still) m.current.off += dt * 0.045 * (w / 420 + 0.35) + Math.abs(vel) * 0.5;
    for (let i = 0; i < els.length; i++) {
      const x = ((((i * step - m.current.off + step * 0.35) % span) + span) % span) - step, c = (x + w / 2) / innerWidth - 0.5;
      (els[i] as HTMLElement).style.transform = `translate3d(${x}px,${(still ? 0 : Math.sin(t / 1400 + i * 1.7) * 9) + my * 12}px,0) rotate(${-27 + c * 26 + (still ? 0 : Math.sin(t / 2100 + i) * 3)}deg) scale(${1 + k * 0.16})`;
    }
    if (still) return;
    root.current.querySelectorAll<HTMLElement>(".top span").forEach((s, i) => { s.style.transform = `translate3d(${mx * -8}px,${k * -(30 + i * 16)}px,0)`; });
    root.current.querySelectorAll<HTMLElement>(".bot span").forEach((s, i) => { s.style.transform = `translate3d(${mx * 8}px,${k * (20 + (5 - i) * 16)}px,0)`; });
  });

  return (
    <div className="hero" ref={root}>
      <h1 className="sr">Oaties, homemade wholesome cookies from Gampaha</h1>
      <Word className="top" />
      <div className="lane" ref={lane}>
        {riders.map((c, i) => (
          <Go key={i} href={`/menu#c-${c.slug}`} draggable={false} {...(i < cookies.length ? { "aria-label": c.full_name } : { tabIndex: -1, "aria-hidden": true })}>
            <img className={ART[c.slug] ? "" : "flat"} src={ART[c.slug] ? `/img/${c.slug}_top.webp` : c.image_url || "/img/logo.webp"} alt="" draggable={false} />
          </Go>
        ))}
      </div>
      <Word className="bot" />
      <div className="strip">
        <p>Baked at home in Gampaha.<br />Delivered on weekends.</p>
        <p className="next">{next ? <>Next delivery<br /><b>{dayLabel(next.day)}</b></> : <>Next dates<br /><b>Coming soon</b></>}</p>
        <Go className="btn gold" href="/menu" data-mag><span>Order cookies</span></Go>
      </div>
    </div>
  );
}
