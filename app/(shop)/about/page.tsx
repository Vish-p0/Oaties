import type { Metadata } from "next";
import { Go } from "@/components/Shop";
import { getShop } from "@/lib/data";
import { rs } from "@/lib/format";

export const metadata: Metadata = { title: "About" };

export default async function About() {
  const { info } = await getShop();
  return (
    <>
      <div className="abouthead">
        <div><h1>Baked by Anavi, at home in Gampaha</h1><p>Oaties makes wholesome cookies with oats, dark chocolate, fruit and nuts. They&apos;re homemade with quality ingredients and baked fresh in small batches.</p></div>
        {/* Swap this picture for Anavi's photo when it's ready */}
        <div className="photo"><img src="/img/homely.webp" alt="" /></div>
      </div>
      <div className="facts">
        <div><h2>How she bakes</h2><p>Orders come in through the week. She bakes on the weekend, only what was ordered, and packs each kind separately.</p></div>
        <div><h2>Where she delivers</h2><p>Home delivery covers {info.areas.join(" and ")} for {rs(info.fee)} an order. Somewhere else? Send a message and she&apos;ll see what can be arranged.</p></div>
        <div><h2>Say hello</h2><p>Follow along or send Anavi a message on Instagram.</p><a className="btn dark" href="https://www.instagram.com/oatieslk" data-mag><span>@oatieslk</span></a></div>
      </div>
      <div className="cta"><h2>Hungry yet?</h2><Go className="btn dark" href="/menu" data-mag><span>Order cookies</span></Go><img src="/img/simply_top.webp" alt="" /><img src="/img/granola_top.webp" alt="" /></div>
    </>
  );
}
