"use client";
import { supabase } from "@/lib/supabase";
import type { Cookie, OrderStatus, PayStatus } from "@/lib/types";

export type Item = { id: number; cookie_name: string; pack_size: number; unit_price: number; qty: number };
export type Order = {
  id: string; code: string; token: string; name: string; phone: string; area: string; address: string; location_url: string; note: string; day: string;
  payment_method: "bank" | "cod"; payment_status: PayStatus; status: OrderStatus; subtotal: number; per_km: number; delivery_km: number | null; delivery_fee: number | null; total: number; slip_path: string | null; created_at: string; order_items: Item[];
};
export type AdminDay = { day: string; capacity: number; cutoff: string; is_open: boolean; booked: number };
export type Settings = {
  per_km: number; areas: string[]; default_capacity: number; cutoff_dow: number; cutoff_time: string; weeks_ahead: number;
  bank_name: string; bank_branch: string; bank_account_name: string; bank_account_no: string;
};

export const today = () => new Date(Date.now() + 5.5 * 36e5).toISOString().slice(0, 10); // Sri Lanka date
const ago = (n: number) => new Date(Date.now() + 5.5 * 36e5 - n * 864e5).toISOString().slice(0, 10);

function must<T>(r: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (r.error) throw new Error(r.error.message);
  return r.data as NonNullable<T>;
}
const must0 = (r: { error: { message: string } | null }) => { if (r.error) throw new Error(r.error.message); };
const PAGE = 1000; // the most rows Supabase sends at once
async function orders(side: "gte" | "lt") {
  const out: Order[] = [], db = supabase();
  for (let i = 0; ; i += PAGE) {
    const q = db.from("orders").select("*, order_items(*)"), rows = must(await (side === "gte" ? q.gte("day", ago(30)) : q.lt("day", ago(30))).order("created_at", { ascending: false }).order("id").range(i, i + PAGE - 1)) as Order[];
    out.push(...rows);
    if (rows.length < PAGE) return out;
  }
}
/** Orders over a month old hardly change, so they're fetched once and kept until something is saved */
let old: Promise<Order[]> | null = null;
export const forgetOld = () => { old = null; };
export const packCount = (os: Order[]) => os.reduce((s, o) => s + (o.status === "cancelled" ? 0 : o.order_items.reduce((n, i) => n + i.qty, 0)), 0);

export async function loadAll() {
  const db = supabase();
  old ??= orders("lt").catch((e) => { old = null; throw e; });
  const [listed, recent, cookies, settings, past] = await Promise.all([
    db.rpc("admin_days"),
    orders("gte"),
    db.from("cookies").select("*, packs(*)").order("sort"),
    db.from("settings").select("*").eq("id", 1).single(),
    old,
  ]);
  const all = [...recent, ...past], days = must(listed) as AdminDay[], known = new Set(days.map((d) => d.day));
  // Every date with an order is listed, however long ago it was
  for (const o of all) if (o.status !== "cancelled" && !known.has(o.day)) {
    known.add(o.day);
    days.push({ day: o.day, capacity: 0, cutoff: `${o.day}T00:00:00+05:30`, is_open: false, booked: packCount(all.filter((x) => x.day === o.day)) });
  }
  return {
    days: days.sort((a, b) => (a.day < b.day ? -1 : 1)), orders: all, settings: must(settings) as Settings,
    cookies: (must(cookies) as Cookie[]).map((c) => ({ ...c, packs: [...c.packs].sort((a, b) => a.size - b.size) })),
  };
}
export type All = Awaited<ReturnType<typeof loadAll>>;

/** Updates must touch a row: a change blocked by the security rules comes back empty, not as an error */
export async function setOrder(id: string, patch: Partial<Pick<Order, "status" | "payment_status">>) {
  if (!must(await supabase().from("orders").update(patch).eq("id", id).select("id")).length) throw new Error("not saved");
}
export async function setDelivery(id: string, km: number | null, fee: number | null) { must0(await supabase().rpc("set_delivery", { p_order: id, p_km: km, p_fee: fee })); }
export async function saveDay(d: { day: string; capacity: number; cutoff: string; is_open: boolean }) {
  if (!must(await supabase().from("delivery_days").upsert(d).select("day")).length) throw new Error("not saved");
}
export async function deleteDay(day: string) { must0(await supabase().rpc("delete_day", { p_day: day })); }
export type Visits = { since: string | null; visitors: number; cart: number; ordered: number; series: Record<string, number> };
export async function visitStats(from: string, to: string, by: "day" | "week" | "month") { return must(await supabase().rpc("visit_stats", { p_from: from, p_to: to, p_by: by })) as Visits; }
export async function defaultCutoff(day: string) { return must(await supabase().rpc("default_cutoff", { d: day })) as string; }
export async function saveSettings(s: Settings) {
  if (!must(await supabase().from("settings").update(s).eq("id", 1).select("id")).length) throw new Error("not saved");
}
export async function saveCookie(p: object) { must(await supabase().rpc("save_cookie", { p })); }
export async function deleteCookie(id: string) {
  if (!must(await supabase().from("cookies").delete().eq("id", id).select("id")).length) throw new Error("not saved");
}
export async function uploadPhoto(b: Blob) {
  const db = supabase(), path = `${crypto.randomUUID()}.${b.type === "image/png" ? "png" : "webp"}`;
  const { error } = await db.storage.from("cookies").upload(path, b, { contentType: b.type, cacheControl: "31536000" });
  if (error) throw error;
  return db.storage.from("cookies").getPublicUrl(path).data.publicUrl;
}
export async function slipUrl(path: string) {
  const { data, error } = await supabase().storage.from("slips").createSignedUrl(path, 600);
  if (error) throw error;
  return data.signedUrl;
}
