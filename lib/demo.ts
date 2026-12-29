import type { Cookie, Info } from "./types";

// Shown only while Supabase isn't connected, so the design can be run on its own.
const c = (slug: string, name: string, full_name: string, weight_g: number, color: string, contains: string, ingredients: string, packs: [number, number, number | null][], sort: number): Cookie =>
  ({ id: slug, slug, name, full_name, weight_g, color, contains, ingredients, image_url: `/img/${slug}.webp`, status: "live", sort, packs: packs.map(([size, price, old_price]) => ({ id: `${slug}-${size}`, size, price, old_price })) });

export const demoCookies: Cookie[] = [
  c("simply", "Simply", "Simply Oaties", 57, "#ecbd58", "Gluten, oats and milk", "Rolled oats, flour, brown sugar, white sugar, dark chocolate chips, butter, Astra margarine", [[5, 1500, 1750]], 10),
  c("homely", "Homely", "Homely Oaties", 50, "#fdf6e2", "Gluten, oats and milk", "Rolled oats, flour, brown sugar, white sugar, banana, cinnamon, dark chocolate chips, butter, Astra margarine", [[5, 1650, 1900]], 20),
  c("granola", "Granola", "Granola Oaties", 60, "#e08a3a", "Almonds, peanuts, oats and milk", "Rolled oats, oat flour, flax seeds, pumpkin seeds, almonds, Ajwa dates, dried cranberries, honey, banana, butter, peanut butter, cinnamon, salt", [[3, 1500, 1650], [5, 2500, null]], 30),
  c("sweet", "Sweet Escape", "Oaties Sweet Escape", 30, "#f8e0a4", "Gluten and milk", "Flour, brown sugar, white sugar, dark chocolate chips, butter, Astra margarine", [[5, 1250, 1400]], 40),
];

export function demoInfo(): Info {
  const days: Info["days"] = [];
  for (let i = 1; days.length < 4; i++) {
    const d = new Date(Date.now() + 5.5 * 36e5 + i * 864e5);
    if (d.getUTCDay() % 6 === 0) days.push({ day: d.toISOString().slice(0, 10), left: 20, cutoff: new Date(Date.parse(d.toISOString().slice(0, 10) + "T14:30:00Z") - (d.getUTCDay() === 6 ? 2 : 3) * 864e5).toISOString() });
  }
  return { perKm: 20, areas: ["Colombo", "Gampaha"], cutoffDow: 4, cutoffTime: "20:00", days };
}
