import "server-only";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Emails Anavi. A failed email never stops an order: it is already saved and on her admin page. */
export async function alertAnavi(subject: string, lines: string[]) {
  const key = process.env.RESEND_API_KEY, to = process.env.ORDER_ALERT_EMAIL, from = process.env.EMAIL_FROM;
  if (!key || !to || !from) { console.info(`[email off] ${subject}`); return; }
  const admin = `${process.env.SITE_URL ?? "http://localhost:3000"}/admin`;
  const html = `<div style="font:16px/1.6 Arial,sans-serif;color:#371603">${lines.map((l) => `<p style="margin:0 0 10px">${esc(l)}</p>`).join("")}<p><a href="${admin}" style="display:inline-block;background:#5a2708;color:#fdf6e2;padding:12px 22px;border-radius:99px;text-decoration:none;font-weight:bold">Open orders</a></p></div>`;
  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to, subject, html, text: `${lines.join("\n")}\n\n${admin}` }),
    });
    if (!r.ok) console.error("Order email was refused:", r.status, await r.text());
  } catch (e) { console.error("Order email failed:", e); }
}
