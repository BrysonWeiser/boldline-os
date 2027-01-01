// The AI website builder (KB `site-editor` and `site-custom-build`; its rules, facts and change menu are in ../lib/site-ai.mjs).
// A `-background` function: Netlify answers 202 at once and lets it run up to 15 minutes, because designing and building
// whole pages takes minutes. The answer goes on the record at `data.siteAiJob` (server-owned; the OS never saves over it)
// and the OS polls site-ai-poll for it. Anything that goes wrong is written there too, because the OS never sees this
// function's own reply (it always gets the 202).
// POST { clientId, jobId, gz } with the owner's session. `gz` is base64 gzip of { messages: [{role, text}], draft }: a
// background function takes at most 256 KB, and a site the AI built is bigger than that as plain text. A plain
// { clientId, jobId, messages, draft } body still works.
// 🔴 It never touches the website itself: it returns a new DRAFT, which the OS previews and he chooses to save.
// 🔴 Bryson, 2026-12-29: "the ai honestly sucks ... its missing or not using/seeing the examples of what i want for websites
// and booking pages plus the info i uploaded such as the add ons". So it now SEES the pictures (the websites and booking
// pages he likes, small copies of his own photos), gets every fact the OS holds, builds pages of its own, and runs on the
// newest Opus thinking harder, streamed, with the parts that never change between messages cached.
import { gunzipSync } from "node:zlib";
import { isPhotoImg } from "../lib/media-roles.mjs";
import Anthropic from "@anthropic-ai/sdk";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "../lib/report-shared.mjs";
import { isOwned } from "../lib/owned.mjs";
import { termsOf, extraPageAllowance } from "../lib/website-deal.mjs";
import { homeLayout, renderSite } from "../lib/site-render.mjs";
import { designStructure } from "../lib/site-design.mjs";
import { bookingOn } from "../lib/booking.mjs";
import { siteHost } from "../lib/site-likes.mjs";
import { humanize, humanizeDeep, NO_DASH_RULE } from "../lib/humanize.mjs";
import { SITE_AI_MODEL, SITE_AI_FALLBACK_MODEL, SITE_AI_TOOL, siteAISystem, siteAIState, applySiteOps, cleanAnswer } from "../lib/site-ai.mjs";

const OWNER_FILES = "owner-files";         // the business's private file store (BUCKET in owner-files.mjs)
const LIKE_PICS = 24, BOOK_PICS = 8, OWN_PICS = 16;
const MAX_TURNS = 16, TURN_CHARS = 6000;
// Netlify stops a background function at 15 minutes; the answer (or the error) must be written before that.
const DEADLINE_MS = 14 * 60 * 1000;
const MAX_OUT = 32000;
const MAX_ROUNDS = 8;
// 🔴 A REFUSED CHANGE IS FIXED, NOT REPORTED AS DONE (Bryson, 2026-12-31: the AI said his Book now buttons were changed while
// the change had been thrown away). When a round has changes that were not applied, the model gets one more answer
// (twice at most) with the reasons, to make them another way.
const MAX_FIXES = 2;
const FIX_NOTE = "Some of your changes were not applied, and the reasons are above. Make those changes now another way (for a refused stylesheet change, check every brace, or send a smaller edit_css). Do anything else left of his message too, and set more to false once all of it is done. In your reply, say plainly what is now done, and if something still can't be done, say so and why.";
const CUT_NOTE = "Your last answer hit the size limit before it finished, so none of it was applied. Do the same work in smaller pieces: edit_page and edit_css for changes to part of a page or the stylesheet, at most one whole page per answer, and set more to true to carry on in the next answer.";
// What the model is told after a round: what landed, what didn't, and the parts it changed as they are now (cleaned),
// so a later edit_page or edit_css can quote them exactly.
export function roundReport(before, after, applied) {
  const bp = ((before && before.design) || {}).pages || {}, ap = ((after && after.design) || {}).pages || {};
  const pages = Object.keys(ap).filter((k) => ap[k] !== bp[k]);
  const css = ((after && after.design) || {}).css, cssChanged = css != null && css !== (((before && before.design) || {}).css);
  return [applied.done.length ? `Applied: ${applied.done.join("; ")}.` : "Nothing was applied.",
    applied.skipped.length ? `Not applied: ${applied.skipped.join("; ")}.` : "",
    ...pages.map((k) => `The ${k} page as it is now:\n${String(ap[k]).slice(0, 40000)}`),
    cssChanged ? `The stylesheet as it is now:\n${String(css).slice(0, 130000)}` : ""].filter(Boolean).join("\n\n");
}
const CACHE = { type: "ephemeral", ttl: "1h" };
// The read point at the end of the conversation so far: the last block of the turn before his new message (his new
// message carries the site as it is now, which changes every time). Nothing to mark on the first message. Only marked
// while the whole conversation will still fit next time ("steady"): once it is longer than MAX_TURNS the oldest turn drops
// off every message, the conversation starts somewhere new, and a mark would only pay the dearer write and never be read.
export function markHistory(messages, steady = true) {
  if (!steady || !Array.isArray(messages) || messages.length < 3) return messages;
  const h = messages[messages.length - 2], lb = h.content.length - 1;
  if (lb >= 0) h.content[lb] = { ...h.content[lb], cache_control: CACHE };
  return messages;
}   // a build takes minutes, so the 5 minute cache would be gone by the next message

