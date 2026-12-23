"use client";
import { eachPrice, rs } from "@/lib/format";
import AddButton from "./AddButton";
import { Go, useShop } from "./Shop";
import Tilt, { Bits, VName } from "./Tilt";

export default function Posters() {
  const { cookies } = useShop();
  return (
    <div className="posters">
      {cookies.map((c) => {
        const p = c.packs[0];
        return (
          <Tilt key={c.id} className="poster" style={{ "--bg": c.color } as React.CSSProperties}>
            <div className="band" />
            <div className="in">
              <VName name={c.name} />
              <Go className="pc" href={`/menu#c-${c.slug}`} aria-label={`See ${c.full_name} on the menu`}><img src={c.image_url || "/img/logo.webp"} alt="" loading="lazy" data-spin="" /></Go>
              <Bits cookie={c} />
            </div>
            <div className="pi">
              <h3 className="sr">{c.full_name}</h3>
              <p className="price"><b>{rs(p.price)}</b>{p.old_price && <s>{rs(p.old_price)}</s>}<span>Pack of {p.size}, {rs(eachPrice({ packs: [p] }))} a cookie</span></p>
              <AddButton cookie={c} pack={p.id} />
            </div>
          </Tilt>
        );
      })}
    </div>
  );
}
