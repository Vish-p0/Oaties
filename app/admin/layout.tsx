import type { Metadata } from "next";
import "./admin.css";

export const metadata: Metadata = {
  title: "Oaties orders", robots: { index: false }, manifest: "/admin.webmanifest",
  appleWebApp: { capable: true, title: "Oaties orders", statusBarStyle: "default" },
};
export default function AdminLayout({ children }: { children: React.ReactNode }) { return <div className="admin">{children}</div>; }