const json = (b, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "content-type": "application/json" } });

async function writeJob(db, clientId, job) {
  const { data: row } = await db.from("clients").select("data").eq("id", clientId).maybeSingle();
  if (!row || !row.data) return;
  const { error } = await db.from("clients").update({ data: { ...row.data, siteAiJob: job }, updated_at: new Date().toISOString() }).eq("id", clientId);
  if (error) console.error("site-ai-background: could not store the answer:", error.message);
}

// ── Pictures ─────────────────────────────────────────────────────────────────────────────────────────────────
// Downloaded here and sent as data, never as links: one broken link would fail the whole request, and the same bytes
// each time keep the cache working (a private link changes every time it is made). The type is read from the file
// itself, because a wrong label also fails the whole request.
const sniff = (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff ? "image/jpeg"
  : b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 ? "image/png"
  : b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 ? "image/gif"
  : b.length > 12 && b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP" ? "image/webp" : "";
async function picture(url) {
  if (!url) return null;
  try {
    const r = await fetch(url, { headers: { accept: "image/webp,image/jpeg,image/png" }, signal: AbortSignal.timeout(20000) });
    if (!r.ok) return null;
    const b = Buffer.from(await r.arrayBuffer());
    const type = sniff(b);
    if (!type || b.length > 3.6e6) return null;
    return { type: "image", source: { type: "base64", media_type: type, data: b.toString("base64") } };
  } catch (e) { return null; }
}
// 🔴 A smaller copy from storage, never the file itself: the stored file keeps its full size (KB os-photo-weight), and a
// full-page screenshot could be too tall for the AI to take at all.
const signedSmall = async (db, path, px) => { try {
  const { data } = await db.storage.from(OWNER_FILES).createSignedUrl(path, 600, { transform: { width: px, height: px, resize: "contain", quality: 75 } });
  return (data && data.signedUrl) || ""; } catch (e) { return ""; } };
const publicSmall = (u, px) => { const s = String(u || "").split("?")[0], mark = "/storage/v1/object/public/", i = s.indexOf(mark);
  return i < 0 || /\.svg$/i.test(s) ? "" : `${s.slice(0, i)}/storage/v1/render/image/public/${s.slice(i + mark.length)}?width=${px}&height=${px}&resize=contain&quality=70`; };
// A fair share for every group: one each in turn until the cap, so every site he likes is seen.
const fair = (groups, cap) => { const take = groups.map(() => 0); let left = cap, more = true;
  while (left > 0 && more) { more = false; groups.forEach((g, i) => { if (left > 0 && take[i] < g.length) { take[i]++; left--; more = true; } }); }
  return groups.map((g, i) => g.slice(0, take[i])); };
const pool = async (items, n, fn) => { const out = new Array(items.length); let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k]); } }));
  return out; };

