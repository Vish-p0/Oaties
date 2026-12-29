"use client";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ComponentProps, type MouseEvent } from "react";
import type { Cookie, Pack, Shop } from "@/lib/types";
import { visit } from "@/lib/visits";
import { reduced } from "./motion";

export type Line = { cookie: Cookie; pack: Pack; qty: number };
type Saved = { id: string; qty: number };
type Ctx = Shop & {
  lines: Line[]; ready: boolean; count: number; subtotal: number;
  add: (pack: string, qty: number) => void; setQty: (pack: string, qty: number) => void; clear: () => void;
  open: boolean; setOpen: (v: boolean) => void; go: (href: string) => void; bump: number; bumpCart: () => void;
};
const C = createContext<Ctx | null>(null);
export const useShop = () => useContext(C)!;
const KEY = "oaties-cart", MAX = 20;

export function ShopProvider({ shop, children }: { shop: Shop; children: React.ReactNode }) {
  const [cart, setCart] = useState<Saved[]>([]);
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState(false);
  const [bump, setBump] = useState(0);
  const router = useRouter(), path = usePathname();
  const wipe = useRef<HTMLDivElement>(null), covering = useRef(0);

  useEffect(() => {
    try {
      const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
      if (Array.isArray(v)) setCart(v.filter((l) => typeof l?.id === "string" && Number.isInteger(l.qty) && l.qty > 0 && l.qty <= MAX));
    } catch {}
    setReady(true); visit(1);
  }, []);
  useEffect(() => { if (ready) try { localStorage.setItem(KEY, JSON.stringify(cart)); } catch {} }, [cart, ready]);

  // Packs that were removed or sold out since the last visit drop out by themselves
  const lines = useMemo(() => cart.flatMap((l) => {
    for (const cookie of shop.cookies) {
      const pack = cookie.packs.find((p) => p.id === l.id);
      if (pack) return cookie.status === "live" ? [{ cookie, pack, qty: l.qty }] : [];
    }
    return [];
  }), [cart, shop.cookies]);

  const add = useCallback((id: string, qty: number) => {
    visit(2);
    setCart((c) => (c.some((l) => l.id === id) ? c.map((l) => (l.id === id ? { ...l, qty: Math.min(MAX, l.qty + qty) } : l)) : [...c, { id, qty }]));
  }, []);
  const setQty = useCallback((id: string, qty: number) => setCart((c) => (qty < 1 ? c.filter((l) => l.id !== id) : c.map((l) => (l.id === id ? { ...l, qty: Math.min(MAX, qty) } : l)))), []);
  const clear = useCallback(() => setCart([]), []);
  const bumpCart = useCallback(() => setBump((n) => n + 1), []);

  // A wheat-coloured sheet slides over while the next page loads
  const uncover = useCallback(() => {
    if (!covering.current) return;
    clearTimeout(covering.current); covering.current = 0;
    wipe.current?.animate([{ transform: "none" }, { transform: "translateY(-101%)" }], { duration: 560, easing: "cubic-bezier(.7,0,.2,1)", fill: "forwards" });
  }, []);
  const go = useCallback((href: string) => {
    setOpen(false);
    const to = href.split("#")[0] || "/";
    if (to === path || reduced() || !wipe.current || covering.current) { router.push(href); return; }
    router.prefetch(to);
    covering.current = window.setTimeout(uncover, 6000);
    wipe.current.animate([{ transform: "translateY(101%)" }, { transform: "none" }], { duration: 420, easing: "cubic-bezier(.7,0,.2,1)", fill: "forwards" }).finished.then(() => router.push(href), () => router.push(href));
  }, [path, router, uncover]);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    setOpen(false); uncover();
    document.getElementById("main")?.focus({ preventScroll: true });
  }, [path, uncover]);

  const value: Ctx = { ...shop, lines, ready, count: lines.reduce((s, l) => s + l.qty, 0), subtotal: lines.reduce((s, l) => s + l.qty * l.pack.price, 0), add, setQty, clear, open, setOpen, go, bump, bumpCart };
  return <C.Provider value={value}>{children}<div className="wipe" ref={wipe} aria-hidden="true" /></C.Provider>;
}

/** A normal link that plays the page transition. New-tab clicks behave as usual. */
export function Go({ href, onClick, ...rest }: ComponentProps<typeof Link> & { href: string }) {
  const { go } = useShop();
  return <Link {...rest} href={href} onClick={(e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return;
    e.preventDefault(); go(href);
  }} />;
}
