import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const key = process.env.NEXT_PUBLIC_SUPABASE_KEY ?? "";

/** False until .env.local has the project's address and publishable key */
export const connected = Boolean(url && key);

let client: SupabaseClient | null = null;
export function supabase() {
  if (!connected) throw new Error("Supabase is not set up: fill in .env.local");
  // The server keeps no sign-in, so one shared client is safe there
  client ??= createClient(url, key, typeof window === "undefined" ? { auth: { persistSession: false, autoRefreshToken: false } } : undefined);
  return client;
}
