import { CartDrawer, Footer, Header } from "@/components/Chrome";
import Magnetic from "@/components/Magnetic";
import { ShopProvider } from "@/components/Shop";
import { getShop } from "@/lib/data";

// Prices, dates and pack counts are always read fresh
export const dynamic = "force-dynamic";

export default async function ShopLayout({ children }: { children: React.ReactNode }) {
  const shop = await getShop();
  return (
    <ShopProvider shop={shop}>
      <a className="skip" href="#main">Skip to content</a>
      {shop.demo && <p className="demo">Preview only: Supabase isn&apos;t connected yet, so orders are off.</p>}
      <Header />
      <main id="main" tabIndex={-1}>{children}</main>
      <Footer />
      <CartDrawer />
      <Magnetic />
    </ShopProvider>
  );
}
