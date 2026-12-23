export type Pack = { id: string; size: number; price: number; old_price: number | null };
export type Cookie = {
  id: string; slug: string; name: string; full_name: string; weight_g: number;
  ingredients: string; contains: string; color: string; image_url: string;
  status: "live" | "sold_out" | "hidden"; sort: number; packs: Pack[];
};
export type Day = { day: string; left: number; cutoff: string };
export type Info = { perKm: number; areas: string[]; cutoffDow: number; cutoffTime: string; days: Day[] };
export type Shop = { cookies: Cookie[]; info: Info; demo: boolean };

export type OrderStatus = "received" | "confirmed" | "baking" | "on_the_way" | "delivered" | "cancelled";
export type PayStatus = "unpaid" | "slip_sent" | "paid";
export type OrderView = {
  code: string; name: string; day: string; area: string; pay: "bank" | "cod"; paid: PayStatus; status: OrderStatus;
  subtotal: number; fee: number | null; km: number | null; perKm: number; total: number;
  items: { name: string; size: number; price: number; qty: number }[];
  bank: { name: string; branch: string; holder: string; number: string } | null;
};
