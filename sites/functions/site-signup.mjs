// The website pop-up signup on a client's own domain: passed straight to the OS, which does the work
// (netlify/functions/site-signup.mjs, KB site-chat-popups). If the OS does not answer, the visitor is told plainly.
import { OS_BASE } from "../../netlify/lib/lead-relay.mjs";

export default async (req) => {
  const u = new URL(req.url);
  const base = process.env.OS_BASE_URL || OS_BASE;
  if (req.method !== "POST") return new Response(JSON.stringify({ ok: false, error: "Method not allowed" }), { status: 405, headers: { "content-type": "application/json" } });
  try {
    const r = await fetch(`${base}/site-signup${u.search}`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-bl-visitor-ip": req.headers.get("x-nf-client-connection-ip") || req.headers.get("x-forwarded-for") || "" },
      body: await req.text(),
    });
    return new Response(await r.text(), { status: r.status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
  } catch (e) {
    return new Response(JSON.stringify({ ok: false, error: "That did not go through. Please try again in a minute." }), { status: 503, headers: { "content-type": "application/json", "cache-control": "no-store" } });
  }
};
export const config = { path: "/site-signup" };
