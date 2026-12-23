import type { Metadata } from "next";
import FindOrder from "@/components/FindOrder";

export const metadata: Metadata = { title: "Find my order", robots: { index: false } };
export default function Page() { return <FindOrder />; }
