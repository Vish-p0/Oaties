import type { Metadata } from "next";
import MenuRow from "@/components/MenuRow";
import { getShop } from "@/lib/data";
import { dayLabel } from "@/lib/format";

export const metadata: Metadata = { title: "Menu" };

export default async function Menu() {
  const { cookies, info } = await getShop(), next = info.days.find((d) => d.left > 0);
  return (
    <>
      <div className="menuhead"><h1>The cookies</h1><p>Each kind comes in its own pack.{next && <> Next delivery is <b>{dayLabel(next.day)}</b>.</>}</p></div>
      {cookies.map((c) => <MenuRow key={c.id} cookie={c} />)}
    </>
  );
}
