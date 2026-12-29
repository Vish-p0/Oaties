import { deadline, dayLabel, plural, rs } from "@/lib/format";
import type { Info } from "@/lib/types";
import { Go } from "./Shop";

/** The real delivery days, straight from what Ama has open in the admin. */
export default function Schedule({ info }: { info: Info }) {
  return (
    <div className="sched">
      <div>
        <div>
          <h2>Delivery schedule</h2>
          <p className="lede">Baked fresh for each day below, then brought to you in {info.areas.join(" and ")}. Delivery is {rs(info.perKm)} per km.</p>
          <Go className="btn gold" href="/menu"><span>Order cookies</span></Go>
        </div>
        {info.days.length ? (
          <ul>{info.days.map((d) => (
            <li key={d.day} className={d.left ? "" : "full"}>
              <b>{dayLabel(d.day)}</b>
              <span><small>Order by</small>{deadline(d.cutoff)}</span>
              <em>{d.left ? `${plural(d.left, "pack")} left` : "Fully booked"}</em>
            </li>
          ))}</ul>
        ) : <p className="nodays">No days are open right now. New dates go up here first.</p>}
      </div>
    </div>
  );
}