export async function gatherPictures(db, cl, photos) {
  const id = String(cl.id || "");
  const img = (p) => typeof p === "string" && p.startsWith(`${id}/`) && !p.includes("..") && /\.(png|jpe?g|webp|gif)$/i.test(p);
  const clip = (s, n) => String(s || "").replace(/\s*[—–]\s*/g, ", ").replace(/\s+/g, " ").trim().slice(0, n);
  // The websites he likes: every screenshot, then up to four frames spread through each video.
  const likes = (Array.isArray(cl.siteLikes) ? cl.siteLikes : []).filter((e) => e && e.use !== false).slice(0, 12);
  const likeGroups = fair(likes.map((e) => { const fr = (e.frames || []).filter((p) => img(p) && p.startsWith(`${id}/likes/`));
    const spread = fr.length <= 4 ? fr : [0, 1, 2, 3].map((k) => fr[Math.round((k * (fr.length - 1)) / 3)]);
    return [...(e.shots || []).filter((p) => img(p) && p.startsWith(`${id}/likes/`)).slice(0, 4), ...spread]; }), LIKE_PICS);
  const bookLikes = (Array.isArray(cl.bookingLikes) ? cl.bookingLikes : []).filter(Boolean).slice(0, 12);
  const bookGroups = fair(bookLikes.map((x) => (x.files || []).map((f) => String((f && f.path) || "")).filter((p) => img(p) && p.startsWith(`${id}/booking/`))), BOOK_PICS);
  const own = photos.filter((p) => p.own).slice(0, OWN_PICS);
  const jobs = [
    ...likeGroups.flatMap((g, i) => g.map((path, k) => ({ kind: "like", i, k, n: g.length, path }))),
    ...bookGroups.flatMap((g, i) => g.map((path, k) => ({ kind: "book", i, k, n: g.length, path }))),
    ...own.map((p) => ({ kind: "own", p })),
  ];
  const got = await pool(jobs, 8, async (j) => picture(j.kind === "own" ? publicSmall(j.p.url, 400) : await signedSmall(db, j.path, 1568)));
  const blocks = [];
  const head = (text) => blocks.push({ type: "text", text });
  const ok = jobs.map((j, x) => ({ ...j, pic: got[x] })).filter((j) => j.pic);
  const likeOk = ok.filter((j) => j.kind === "like"), bookOk = ok.filter((j) => j.kind === "book"), ownOk = ok.filter((j) => j.kind === "own");
  if (likeOk.length) {
    head("PICTURES OF WEBSITES HE LIKES. This is the direction for the look and the layout. Take the feel, never their words, names, logos or offers.");
    for (const j of likeOk) { const e = likes[j.i];
      head(`Website he likes, example ${j.i + 1}${siteHost(e.url) ? ` (${siteHost(e.url)})` : ""}, picture ${j.k + 1} of ${j.n}${j.k === 0 && e.note ? `. What he likes about it: ${clip(e.note, 300)}` : ""}`);
      blocks.push(j.pic); }
  }
  if (bookOk.length) {
    head("PICTURES OF BOOKING PAGES HE LIKES. Style the Book page and the booking steps in this direction.");
    for (const j of bookOk) { const x = bookLikes[j.i];
      head(`Booking page he likes, example ${j.i + 1}, picture ${j.k + 1} of ${j.n}${j.k === 0 && x.note ? `. What he wants from it: ${clip(x.note, 300)}` : ""}`);
      blocks.push(j.pic); }
  }
  if (ownOk.length) {
    head("SMALL COPIES OF THE BUSINESS'S OWN PHOTOS, so you know what each one shows. On a page, use the address written above it.");
    for (const j of ownOk) { head(`Photo ${j.p.url}${j.p.subject ? ` (${j.p.subject})` : ""}${j.p.label ? ` ${clip(j.p.label, 60)}` : ""}`); blocks.push(j.pic); }
  }
  // The breakpoint after the last picture: everything up to here is the same from one message to the next.
  if (blocks.length) blocks[blocks.length - 1] = { ...blocks[blocks.length - 1], cache_control: CACHE };
  return { blocks, likes: likeOk.length, booking: bookOk.length, photos: ownOk.length };
}

