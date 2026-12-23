"use client";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { Go, useShop } from "./Shop";
import { LineRow, Sums } from "./Lines";

const NAV = [["/", "Home"], ["/menu", "Menu"], ["/about", "About"]];

export function Header() {
  const path = usePathname(), { count, setOpen, bump } = useShop(), btn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!bump || !btn.current) return;
    btn.current.classList.remove("bump"); void btn.current.offsetWidth; btn.current.classList.add("bump");
  }, [bump]);
  return (
    <header>
      <Go className="logo" href="/" aria-label="Oaties home"><img src="/img/logo.webp" alt="" width={52} height={52} /></Go>
      <nav aria-label="Main">{NAV.map(([h, l]) => <Go key={h} href={h} aria-current={path === h ? "page" : undefined}>{l}</Go>)}</nav>
      <button className="cartbtn" id="cartbtn" data-mag ref={btn} onClick={() => setOpen(true)}><span>Cart</span><b aria-live="polite">{count}</b></button>
    </header>
  );
}

export function CartDrawer() {
  const { open, setOpen, lines, subtotal, info } = useShop(), box = useRef<HTMLDivElement>(null), back = useRef<Element | null>(null);
  useEffect(() => {
    const main = document.getElementById("main");
    document.body.classList.toggle("open", open);
    if (main) main.inert = open;
    if (open) {
      back.current = document.activeElement;
      box.current?.querySelector<HTMLElement>(".round")?.focus({ preventScroll: true });
    } else if (back.current instanceof HTMLElement && back.current.isConnected) { back.current.focus({ preventScroll: true }); back.current = null; }
    if (!open) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
      if (e.key !== "Tab" || !box.current) return;
      const f = [...box.current.querySelectorAll<HTMLElement>("button,a")], a = document.activeElement;
      if (e.shiftKey && a === f[0]) { e.preventDefault(); f.at(-1)!.focus(); }
      else if (!e.shiftKey && a === f.at(-1)) { e.preventDefault(); f[0].focus(); }
    };
    addEventListener("keydown", key);
    return () => { removeEventListener("keydown", key); document.body.classList.remove("open"); if (main) main.inert = false; };
  }, [open, setOpen]);
  return (
    <>
      <div className="shade" onClick={() => setOpen(false)} />
      <div className="drawer" role="dialog" aria-modal="true" aria-labelledby="dt" inert={!open} ref={box}>
        <div className="dh"><h2 id="dt">Your cart</h2><button className="round" aria-label="Close cart" onClick={() => setOpen(false)}>&times;</button></div>
        <div id="lines">
          {lines.length ? (
            <>
              {lines.map((l) => <LineRow key={l.pack.id} line={l} edit />)}
              <Sums subtotal={subtotal} perKm={info.perKm} />
              <Go className="btn dark wide" href="/checkout"><span>Go to checkout</span></Go>
            </>
          ) : (
            <div className="empty"><img src="/img/sweet_top.webp" alt="" /><p>No cookies in here yet.</p><Go className="btn dark" href="/menu"><span>See the menu</span></Go></div>
          )}
        </div>
      </div>
    </>
  );
}

export const Word = ({ className = "" }) => <div className={`word ${className}`} aria-hidden="true">{[..."Oaties"].map((l, i) => <span key={i}>{l}</span>)}</div>;

export function Footer() {
  return (
    <footer>
      <Word />
      <div className="foot">
        <p>Homemade wholesome cookies, Gampaha, Sri Lanka</p>
        <p><Go href="/menu">Menu</Go><Go href="/about">About</Go><Go href="/find-order">Find my order</Go><a href="https://www.instagram.com/oatieslk">Instagram</a></p>
      </div>
    </footer>
  );
}
