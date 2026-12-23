"use client";
import { useRef } from "react";
import { useFrame } from "./motion";

export default function SpinLogo() {
  const el = useRef<HTMLImageElement>(null);
  useFrame(({ vh, still }) => {
    const r = el.current?.getBoundingClientRect();
    if (r && !still && r.top < vh && r.bottom > 0) el.current!.style.transform = `rotate(${(r.top / vh - 0.4) * 26}deg)`;
  });
  return <img ref={el} src="/img/logo.webp" alt="Oaties, wholesome cookies by Anavi" width={420} height={420} loading="lazy" />;
}
