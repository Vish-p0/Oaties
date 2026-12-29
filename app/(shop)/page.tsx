import Apart from "@/components/Apart";
import Hero from "@/components/Hero";
import Posters from "@/components/Posters";
import Schedule from "@/components/Schedule";
import { Go } from "@/components/Shop";
import SpinLogo from "@/components/SpinLogo";
import { getShop } from "@/lib/data";

export default async function Home() {
  const { info } = await getShop();
  return (
    <>
      <Hero />
      <Apart />
      <Posters />
      <Schedule info={info} />
      <div className="by">
        <SpinLogo />
        <div><h2>One home kitchen, small batches</h2><p>Every Oatie is homemade by Ama. Small batches mean your cookies are baked for your order, soft and fresh.</p><Go className="btn dark" href="/about"><span>Meet Ama</span></Go></div>
      </div>
    </>
  );
}
