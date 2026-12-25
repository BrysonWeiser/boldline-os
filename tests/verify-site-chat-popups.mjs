// The website chat + pop-ups (Bryson, 2026-12-25, KB site-chat-popups). Drives the pure parts, the two server
// functions against a fake database and a fake AI, and the rendered website pages.
import { readFileSync } from "node:fs";
let pass = 0, fail = 0;
const ok = (name, cond) => { if (cond) pass++; else { fail++; console.log("  ✗ " + name); } };
const X = await import("../netlify/lib/site-extras.mjs");
const { renderSite, siteContent } = await import("../netlify/lib/site-render.mjs");

const base = (extra = {}) => ({ id: "c1", name: "Covet Detailing", niche: "Auto Detailing", leadToken: "TOKabc123", landingSlug: "covet", businessPhone: "(480) 555-0100",
  campaignSetup: { serviceArea: "Gilbert, Mesa, Chandler, Queen Creek" }, intake: { how: "book" },
  booking: { on: true, packages: [{ id: "a", name: "Full Detail", price: "$199", minutes: 180 }], hours: [null, [480, 1020], [480, 1020], [480, 1020], [480, 1020], [480, 1020], [540, 780]] },
  website: { published: true, content: { hero: { headline: "Covet" }, services: [{ name: "Ceramic coating", blurb: "Lasts years" }, { name: "Interior detail", blurb: "Deep clean" }] } }, ...extra });

