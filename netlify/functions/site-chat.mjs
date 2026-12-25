// ── THE WEBSITE CHAT (Bryson, 2026-12-25, KB site-chat-popups) ───────────────────────────────────────────────────
// POST /site-chat?token=<leadToken>  { messages:[{role,text}], page, preview, saved }  ->  { ok, reply, saved }
//
// The visitor's browser keeps the conversation and sends the recent turns each time; nothing is stored here unless
// the visitor leaves their details, and then it becomes a normal lead (same alert, same CRM forward, same OS list as
// the contact form) with the chat attached. A health practice's lead keeps no chat and no "need" line.
//
// 🔴 Public and costs money per message, so: chat must be switched on (or the caller is a signed-in OS user testing
// it), turns and lengths are capped, and each visitor is rate limited. A preview never saves a contact.
import Anthropic from "@anthropic-ai/sdk";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL, appendLead, sendEmail, notifyOwnerOfLead } from "../lib/report-shared.mjs";
import { forwardLead, forwardResult } from "../lib/crm-forward.mjs";
import { notifyTeamOfLead } from "../lib/team-view.mjs";
import { siteContent } from "../lib/site-render.mjs";
import { publicSiteUrl } from "../lib/site-domain.mjs";
import { healthBlocks } from "../lib/health-mode.mjs";
import { NO_DASH_RULE } from "../lib/humanize.mjs";
import { chatOn, chatConfig, chatBrief, SAVE_CONTACT_TOOL, checkContact, cleanTurns, cleanReply, transcriptOf, limited } from "../lib/site-extras.mjs";

// Fast and cheap enough for a live chat on a public page; the second is the fallback if the first errors.
export const CHAT_MODELS = [process.env.SITE_CHAT_MODEL || "claude-haiku-5-5", "claude-sonnet-5-6"];

const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type, Authorization" };
const json = (b, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "content-type": "application/json", "cache-control": "no-store", ...CORS } });

const SORRY = "Sorry, I'm having trouble right now. Please try again in a minute.";

// Save the visitor as a lead, exactly like the contact form does (minus the auto-reply: they're mid-conversation).
async function saveLead(db, row, contact, turns, page) {
  const cl = row.data;
  const lead = {
    name: contact.name, phone: contact.phone, email: contact.email,
    message: (contact.need || turns.length) ? `${contact.need ? contact.need + "\n\n" : ""}Website chat:\n${transcriptOf(turns)}` : "",
    source: "Website chat", page: String(page || "").slice(0, 500),
    receivedAt: new Date().toISOString(), leadId: crypto.randomUUID(),
  };
  if (healthBlocks(cl, "form")) lead.message = "";
  const next = await appendLead(db, row, lead);
  await Promise.all([
    notifyOwnerOfLead(next, lead).catch((e) => console.error("chat lead alert:", e && e.message)),
    forwardLead(next, lead).catch((e) => forwardResult({ ok: false, error: String((e && e.message) || e) })),
    notifyTeamOfLead(next, lead, { send: sendEmail, base: process.env.URL }),
  ]);
  return true;
}

async function askOnce(anthropic, req) {
  let lastErr;
  for (const model of CHAT_MODELS) {
    try { return await anthropic.messages.create({ ...req, model }, { timeout: 9000, maxRetries: 0 }); }
    catch (e) { lastErr = e; console.error(`site-chat ${model}:`, e && e.message); }
  }
  throw lastErr;
}

export default async (req, { db, anthropic } = {}) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return json({ ok: false, error: "Method not allowed" }, 405);
  const url = new URL(req.url);
  const token = String(url.searchParams.get("token") || "").slice(0, 100);
  if (!token) return json({ ok: false, error: "Missing token" }, 400);
  let body = {};
  try { body = JSON.parse((await req.text()) || "{}"); } catch { return json({ ok: false, error: "Bad request" }, 400); }
  const turns = cleanTurns(body.messages);
  if (!turns) return json({ ok: false, error: "Type a question first." }, 400);
  const ip = req.headers.get("x-bl-visitor-ip") || req.headers.get("x-nf-client-connection-ip") || req.headers.get("x-forwarded-for") || "?";
  if (limited(`${ip}|${token}`)) return json({ ok: false, error: "You've sent a lot of messages. Please wait a few minutes, or give us a call." }, 429);

  db = db || createClient(SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
  const { data: row, error } = await db.from("clients").select("id, data").eq("data->>leadToken", token).maybeSingle();
  if (error) return json({ ok: false, error: SORRY }, 500);
  if (!row) return json({ ok: false, error: "Invalid token" }, 404);
  const cl = row.data || {};

  // Switched off: only a signed-in OS user may still try it (the "Try it" box on the Website tab).
  let staff = false;
  const auth = req.headers.get("authorization") || "";
  if (/^Bearer\s+\S+/.test(auth)) { try { const { data } = await db.auth.getUser(auth.replace(/^Bearer\s+/, "")); staff = !!(data && data.user); } catch { staff = false; } }
  if (!chatOn(cl) && !staff) return json({ ok: false, error: "Chat is switched off." }, 403);

  const preview = !!body.preview || staff;
  const cfg = chatConfig(cl);
  const canSave = cfg.takeContact && !body.saved;
  const base = publicSiteUrl(cl, process.env.URL || url.origin) || `${url.origin}/`;
  let system = `${chatBrief(cl, siteContent(cl), base)}\n- ${NO_DASH_RULE}`;
  if (body.saved) system += "\n- This visitor's details are already saved. Don't ask for them again.";
  const messages = turns.slice();
  anthropic = anthropic || new Anthropic();
  let saved = false;
  try {
    for (let round = 0; round < 3; round++) {
      const resp = await askOnce(anthropic, { max_tokens: 1024, system, messages, ...(canSave && !saved ? { tools: [SAVE_CONTACT_TOOL] } : {}), output_config: { effort: "low" } });
      if (resp.stop_reason !== "tool_use") {
        const reply = cleanReply((resp.content || []).filter((b) => b.type === "text").map((b) => b.text).join("\n"));
        return json({ ok: true, reply: reply || SORRY, saved });
      }
      messages.push({ role: "assistant", content: resp.content });
      const results = [];
      for (const b of resp.content.filter((x) => x.type === "tool_use")) {
        if (b.name !== "save_contact" || saved) { results.push({ type: "tool_result", tool_use_id: b.id, content: "Already done.", is_error: b.name !== "save_contact" }); continue; }
        const chk = checkContact(b.input, cl);
        if (!chk.ok) { results.push({ type: "tool_result", tool_use_id: b.id, content: chk.error, is_error: true }); continue; }
        if (!preview) {
          try { await saveLead(db, row, chk.contact, turns, body.page); }
          catch (e) { console.error("site-chat save:", e && e.message); results.push({ type: "tool_result", tool_use_id: b.id, content: "Saving failed. Give them the phone number instead.", is_error: true }); continue; }
        }
        saved = true;
        results.push({ type: "tool_result", tool_use_id: b.id, content: preview ? "Saved (this is a test, so nothing was really saved)." : "Saved. The team will reach out." });
      }
      messages.push({ role: "user", content: results });
    }
    return json({ ok: true, reply: saved ? "Got it, thanks. Someone from the team will reach out soon." : SORRY, saved });
  } catch (e) {
    console.error("site-chat:", e && e.message);
    return json({ ok: false, error: SORRY }, 502);
  }
};