// ── Asking the model ──────────────────────────────────────────────────────────────────────────────────────────
// Streamed: a big answer takes minutes, longer than a single request may wait. Each step down is tried only when the one
// before is turned down as a request (400, 404, 413), which happens at once: the fallback setting, then the newest Opus
// plain, then the Opus before it, then without the pictures (so one bad picture can never stop him working).
// eager_input_streaming stays off on purpose: with it the tool input is no longer checked as it is written, and a page
// whose HTML was silently cut short would still look like a page.
export async function askModel(ai, base, pictures, signal) {
  const noPics = (r) => ({ ...r, messages: r.messages.map((m) => ({ ...m, content: m.content.filter((c) => c.type !== "image") })) });
  const steps = [
    (r) => ai.beta.messages.stream({ ...r, betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" }, { signal }),
    (r) => ai.messages.stream(r, { signal }),
    (r) => ai.messages.stream({ ...r, model: SITE_AI_FALLBACK_MODEL }, { signal }),
    ...(pictures ? [(r) => ai.messages.stream(noPics({ ...r, model: SITE_AI_FALLBACK_MODEL }), { signal })] : []),
  ];
  let last;
  for (let i = 0; i < steps.length; i++) {
    try { return await steps[i](base).finalMessage(); }
    catch (e) { last = e; if (!(e && [400, 404, 413].includes(e.status))) throw e;
      // 🔴 The cache can never stop him working: a request turned down over the moving read point is sent again without it.
      if (e.status === 400 && base.cache_control && /cache/i.test(String(e.message || ""))) { const { cache_control, ...rest } = base; base = rest; i--; console.error("site-ai-background: sending again without the moving cache point:", String(e.message || "").slice(0, 300)); continue; }
      console.error("site-ai-background: stepping down:", e.status, String(e.message || "").slice(0, 300)); }
  }
  throw last;
}

// The rounds (see the note in the handler). Pure apart from `ask` (one model answer) and `progress` (stores what is done
// so far): tested with a stand-in model in verify-site-ai-rounds.
export async function runRounds({ ask, progress = async () => {}, base, convo, draft, layout, photos = [], videos = [], cl = null, t0 = Date.now(), deadline = DEADLINE_MS, maxRounds = MAX_ROUNDS }) {
  const done = [], skipped = [], replies = [];
    let cur = draft, curLayout = layout, suggestions = [], changed = false, cuts = 0, stopped = "", msg = null, fixes = 0, fixing = false;
    const tally = { in: 0, cached: 0, written: 0, out: 0 };
    for (let round = 0; round < maxRounds; round++) {
      const left = deadline - (Date.now() - t0);
      if (round > 0 && left < 150000) { stopped = "time"; break; }
      try { msg = await ask({ ...base, messages: convo }, Math.max(60000, left)); }
      catch (e) { if (round > 0 && done.length) { stopped = /abort|timed? ?out/i.test(String((e && e.message) || e)) ? "time" : "error"; break; } throw e; }
      const u = msg.usage || {}; tally.in += u.input_tokens || 0; tally.cached += u.cache_read_input_tokens || 0; tally.written += u.cache_creation_input_tokens || 0; tally.out += u.output_tokens || 0;
      if (msg.stop_reason === "refusal") { if (done.length) { stopped = "refusal"; break; } throw new Error("refusal"); }
      if (msg.stop_reason === "max_tokens") {
        if (++cuts >= 2) { stopped = "size"; break; }
        const lastMsg = convo[convo.length - 1];
        lastMsg.content = [...lastMsg.content, { type: "text", text: CUT_NOTE }];
        continue;
      }
      cuts = 0;
      const uses = (msg.content || []).filter((c) => c.type === "tool_use" && c.name === "answer");
      const said = (msg.content || []).filter((c) => c.type === "text").map((c) => c.text).join("\n").trim();
      if (!uses.length && !said) { if (done.length) break; throw new Error("The AI didn't answer. Try again."); }
      let more = false;
      const results = [], roundDone = [], roundSkip = [];
      for (const use of (uses.length ? uses : [{ input: { reply: said, suggestions: [], changes: [] } }])) {
        const a = cleanAnswer(use.input);
        const before = cur;
        const applied = applySiteOps(cur, a.changes, { layout: curLayout, photos, videos, cl });
        if (a.changes.length) { cur = applied.draft; curLayout = applied.draft.layout.home; changed = true; }
        done.push(...applied.done); roundDone.push(...applied.done); roundSkip.push(...applied.skipped);
        if (a.reply && a.reply !== "Done.") replies.push(a.reply);
        if (a.suggestions.length) suggestions = a.suggestions;
        more = more || a.more;
        if (use.id) results.push({ type: "tool_result", tool_use_id: use.id, content: roundReport(before, cur, applied) });
      }
      // A fix round redoes what was refused, so its own result is the truth: what it still couldn't do is reported, once.
      if (fixing) skipped.length = 0;
      skipped.push(...roundSkip);
      await progress(done);
      const fix = roundSkip.length > 0 && fixes < MAX_FIXES && uses.length > 0 && results.length > 0;
      if ((!more && !fix) || !uses.length || round === maxRounds - 1) { if (more) stopped = "rounds"; break; }
      fixing = fix; if (fix) fixes++;
      convo.push({ role: "assistant", content: msg.content });
      convo.push({ role: "user", content: [...results, { type: "text", text: fix ? FIX_NOTE : "Carry on with what's left of his message. Set more to false once all of it is done." }] });
    }
  return { done, skipped, replies, suggestions, changed, cur, stopped, tally, msg };
}

export default async (req) => {
  const t0 = Date.now();
  if (req.method !== "POST") return json({ ok: false, error: "Method not allowed" }, 405);
  const jwt = (req.headers.get("authorization") || "").replace(/^Bearer /, "");
  if (!jwt) return json({ ok: false, error: "Not signed in" }, 401);
  const db = createClient(SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
  const { data: u, error: ae } = await db.auth.getUser(jwt);
  if (ae || !u || !u.user) return json({ ok: false, error: "Not signed in" }, 401);
  let body = {}; try { body = await req.json(); } catch (e) {}
  const clientId = String(body.clientId || ""), jobId = String(body.jobId || "").slice(0, 60);
  const { data: row } = await db.from("clients").select("data").eq("id", clientId).maybeSingle();
  if (!row || !row.data) return json({ ok: false, error: "That business could not be found." }, 404);
  const fail = async (error, s = 400) => { await writeJob(db, clientId, { id: jobId, status: "error", finishedAt: new Date().toISOString(), error }); return json({ ok: false, error }, s); };
  if (typeof body.gz === "string") {
    try { body = { ...JSON.parse(gunzipSync(Buffer.from(body.gz, "base64"), { maxOutputLength: 8e6 }).toString("utf8")), clientId, jobId }; }
    catch (e) { return fail("That message didn't come through. Try sending it again."); }
  }
  // His own businesses, and clients on the Signature website (the premium tier the AI editor is part of).
  if (!isOwned(row.data) && termsOf(row.data).tier !== "signature") return fail("The AI editor comes with the Signature website.", 403);
  const cl = { ...row.data, id: clientId };
  const d0 = body.draft || {};
  const draft = { content: d0.content || (cl.website || {}).content || {}, layout: d0.layout || {}, blocks: Array.isArray(d0.blocks) ? d0.blocks : [], photoPick: d0.photoPick || {},
    extraPages: Array.isArray(d0.extraPages) ? d0.extraPages : (((cl.website || {}).extraPages) || []),
    ...((d0.design || (cl.website || {}).design) ? { design: d0.design || cl.website.design } : {}),
    headerLogo: (d0.headerLogo || (cl.website || {}).headerLogo) === "icon" ? "icon" : "main" };
  // A client's extra pages are paid for (KB website-builder): past what their agreement includes, a new page is a paid
  // extra. The AI says so and still builds it in the draft when asked; the OS asks again before it is saved. (The count
  // of pages the site has now is in the state below, so this line stays the same from one message to the next.)
  const owned = isOwned(cl), allow = owned ? Infinity : extraPageAllowance(termsOf(cl)), price = termsOf(cl).extraPagePrice;
  const pageRule = owned ? "" : `This is a client's website. Their agreement includes ${allow} extra page${allow === 1 ? "" : "s"}. If he asks for a page past that, tell him in one line that it's a paid extra page${price ? ` (${"$" + price} each on their agreement)` : ""} and needs adding to what they pay before it goes live, then build it if he still wants it.`;
  // The photos it may use: their own (minus any he switched off for the website) and the site's background photos.
  const off = new Set((Array.isArray(d0.photoOff) ? d0.photoOff : ((cl.website || {}).photoOff || [])).map((x) => String(x).split("?")[0]));
  const photos = [
    ...((cl.mediaLibrary || []).filter((m) => isPhotoImg(m) && /^https:\/\//.test(m.url || "") && !off.has(String(m.url).split("?")[0]))
      .map((m) => ({ url: m.url, own: true, subject: String(m.subject || "").slice(0, 30), label: String(m.label || "").slice(0, 60) }))),
    ...((((cl.website || {}).stock) || []).filter((x) => x && /^https:\/\//.test(x.url || "")).map((x) => ({ url: x.url, own: false, label: String(x.alt || "").slice(0, 60) }))),
  ];
  const videos = (cl.mediaLibrary || []).filter((m) => m && m.category === "video" && /^https:\/\//.test(m.url || "")).map((m) => m.url);
  const layout = homeLayout({ ...cl, website: { ...(cl.website || {}), layout: draft.layout, blocks: draft.blocks } });
  const bookOn = bookingOn(cl);
  // What its stylesheet styles: the header, phone menu and footer drawn around every page, a page of the base design
  // (for pages it has not built yet), and the booking steps. Drawn from the draft without its own pages.
  let structure = "", pageStructure = "", bookStructure = "";
  try {
    const dcl = { ...cl, website: { ...(cl.website || {}), content: draft.content, layout: draft.layout, blocks: draft.blocks, photoPick: draft.photoPick, extraPages: draft.extraPages,
      ...(draft.design ? { design: { ...draft.design, pages: {} } } : {}) } };
    const view = { base: "https://preview.invalid", theme: draft.design ? "custom" : undefined, noindex: true };
    const mainOf = (h) => { const a = h.indexOf("<main"), b = h.indexOf("</main>"); return a >= 0 && b > a ? h.slice(a, b + 7) : ""; };
    const home = renderSite(dcl, "home", view);
    const a = home.indexOf("<main"), b = home.indexOf("</main>");
    structure = designStructure(a >= 0 && b > a ? `${home.slice(0, a)}<main>(the page)</main>${home.slice(b + 7)}` : home, 9000);
    pageStructure = designStructure(mainOf(home), 9000);
    if (bookOn) bookStructure = designStructure(mainOf(renderSite(dcl, "book", view)), 7000);
  } catch (e) { console.error("site-ai-background: structure:", e.message); }

  // The conversation, his messages and its answers (with what it changed, so it remembers), starting with him.
  const turns = [];
  const sent = Array.isArray(body.messages) ? body.messages : [];
  for (const m of sent.slice(-MAX_TURNS)) {
    const role = m && m.role === "assistant" ? "assistant" : "user", text = String((m && m.text) || "").slice(0, TURN_CHARS).trim();
    if (!text) continue;
    if (turns.length && turns[turns.length - 1].role === role) turns[turns.length - 1].text += `\n\n${text}`; else turns.push({ role, text });
  }
  while (turns.length && turns[0].role !== "user") turns.shift();
  if (!turns.length || turns[turns.length - 1].role !== "user") return fail("Say what you'd like changed.");

  await writeJob(db, clientId, { id: jobId, status: "running", startedAt: new Date().toISOString() });
  try {
    const pics = await gatherPictures(db, cl, photos);
    const messages = turns.map((t) => ({ role: t.role, content: [{ type: "text", text: t.text }] }));
    const last = messages[messages.length - 1];
    last.content = [{ type: "text", text: siteAIState({ draft, layout, bookOn, structure, pageStructure, bookStructure }) }, { type: "text", text: `HIS MESSAGE\n${turns[turns.length - 1].text}` }];
    messages[0].content = [...pics.blocks, ...messages[0].content];
    // 🔴 WHAT IT HAS ALREADY READ IS REREAD FROM THE CACHE (Bryson, 2026-12-31: "Cut the AI costs"). Four read points, the
    // most a request may carry: the instructions (system, 1 hour), the pictures (gatherPictures, 1 hour), the end of the
    // conversation so far (here, 1 hour: he reads the preview between messages), and a moving one at the end of the newest
    // message (top level, 5 minutes) so each round rereads the round before it. A cache read costs a twentieth of fresh
    // input on this model. Longer lived entries come first, as the API requires. The site as it is now (the state) and his
    // new message stay after the history point: they change every message.
    markHistory(messages, sent.length + 2 <= MAX_TURNS);
    // 🔴 NO FORCED TOOL. These models refuse a forced tool_choice with an error (KB website-builder), which once made every
    // message here fail. It is asked to answer with the tool (auto); a plain text answer is still shown, with no changes.
    // Effort "high": xhigh cost about two and a half times as much for a point or two more (pricing page, 2026-12-31), and
    // the thinking rules in the prompt carry the "think for itself" upgrade.
    const base = { model: SITE_AI_MODEL, max_tokens: MAX_OUT, thinking: { type: "adaptive" }, output_config: { effort: "high" }, cache_control: { type: "ephemeral" },
      system: [{ type: "text", text: `${siteAISystem(cl, { photos, pageRule, pictures: pics })}\n\n${NO_DASH_RULE}`, cache_control: CACHE }],
      tools: [SITE_AI_TOOL], tool_choice: { type: "auto" }, messages };
    const ai = new Anthropic({ maxRetries: 1, timeout: DEADLINE_MS });
    // 🔴 ROUNDS (Bryson, 2026-12-31: "the website ai needs to be able to handle multiple tasks"). One answer has a size
    // limit, so a message with several asks is worked through in rounds: each answer's changes are applied at once, it is
    // told what landed (and the pages as they now are), and it carries on while it says there is more. An answer cut off
    // by the size limit is thrown away whole (a half written page is worse than none) and it is asked to do the same in
    // smaller pieces, KEEPING everything earlier rounds did. The round loop is append-only (thinking blocks are passed
    // back unchanged), and the one message ever edited is the last one of his, after the last answer.
    const R = await runRounds({ base, convo: messages, draft, layout, photos, videos, cl, t0,
      ask: (req, ms) => askModel(ai, req, pics.blocks.length > 0, AbortSignal.timeout(ms)),
      progress: (done) => writeJob(db, clientId, { id: jobId, status: "running", startedAt: new Date(t0).toISOString(), progress: done.slice(-12) }) });
    const { done, skipped, replies, suggestions, changed, cur, stopped, tally, msg } = R;
    if (!done.length && !replies.length) {
      await writeJob(db, clientId, { id: jobId, status: "done", finishedAt: new Date().toISOString(),
        reply: stopped === "time" ? "That took too long, so I didn't change anything. Try asking for a smaller piece first." : "That was too big to build in one go, so I didn't change anything. Ask for one page at a time, or one change at a time.",
        suggestions: ["Design the look and build just the home page"], done: [], skipped: [], draft: null });
      return json({ ok: true }, 202);
    }
    const tail = stopped && stopped !== "refusal" ? " I got through part of what you asked and kept all of it. Tap Carry on and I'll do the rest." : stopped === "refusal" ? " I stopped before one of the changes. Try putting that part another way." : "";
    const a = { reply: `${replies.join("\n\n").slice(0, 4000) || (changed ? "Done." : "")}${tail}`.trim(),
      suggestions: stopped && stopped !== "refusal" ? ["Carry on", ...suggestions].slice(0, 4) : suggestions };
    const applied = { draft: cur };
    // The house writing rules on the words only, never on a link or photo address. (The pages it built were cleaned
    // word by word when they were applied.)
    applied.draft.content = humanizeDeep(applied.draft.content);
    applied.draft.blocks = applied.draft.blocks.map((b) => ({ ...b, ...(b.heading != null ? { heading: humanize(b.heading) } : {}), ...(b.body != null ? { body: String(b.body).split(/\n\s*\n/).map((p) => humanize(p)).filter(Boolean).join("\n\n") } : {}),
      ...(b.text != null ? { text: humanize(b.text) } : {}), ...(b.note != null ? { note: humanize(b.note) } : {}),
      ...(b.items ? { items: b.items.map((i) => ({ ...i, name: humanize(i.name), text: humanize(i.text) })) } : {}), ...(b.places ? { places: b.places.map((x) => humanize(x)) } : {}),
      ...(b.people ? { people: b.people.map((x) => ({ ...x, name: humanize(x.name), role: humanize(x.role) })) } : {}) }));
    applied.draft.extraPages = applied.draft.extraPages.map((p) => ({ ...p, title: humanize(p.title), content: humanizeDeep(p.content) }));
    const over = !owned && applied.draft.extraPages.length > allow && applied.draft.extraPages.length > draft.extraPages.length;
    if (over) skipped.push(`Heads up: that's ${applied.draft.extraPages.length} extra pages and their agreement includes ${allow}. The extra one is a paid page${price ? ` (${"$" + price} each)` : ""}, so add it to their agreement before you save.`);
    console.log("site-ai-background:", msg && msg.model, "in", tally.in, "cached", tally.cached, "written", tally.written, "out", tally.out, "done", done.length, "stopped", stopped || "-", "pictures", pics.blocks.filter((x) => x.type === "image").length, "secs", Math.round((Date.now() - t0) / 1000));
    await writeJob(db, clientId, { id: jobId, status: "done", finishedAt: new Date().toISOString(),
      reply: humanize(a.reply), suggestions: a.suggestions.map((x) => humanize(x)), done, skipped,
      draft: changed ? applied.draft : null });
  } catch (e) {
    const m = String((e && e.message) || e);
    console.error("site-ai-background failed:", m);
    await writeJob(db, clientId, { id: jobId, status: "error", finishedAt: new Date().toISOString(),
      error: /credit balance|billing/i.test(m) ? "The AI account is out of credits. Add credits in the Anthropic console, then try again."
        : /abort|timed? ?out/i.test(m) ? "That took too long to build. Ask for one page at a time, starting with the home page."
        : m === "refusal" ? "The AI wouldn't make that change. Try putting it another way."
        : "The AI couldn't answer just now. Try again in a minute." });
  }
  return json({ ok: true }, 202);
};
