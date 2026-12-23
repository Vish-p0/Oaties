import "server-only";
import { cache } from "react";
import { connected, supabase } from "./supabase";
import { demoCookies, demoInfo } from "./demo";
import type { Cookie, Info, OrderView, Shop } from "./types";

export const getShop = cache(async (): Promise<Shop> => {
  if (!connected) return { cookies: demoCookies, info: demoInfo(), demo: true };
  const db = supabase();
  const [c, i] = await Promise.all([
    db.from("cookies").select("id, slug, name, full_name, weight_g, ingredients, contains, color, image_url, status, sort, packs(id, size, price, old_price)").neq("status", "hidden").order("sort"),
    db.rpc("shop_info"),
  ]);
  if (c.error || i.error) throw new Error(`Could not load the shop: ${(c.error ?? i.error)!.message}`);
  const cookies = (c.data as Cookie[]).filter((x) => x.packs.length).map((x) => ({ ...x, packs: [...x.packs].sort((a, b) => a.size - b.size) }));
  return { cookies, info: i.data as Info, demo: false };
});

const UUID = /^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
export const getOrder = cache(async (token: string): Promise<OrderView | null> => {
  if (!connected || !UUID.test(token)) return null;
  const { data, error } = await supabase().rpc("get_order", { p_token: token });
  if (error) throw new Error(`Could not load the order: ${error.message}`);
  return data as OrderView | null;
});
