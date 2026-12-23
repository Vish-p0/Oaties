import Apart from "@/components/Apart";
import Hero from "@/components/Hero";
import Posters from "@/components/Posters";
import { Go } from "@/components/Shop";
import SpinLogo from "@/components/SpinLogo";
import { getShop } from "@/lib/data";
import { clock, dayLabel, DOW, plural, rs } from "@/lib/format";

export default async function Home() {
  const { info } = await getShop();
  const cut = DOW[info.cutoffDow];
  return (
    <>
      <Hero />
      <Apart />
      <Posters />
      <div className="week">
        <h2>Order in the week, eat at the weekend</h2>
        <ol>
          <li className="a"><b>{cut === "Monday" ? "Monday" : `Monday to ${cut}`}</b><span>Pick your cookies and a delivery day. Orders close {cut} at {clock(info.cutoffTime)}.</span></li>
          <li className="b"><b>{cut === "Thursday" ? "Friday" : "Then"}</b><span>Ama checks payments and confirms your order.</span></li>
          <li className="c"><b>Saturday and Sunday</b><span>Baked fresh, then delivered in {info.areas.join(" and ")}. Delivery is {rs(info.perKm)} per km.</span></li>
        </ol>
        <h3>Open delivery days</h3>
        {info.days.length ? (
          <div className="days">{info.days.map((d) => <div key={d.day} className={d.left ? "day" : "day full"}><b>{dayLabel(d.day)}</b><span>{d.left ? `${plural(d.left, "pack")} left` : "Fully booked"}</span></div>)}</div>
        ) : <p className="nodays">No days are open right now. New dates go up here first.</p>}
      </div>
      <div className="by">
        <SpinLogo />
        <div><h2>One home kitchen, small batches</h2><p>Every Oatie is homemade by Ama. Small batches mean your cookies are baked for your order, soft and fresh.</p><Go className="btn dark" href="/about" data-mag><span>Meet Ama</span></Go></div>
      </div>
    </>
  );
}