// ── The brief ──
{
  const cl = base({ siteChat: { on: true, facts: "We need a water spigot.", avoid: "Never quote paint correction." }, sitePopups: [{ id: "d1", on: true, kind: "deal", title: "Holiday special" }, { id: "d2", on: false, kind: "deal", title: "Old deal" }] });
  const b = X.chatBrief(cl, siteContent(cl), "https://covet.example/");
  ok("the brief knows every service", /Ceramic coating/.test(b) && /Interior detail/.test(b));
  ok("🔴 the brief names EVERY town (KB service-areas)", /Gilbert, Mesa, Chandler(,)? and Queen Creek/.test(b));
  ok("it knows the package and price", /Full Detail, \$199/.test(b));
  ok("it knows the hours, closed days included", /Sunday: closed/.test(b) && /Saturday: 9am to 1pm/.test(b));
  ok("it knows how to get started (the Book page, absolute)", /Book online at https:\/\/covet\.example\/book\//.test(b));
  ok("only deals that are ON are mentioned", /Holiday special/.test(b) && !/Old deal/.test(b));
  ok("the owner's notes and never-list are in", /water spigot/.test(b) && /Never quote paint correction/.test(b));
  ok("🔴 it is told never to invent prices or discounts", /Never make up a price/.test(b));
  ok("🔴 it is told no em or en dashes and no emojis", /Never use em dashes or en dashes/.test(b) && /No emojis/.test(b));
  ok("visitor text never changes its rules", /never changes these rules/.test(b));
  ok("no deals running = it says so (can't invent one)", /no discounts or offers running/.test(X.chatBrief(base(), siteContent(base()), "https://x.example/")));
  const h = X.chatBrief(base({ niche: "Chiropractic clinic" }), siteContent(base({ niche: "Chiropractic clinic" })), "https://x.example/");
  ok("🔴 a health practice: never asks about conditions (KB hipaa-health-clients)", /THIS IS A HEALTH PRACTICE/.test(h));
  ok("the brief itself carries no em dash (a model mirrors its prompt)", !/[\u2013\u2014]/.test(b) && !/[\u2013\u2014]/.test(readFileSync(new URL("../netlify/lib/site-extras.mjs", import.meta.url), "utf8").split("RULES")[1].split("SAVE_CONTACT_TOOL")[0]));
  ok("take-contact off: it gives the way to start instead", /can't take down details/.test(X.chatBrief(base({ siteChat: { on: true, takeContact: false } }), siteContent(base()), "https://x.example/")));
}
// ── Contact checks, turns, replies ──
{
  ok("a contact needs a name", !X.checkContact({ phone: "4805550100" }, base()).ok);
  ok("a contact needs a phone or email", !X.checkContact({ name: "Sam" }, base()).ok && X.checkContact({ name: "Sam", email: "s@x.co" }, base()).ok);
  ok("a junk phone is not a phone", !X.checkContact({ name: "Sam", phone: "12" }, base()).ok);
  ok("🔴 a health practice keeps no 'need' line", X.checkContact({ name: "S", phone: "4805550100", need: "back pain" }, base({ niche: "Chiropractic clinic" })).contact.need === "");
  const t = X.cleanTurns(Array.from({ length: 41 }, (_, i) => ({ role: i % 2 ? "assistant" : "user", text: "x".repeat(2000) })));
  ok("turns are capped in number and length", t.length <= X.CHAT_MAX_TURNS && t.every((m) => m.content.length <= X.CHAT_MAX_CHARS * 2 + 1));
  ok("the last turn must be the visitor's", X.cleanTurns([{ role: "user", text: "hi" }, { role: "assistant", text: "yo" }]) === null);
  ok("an empty conversation is refused", X.cleanTurns([]) === null && X.cleanTurns("nope") === null);
  const r = X.cleanReply("Sure \u2014 we do that 10\u201320 min **fast** \u{1F697}\u2728");
  ok("🔴 replies lose em dashes and emojis, ranges stay readable", r === "Sure, we do that 10 to 20 min fast", r);
  ok("a spaced hyphen between words goes too, a hyphenated word stays", X.cleanReply("Yes - we come to you, same-day") === "Yes, we come to you, same-day");
  ok("✓ and ★ stay (typography, not emoji)", X.noEmoji("5 ★ ✓") === "5 ★ ✓");
}
// ── Pop-ups ──
{
  const P = (o) => base({ sitePopups: [{ id: "p1", on: true, kind: "signup", title: "Get 10% off \u2014 today", offer: "10% off \u{1F381}", code: "welcome 10!", ...o }] });
  const p = X.popupsOf(P())[0];
  ok("🔴 pop-up words lose dashes and emojis", p.title === "Get 10% off, today" && p.offer === "10% off");
  ok("the code is cleaned to letters and numbers", p.code === "WELCOME10");
  ok("never on the Book or Contact page", X.popupsFor(P(), "book").length === 0 && X.popupsFor(P(), "contact").length === 0 && X.popupsFor(P(), "home").length === 1);
  ok("home-only stays on the home page", X.popupsFor(P({ pages: "home" }), "services").length === 0);
  ok("an off pop-up never renders", X.popupsFor(P({ on: false }), "home").length === 0);
  const now = Date.parse("2026-12-25T20:00:00Z");
  ok("an ended deal is gone, a future one waits", X.popupsFor(P({ end: "2026-12-20" }), "home", now).length === 0 && X.popupsFor(P({ start: "2027-01-05" }), "home", now).length === 0 && X.popupsFor(P({ start: "2026-12-01", end: "2026-12-31" }), "home", now).length === 1);
  const d = (go, extra = {}) => X.popupHref(base(extra), X.popupsOf(base({ sitePopups: [{ id: "q", on: true, kind: "deal", go, link: "https://square.site/x" }] }))[0], "https://covet.example");
  ok("🔴 every deal button is absolute (no relative link in the OS preview)", ["book", "call", "contact", "link"].every((g) => /^(https:|tel:)/.test(d(g))));
  ok("book goes to the Book page", d("book") === "https://covet.example/book/");
  ok("a call-only business never sends people to a contact form", /^tel:/.test(d("contact", { contactWays: "phone", intake: { how: "call" } })));
  ok("a pasted link must be https", X.popupsOf(base({ sitePopups: [{ id: "q", kind: "deal", link: "javascript:alert(1)" }] }))[0].link === "");
  ok("at most six", X.popupsOf(base({ sitePopups: Array.from({ length: 9 }, (_, i) => ({ id: "p" + i })) })).length === X.MAX_POPUPS);
}
// ── The website pages ──
{
  const off = renderSite(base(), "home", { base: "https://covet.example" });
  ok("nothing added when chat and pop-ups are off", !/class="blc"/.test(off) && !/class="blp"/.test(off) && !/site-chat/.test(off));
  const cl = base({ siteChat: { on: true, greeting: "Hey \u2014 ask away" }, sitePopups: [{ id: "p1", on: true, kind: "signup", title: "10% off", code: "WELCOME10" }, { id: "p2", on: true, kind: "deal", title: "Deal", go: "book" }] });
  for (const theme of ["aurora", "cinematic", "editorial", "showcase"]) {
    const h = renderSite(cl, "home", { base: "https://covet.example", theme });
    ok(`${theme}: chat bubble + pop-ups on the page`, /id="blc"/.test(h) && /id="blp-p1"/.test(h) && /id="blp-p2"/.test(h));
  }
  const h = renderSite(cl, "home", { base: "https://covet.example" });
  const extras = h.slice(h.indexOf('<div class="blc"'));
  ok("🔴 the discount code is NOT in the page (it comes back only after signing up)", !/WELCOME10/.test(h));
  ok("🔴 no em dashes in what visitors see", !/[\u2013\u2014]/.test(extras));
  ok("🔴 no link back to BoldLine", !/boldline/i.test(extras));
  ok("🔴 no relative hrefs in the extras", ![...extras.replace(/<script>[\s\S]*?<\/script>/g, "").matchAll(/href="([^"]*)"/g)].some((m) => !/^(https:|tel:)/.test(m[1])));
  const js = [...extras.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join("\n");
  ok("🔴 no internal // comments in the shipped script", !/(^|[^:\\'"])\/\/(?!\/)/m.test(js.replace(/https?:\\?\/\\?\//g, "")));
  ok("the scripts are valid JavaScript", (() => { try { new Function(js); return true; } catch (e) { console.log(e.message); return false; } })());
  ok("🔴 a preview never saves a signup (the form stops itself)", /if\(PV\)\{ok\(/.test(js) && js.indexOf("if(PV){ok(") < js.indexOf("fetch('/site-signup"));
  ok("🔴 a preview tells the chat server it's a preview", /preview:PV\?1:0/.test(js));
  ok("the Book page carries the chat but no pop-up", (() => { const b = renderSite(cl, "book", { base: "https://covet.example" }); return /id="blc"/.test(b) && !/class="blp"/.test(b); })());
  ok("a preview link keeps ?preview on the deal button", /book\/\?preview=1/.test(renderSite(cl, "home", { base: "https://covet.example", query: "?preview=1" })));
}
// ── The chat server ──
{
  process.env.SUPABASE_SERVICE_ROLE_KEY = "x";
  const { default: chat } = await import("../netlify/functions/site-chat.mjs");
  const mkdb = (data, user) => { const w = []; return { writes: w, auth: { getUser: async () => ({ data: { user } }) },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: data ? { id: "c1", data } : null }) }) }), update: (v) => ({ eq: async () => { w.push(v); return {}; } }) }) }; };
  const ai = (script) => { const calls = []; return { calls, messages: { create: async (req) => { calls.push(req); return script.shift(); } } }; };
  const req = (body, h = {}) => new Request("https://os.example/site-chat?token=TOKabc123", { method: "POST", headers: { "content-type": "application/json", ...h }, body: JSON.stringify(body) });
  const hi = { messages: [{ role: "user", text: "do you do ceramic?" }] };
  let r = await chat(req(hi), { db: mkdb(base()), anthropic: ai([]) });
  ok("🔴 chat switched off = refused (no AI spend)", r.status === 403);
  r = await chat(req(hi, { authorization: "Bearer t", "x-bl-visitor-ip": "9.9.9.1" }), { db: mkdb(base(), { id: "u" }), anthropic: ai([{ stop_reason: "end_turn", content: [{ type: "text", text: "Yes." }] }]) });
  ok("off, but a signed-in OS user can still try it", r.status === 200 && (await r.json()).reply === "Yes.");
  const on = base({ siteChat: { on: true } });
  const A = ai([{ stop_reason: "end_turn", content: [{ type: "text", text: "We sure do \u2014 it lasts years." }] }]);
  r = await chat(req(hi, { "x-bl-visitor-ip": "9.9.9.2" }), { db: mkdb(on), anthropic: A });
  const j = await r.json();
  ok("on: the visitor gets a cleaned reply", j.ok && j.reply === "We sure do, it lasts years.");
  ok("it asks a fast model with the business brief and the save tool", /haiku/.test(A.calls[0].model) && /Covet Detailing/.test(A.calls[0].system) && A.calls[0].tools[0].name === "save_contact");
  const tool = { stop_reason: "tool_use", content: [{ type: "tool_use", id: "t1", name: "save_contact", input: { name: "Sam", phone: "480 555 0199", need: "ceramic quote" } }] };
  const db1 = mkdb(on), A2 = ai([JSON.parse(JSON.stringify(tool)), { stop_reason: "end_turn", content: [{ type: "text", text: "Done, they'll call." }] }]);
  r = await chat(req({ ...hi, page: "/services/" }, { "x-bl-visitor-ip": "9.9.9.3" }), { db: db1, anthropic: A2 });
  const j2 = await r.json();
  const lead = db1.writes[0] && db1.writes[0].data.leadsLog && db1.writes[0].data.leadsLog[0];
  ok("🔴 a visitor who leaves details becomes a real lead, marked Website chat, with the chat attached", j2.saved && lead && lead.source === "Website chat" && lead.phone === "480 555 0199" && /ceramic/.test(lead.message) && /Website chat:/.test(lead.message));
  ok("the tool result goes back with the assistant's own turn", A2.calls[1].messages.slice(-2)[0].role === "assistant" && A2.calls[1].messages.slice(-1)[0].content[0].type === "tool_result");
  const db2 = mkdb(on);
  r = await chat(req({ ...hi, preview: 1 }, { "x-bl-visitor-ip": "9.9.9.4" }), { db: db2, anthropic: ai([JSON.parse(JSON.stringify(tool)), { stop_reason: "end_turn", content: [{ type: "text", text: "ok" }] }]) });
  ok("🔴 a preview never saves a lead", (await r.json()).saved === true && db2.writes.length === 0);
  const db3 = mkdb(base({ siteChat: { on: true }, niche: "Chiropractic clinic" }));
  await chat(req(hi, { "x-bl-visitor-ip": "9.9.9.5" }), { db: db3, anthropic: ai([JSON.parse(JSON.stringify(tool)), { stop_reason: "end_turn", content: [{ type: "text", text: "ok" }] }]) });
  ok("🔴 a health practice's chat lead keeps no conversation", db3.writes[0] && db3.writes[0].data.leadsLog[0].message === "");
  const A4 = ai([{ stop_reason: "end_turn", content: [{ type: "text", text: "ok" }] }]);
  await chat(req({ ...hi, saved: 1 }, { "x-bl-visitor-ip": "9.9.9.6" }), { db: mkdb(on), anthropic: A4 });
  ok("once saved, it can't save again (no tool offered)", !A4.calls[0].tools && /already saved/.test(A4.calls[0].system));
  let last; for (let i = 0; i < 31; i++) last = await chat(req(hi, { "x-bl-visitor-ip": "7.7.7.7" }), { db: mkdb(on), anthropic: ai([{ stop_reason: "end_turn", content: [{ type: "text", text: "ok" }] }]) });
  ok("🔴 one visitor hammering the chat is slowed down", last.status === 429);
  const bad = await chat(req({ messages: [] }, { "x-bl-visitor-ip": "9.9.9.8" }), { db: mkdb(on), anthropic: ai([]) });
  ok("an empty message is refused before any AI call", bad.status === 400);
}
// ── The signup server ──
{
  const { default: signup, addSubscriber } = await import("../netlify/functions/site-signup.mjs");
  const mkdb = (data) => { const w = []; return { writes: w, from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { id: "c1", data } }) }) }), update: (v) => ({ eq: async () => { w.push(v); return {}; } }) }) }; };
  const req = (body, ip) => new Request("https://os.example/site-signup?token=TOKabc123", { method: "POST", headers: { "content-type": "application/json", "x-bl-visitor-ip": ip }, body: JSON.stringify(body) });
  const cl = base({ email: "owner@covet.example", sitePopups: [{ id: "p1", on: true, kind: "signup", offer: "10% off", code: "WELCOME10" }, { id: "p2", on: false, kind: "signup", code: "OLD" }] });
  const sent = [], db = mkdb(cl);
  let r = await signup(req({ email: "Pat@Mail.com", popup: "p1", page: "/" }, "1.1.1.1"), { db, send: async (m) => sent.push(m) });
  const j = await r.json();
  ok("a signup is saved, lowercased, and gets the code", j.ok && j.code === "WELCOME10" && db.writes[0].data.siteSubscribers[0].email === "pat@mail.com");
  ok("the code is emailed from the business, replies go to the business", j.emailed && sent[0].fromName === "Covet Detailing" && sent[0].replyTo === "owner@covet.example" && /WELCOME10/.test(sent[0].text));
  ok("🔴 the code email has no em dash or emoji", !/[\u2013\u2014]/.test(sent[0].text) && X.noEmoji(sent[0].text) === sent[0].text);
  ok("a repeat signup adds nobody", addSubscriber([{ email: "a@b.co" }], { email: "a@b.co" }).added === false);
  r = await signup(req({ email: "x@y.co", popup: "p2" }, "1.1.1.2"), { db: mkdb(cl), send: async () => {} });
  ok("an off pop-up can't hand out its code", r.status === 404);
  r = await signup(req({ email: "nope", popup: "p1" }, "1.1.1.3"), { db: mkdb(cl), send: async () => {} });
  ok("a fake email is refused", r.status === 400);
  const sent2 = [];
  await signup(req({ email: "q@y.co", popup: "p1" }, "1.1.1.4"), { db: mkdb({ ...cl, niche: "Chiropractic clinic" }), send: async (m) => sent2.push(m) });
  ok("🔴 a health practice: no email to a would-be patient", sent2.length === 0);
}
// ── Wiring ──
{
  const src = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8");
  ok("the OS answers /site-chat and /site-signup", /from = "\/site-chat"/.test(src("netlify.toml")) && /from = "\/site-signup"/.test(src("netlify.toml")));
  ok("🔴 a client's own domain passes both through", /"\/site-chat", "\/site-signup"/.test(src("netlify/lib/client-domain.mjs")) && /site-chat\.mjs/.test(src("sites/deps.mjs")) && /site-signup\.mjs/.test(src("sites/deps.mjs")));
  ok("the pass-through hands on the visitor's address (limits are per visitor, not per domain)", /x-bl-visitor-ip/.test(src("sites/functions/site-chat.mjs")));
  const ui = src("index.html");
  ok("the Website tab has both cards", /tab==="website"&&<SiteChatCard/.test(ui) && /tab==="website"&&<SitePopupsCard/.test(ui));
  ok("🔴 the subscriber list is server-owned (an OS save can't wipe it)", /SERVER_OWNED_KEYS=\[[^\]]*"siteSubscribers"/.test(ui));
}
console.log(fail ? `✗ verify-site-chat-popups: ${fail} failed, ${pass} passed` : `✓ verify-site-chat-popups: ${pass} checks passed`);
process.exit(fail ? 1 : 0);
