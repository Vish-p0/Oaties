"use client";
import { useCallback, useEffect, useState } from "react";
import { connected, supabase } from "@/lib/supabase";
import Cookies from "./Cookies";
import { loadAll, type All } from "./data";
import Dates from "./Dates";
import Orders from "./Orders";
import Setup from "./Setup";

const TABS = ["Orders", "Dates", "Cookies", "Settings"] as const;
type Who = "checking" | "out" | "stranger" | "admin";
export type Run = (job: () => Promise<unknown>, done?: string) => Promise<boolean>;

export default function Admin() {
  const [who, setWho] = useState<Who>("checking"), [tab, setTab] = useState<(typeof TABS)[number]>("Orders");
  const [all, setAll] = useState<All | null>(null), [fail, setFail] = useState(false), [toast, setToast] = useState<{ text: string; bad?: boolean } | null>(null);

  const load = useCallback(async () => { try { setAll(await loadAll()); setFail(false); } catch (e) { console.error(e); setFail(true); } }, []);
  const check = useCallback(async () => {
    const db = supabase(), { data } = await db.auth.getSession();
    if (!data.session) return setWho("out");
    const { data: ok, error } = await db.rpc("is_admin");
    if (error) { setFail(true); return; }
    setWho(ok ? "admin" : "stranger");
  }, []);

  useEffect(() => {
    if (!connected) return;
    check();
    // Don't call Supabase inside this callback: it holds the sign-in lock
    const { data } = supabase().auth.onAuthStateChange((e) => { if (e === "SIGNED_OUT") { setWho("out"); setAll(null); } });
    return () => data.subscription.unsubscribe();
  }, [check]);

  // Fresh orders: straight away through Supabase, plus each time the page is reopened and every minute
  useEffect(() => {
    if (who !== "admin") return;
    load();
    const db = supabase(), look = () => { if (!document.hidden) load(); };
    const live = db.channel("orders").on("postgres_changes", { event: "*", schema: "public", table: "orders" }, () => setTimeout(load, 400)).subscribe();
    const id = setInterval(look, 60000);
    document.addEventListener("visibilitychange", look);
    return () => { db.removeChannel(live); clearInterval(id); document.removeEventListener("visibilitychange", look); };
  }, [who, load]);

  useEffect(() => { if (!toast) return; const id = setTimeout(() => setToast(null), toast.bad ? 6000 : 2500); return () => clearTimeout(id); }, [toast]);

  const run: Run = async (job, done) => {
    try { await job(); await load(); if (done) setToast({ text: done }); return true; }
    catch (e) { console.error(e); setToast({ text: "That wasn't saved. Check your connection and try again.", bad: true }); load(); return false; }
  };

  if (!connected) return <Card title="Almost there"><p>Add the Supabase details to <b>.env.local</b>, then restart the site.</p></Card>;
  if (who === "out") return <Login onIn={check} />;
  if (who === "stranger") return <Card title="No access"><p>This account isn&apos;t set up to manage orders.</p><button className="btn dark" onClick={() => supabase().auth.signOut()}><span>Sign out</span></button></Card>;
  if (fail && !all) return <Card title="Orders didn't load"><p>Check your connection and try again.</p><button className="btn dark" onClick={() => { setFail(false); if (who === "admin") load(); else check(); }}><span>Try again</span></button></Card>;
  if (who === "checking" || !all) return <Card title="Loading orders" />;

  return (
    <>
      <header className="ahead"><img src="/img/logo.webp" alt="" width={44} height={44} /><h1>{tab}</h1><a href="/" target="_blank">See shop</a></header>
      {fail && <p className="stale" role="status">Can&apos;t reach the shop right now. You may be seeing older orders.</p>}
      <main className="abody">
        {tab === "Orders" && <Orders all={all} run={run} />}
        {tab === "Dates" && <Dates all={all} run={run} />}
        {tab === "Cookies" && <Cookies all={all} run={run} />}
        {tab === "Settings" && <Setup all={all} run={run} />}
      </main>
      <nav className="atabs" aria-label="Admin">{TABS.map((t) => <button key={t} aria-current={t === tab ? "page" : undefined} onClick={() => { setTab(t); scrollTo(0, 0); }}>{t}</button>)}</nav>
      <div className="toastbox" aria-live="polite">{toast && <p className={toast.bad ? "toast bad" : "toast"}>{toast.text}</p>}</div>
    </>
  );
}

const Card = ({ title, children }: { title: string; children?: React.ReactNode }) => <main className="acard"><img src="/img/logo.webp" alt="Oaties" width={110} height={110} /><h1>{title}</h1>{children}</main>;

function Login({ onIn }: { onIn: () => void }) {
  const [msg, setMsg] = useState(""), [busy, setBusy] = useState(false);
  return (
    <Card title="Sign in">
      <form onSubmit={async (e) => {
        e.preventDefault();
        const d = new FormData(e.currentTarget);
        setBusy(true); setMsg("");
        const { error } = await supabase().auth.signInWithPassword({ email: String(d.get("email")).trim(), password: String(d.get("password")) });
        setBusy(false);
        if (error) setMsg(error.status === 400 ? "That email and password don't match." : "We couldn't sign you in. Try again in a minute."); else onIn();
      }}>
        <label htmlFor="email">Email</label><input id="email" name="email" type="email" autoComplete="username" required />
        <label htmlFor="password">Password</label><input id="password" name="password" type="password" autoComplete="current-password" required />
        <p className="err" role="alert">{msg}</p>
        <button className="btn dark wide"><span>{busy ? "Signing in" : "Sign in"}</span></button>
      </form>
    </Card>
  );
}
