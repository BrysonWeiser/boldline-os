// ── A WEBSITE POP-UP SIGNUP (Bryson, 2026-12-25, KB site-chat-popups) ────────────────────────────────────────────
// POST /site-signup?token=<leadToken>  { email, popup, page }  ->  { ok, code, emailed }
// Adds the email to the business's subscriber list (siteSubscribers, server-owned) and, when the pop-up has a code,
// shows it and emails it, from the business's name with replies going to the business. A health practice's
// "no emails to patients" safeguard keeps the email off; the code still shows on screen.
// The page never sends this from a preview (the signup form stops itself), so nothing here needs a preview flag.
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL, sendEmail, leadEmailHTML } from "../lib/report-shared.mjs";
import { healthBlocks } from "../lib/health-mode.mjs";
import { popupsOf, limited } from "../lib/site-extras.mjs";

export const MAX_SUBSCRIBERS = 5000;
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type" };
const json = (b, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "content-type": "application/json", "cache-control": "no-store", ...CORS } });
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// The list after this signup. Pure, so the test can drive it. A repeat signup moves nothing and adds nothing.
export function addSubscriber(list, { email, popup, page }, at = new Date().toISOString()) {
  const subs = Array.isArray(list) ? list.slice() : [];
  if (subs.some((s) => s && String(s.email).toLowerCase() === email)) return { subs, added: false };
  subs.unshift({ email, at, popup: String(popup || "").slice(0, 40), page: String(page || "").slice(0, 200) });
  return { subs: subs.slice(0, MAX_SUBSCRIBERS), added: true };
}

export const codeEmailText = (cl, p) => `Thanks for signing up with ${cl.name}.${p.offer ? ` Here's your ${p.offer.replace(/\.$/, "")}.` : ""} Your code is ${p.code}. Mention it when you book${cl.businessPhone ? ` or call us at ${cl.businessPhone}` : ""}.`;

export default async (req, { db, send } = {}) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return json({ ok: false, error: "Method not allowed" }, 405);
  const token = String(new URL(req.url).searchParams.get("token") || "").slice(0, 100);
  let body = {};
  try { body = JSON.parse((await req.text()) || "{}"); } catch { return json({ ok: false, error: "That did not go through. Please try again." }, 400); }
  const email = String(body.email || "").trim().toLowerCase().slice(0, 200);
  if (!token) return json({ ok: false, error: "Missing token" }, 400);
  if (!EMAIL_RE.test(email)) return json({ ok: false, error: "Please enter a real email address." }, 400);
  const ip = req.headers.get("x-bl-visitor-ip") || req.headers.get("x-nf-client-connection-ip") || req.headers.get("x-forwarded-for") || "?";
  if (limited(`signup|${ip}`, Date.now(), 8)) return json({ ok: false, error: "Too many tries. Please wait a few minutes." }, 429);

  db = db || createClient(SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
  const { data: row, error } = await db.from("clients").select("id, data").eq("data->>leadToken", token).maybeSingle();
  if (error) return json({ ok: false, error: "That did not go through. Please try again." }, 500);
  if (!row) return json({ ok: false, error: "Invalid token" }, 404);
  const cl = row.data || {};
  const p = popupsOf(cl).find((x) => x.id === String(body.popup || "") && x.kind === "signup" && x.on);
  if (!p) return json({ ok: false, error: "This offer has ended." }, 404);

  const { subs, added } = addSubscriber(cl.siteSubscribers, { email, popup: p.id, page: body.page });
  if (added) {
    const { error: e2 } = await db.from("clients").update({ data: { ...cl, siteSubscribers: subs }, updated_at: new Date().toISOString() }).eq("id", row.id);
    if (e2) return json({ ok: false, error: "That did not go through. Please try again." }, 500);
  }
  let emailed = false;
  if (p.code && !healthBlocks(cl, "patientEmails")) {
    const text = codeEmailText(cl, p);
    try {
      await (send || sendEmail)({ to: email, subject: `Your code from ${cl.name}`, html: leadEmailHTML(cl, text), text, fromName: cl.name, replyTo: cl.email || undefined });
      emailed = true;
    } catch (e) { console.error("signup code email:", e && e.message); }
  }
  return json({ ok: true, code: p.code || "", emailed });
};
