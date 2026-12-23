"use server";
import { after } from "next/server";
import { connected, supabase } from "./supabase";
import { alertBaker } from "./email";
import { getOrder } from "./data";
import { dayLabel, rs } from "./format";

export type Field = "day" | "name" | "phone" | "area" | "address" | "location" | "cart" | "form";
export type OrderInput = { name: string; phone: string; area: string; address: string; location: string; note: string; day: string; pay: "bank" | "cod"; items: { pack: string; qty: number }[] };

const PROBLEMS: Record<string, [Field, string]> = {
  BAD_NAME: ["name", "Enter your name."],
  BAD_PHONE: ["phone", "Enter a Sri Lankan phone number, like 077 123 4567."],
  BAD_AREA: ["area", "Choose one of the areas in the list."],
  BAD_ADDRESS: ["address", "Enter the full address to deliver to."],
  BAD_LOCATION: ["location", "Use your current location or paste a Google Maps link."],
  DAY_CLOSED: ["day", "Orders for that day have just closed. Choose another day."],
  DAY_FULL: ["day", "There aren't enough packs left on that day. Choose another day or order fewer packs."],
  ITEM_GONE: ["cart", "One of your cookies has just sold out or changed. Check your cart and try again."],
  EMPTY_CART: ["cart", "Your cart is empty."],
  BAD_QTY: ["cart", "You can order up to 20 packs of each kind."],
  TOO_MANY: ["form", "This phone number already has 5 orders today. Message @oatieslk on Instagram to order more."],
};

export async function placeOrder(input: OrderInput): Promise<{ token: string } | { field: Field; message: string }> {
  if (!connected) return { field: "form", message: "Ordering isn't connected yet. Add the Supabase details to .env.local." };
  const { data, error } = await supabase().rpc("place_order", { p: input });
  if (error) {
    const p = PROBLEMS[error.message];
    if (p) return { field: p[0], message: p[1] };
    console.error("place_order failed:", error);
    return { field: "form", message: "Your order wasn't placed because something went wrong. Try again in a minute." };
  }
  const o = data as { token: string; code: string; total: number };
  after(async () => {
    const v = await getOrder(o.token).catch(() => null);
    if (!v) return;
    await alertBaker(`New order ${v.code} for ${dayLabel(v.day)}, ${rs(v.total)}`, [
      `${v.name} in ${v.area} ordered for ${dayLabel(v.day, "long")}.`,
      ...v.items.map((i) => `${i.qty} x ${i.name}, pack of ${i.size}`),
      `Cookies ${rs(v.subtotal)}, ${v.pay === "bank" ? "paying by bank transfer" : "cash on delivery"}.`,
      `Location: ${input.location}`,
      `Next: check the distance, enter the km on the order, then send ${v.name.split(" ")[0]} the delivery charge on WhatsApp.`,
    ]);
  });
  return { token: o.token };
}

export async function attachSlip(token: string, path: string): Promise<boolean> {
  if (!connected) return false;
  const { data, error } = await supabase().rpc("attach_slip", { p_token: token, p_path: path });
  if (error || !data) return false;
  after(async () => {
    const v = await getOrder(token).catch(() => null);
    if (v) await alertBaker(`Slip added for ${v.code}, ${rs(v.subtotal)}`, [`${v.name} uploaded a transfer slip for ${rs(v.subtotal)}, the price of the cookies.`, "Check the money is in your account before you mark it as paid."]);
  });
  return true;
}

export async function findOrder(code: string, phone: string): Promise<string | null> {
  if (!connected) return null;
  const { data, error } = await supabase().rpc("find_order", { p_code: code.slice(0, 20), p_phone: phone.slice(0, 20) });
  if (error) throw new Error("Lookup failed");
  return data as string | null;
}
