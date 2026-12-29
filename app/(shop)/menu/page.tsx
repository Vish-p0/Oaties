import type { Metadata } from "next";
import MenuGrid from "@/components/MenuGrid";
import { getShop } from "@/lib/data";
import { dayLabel } from "@/lib/format";

export const metadata: Metadata = { title: "Menu" };

export default async function Menu() {
  const { info } = await getShop(), next = info.days.find((d) => d.left > 0);
  return (
    <div className="menu">
      <div className="menuhead"><h1>The cookies</h1><p>Pick one to see what&apos;s inside.{next && <> Next delivery is <b>{dayLabel(next.day)}</b>.</>}</p></div>
      <MenuGrid />
    </div>
  );
}
