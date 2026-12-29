"use client";
import { useEffect, useRef } from "react";

export const Icon = ({ d }: { d: string }) => <svg className="ic" viewBox="0 0 20 20" aria-hidden="true"><path d={d} /></svg>;

/** A popup. On phones it slides up from the bottom, unless it's a small question. */
export default function Box({ title, sub, small, foot, onClose, children }: { title: string; sub: string; small?: boolean; foot?: React.ReactNode; onClose: () => void; children: React.ReactNode }) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const root = document.documentElement;
    if (!box.current!.open) box.current!.showModal();
    root.style.overflow = "hidden";
    return () => { root.style.overflow = ""; };
  }, []);
  return (
    <dialog ref={box} className={small ? "abox" : "abox sheet"} aria-label={title} onClose={(e) => { if (e.target === e.currentTarget) onClose(); }} onClick={(e) => { if (e.target === e.currentTarget) box.current?.close(); }}>
      <div className="bhead"><h2>{title}</h2><p>{sub}</p><button className="bx" aria-label="Close" onClick={() => box.current?.close()}><Icon d="m5 5 10 10M15 5 5 15" /></button></div>
      <div className="bbody">{children}</div>
      {foot && <div className="bfoot">{foot}</div>}
    </dialog>
  );
}
