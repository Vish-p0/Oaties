import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITE_URL ?? "http://localhost:3000"),
  title: { default: "Oaties, homemade cookies from Gampaha", template: "%s | Oaties" },
  description: "Wholesome oat, granola and chocolate cookies, homemade in small batches in Gampaha. Order in the week for weekend delivery in Colombo and Gampaha.",
};
export const viewport: Viewport = { themeColor: "#5a2708" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
