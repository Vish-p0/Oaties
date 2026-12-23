import { connected, supabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

// Called once a day by Vercel (vercel.json) so the free Supabase project isn't paused for being quiet
export async function GET() {
  if (!connected) return Response.json({ ok: false }, { status: 503 });
  const { error } = await supabase().rpc("shop_info");
  return Response.json({ ok: !error }, { status: error ? 500 : 200 });
}
