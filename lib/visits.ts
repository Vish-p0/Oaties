/** Counts visitors for the Analytics page: a random number per browser, nothing personal. 1 visited, 2 added to cart, 3 ordered. */
const KEY = "oaties-visitor";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_KEY;
let reached = 0;

export function visit(step: 1 | 2 | 3) {
  if (process.env.NODE_ENV !== "production" || !url || !key || step <= reached) return;
  if (navigator.webdriver || /bot|crawl|spider|preview|lighthouse/i.test(navigator.userAgent)) return;
  try {
    let id = localStorage.getItem(KEY);
    if (id === "off") return;
    if (!id) localStorage.setItem(KEY, (id = crypto.randomUUID()));
    reached = step;
    fetch(`${url}/rest/v1/rpc/log_visit`, { method: "POST", keepalive: true, headers: { apikey: key, "content-type": "application/json" }, body: JSON.stringify({ p_visitor: id, p_step: step }) }).catch(() => {});
  } catch {} // storage is blocked: skip rather than count the same person again and again
}

/** Ama's own devices aren't visitors */
export const dontCount = () => { try { localStorage.setItem(KEY, "off"); } catch {} };
