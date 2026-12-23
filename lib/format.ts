export const rs = (n: number) => "Rs. " + n.toLocaleString("en-US");

/** "2026-12-26" becomes "Sat 26 Dec" */
export const dayLabel = (d: string, weekday: "short" | "long" = "short") =>
  new Date(d + "T00:00:00Z").toLocaleDateString("en-GB", { weekday, day: "numeric", month: "short", timeZone: "UTC" }).replace(",", "");

export const DOW = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** "20:00" becomes "8pm" */
export const clock = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return `${h % 12 || 12}${m ? ":" + String(m).padStart(2, "0") : ""}${h < 12 ? "am" : "pm"}`;
};

export const plural = (n: number, one: string, many = one + "s") => `${n} ${n === 1 ? one : many}`;
export const eachPrice = (c: { packs: { size: number; price: number }[] }) => Math.round(Math.min(...c.packs.map((p) => p.price / p.size)));
