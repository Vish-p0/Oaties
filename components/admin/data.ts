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
export async function loadAll() {
  const db = supabase();
  const [days, orders, cookies, settings] = await Promise.all([
    db.rpc("admin_days"),
    db.from("orders").select("*, order_items(*)").gte("day", ago(14)).order("created_at", { ascending: false }).limit(1000),
    db.from("cookies").select("*, packs(*)").order("sort"),
    db.from("settings").select("*").eq("id", 1).single(),
  ]);
  return {
    days: must(days) as AdminDay[], orders: must(orders) as Order[], settings: must(settings) as Settings,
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
