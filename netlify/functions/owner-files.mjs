// Files and "websites I like" for Bryson's own businesses (Bryson, 2026-12-13: "build a way for me to be able to upload
// files videos etc for my other businesses section in the os I also want a way to be able to upload example sites that
// I like"). KB `owner-files`.
//
// Signed in as the owner only, and only for a record that is one of HIS businesses (internal + owned). Everything is
// stored in a PRIVATE bucket: a file is opened through a link that lasts one hour, never a public address, because
// these can be contracts, tax papers or partner agreements. The list itself lives on the record and is saved by the
// OS (this function never writes the record), so an open screen can never be raced.
//
//   POST { action:"sign",   clientId, filename, folder:"files"|"likes"|"booking" }  -> { signedUrl, path }   (upload, 50 MB cap)
//   POST { action:"confirm",clientId, path, name, size, type }            -> { file }              (a cleaned list entry)
//   POST { action:"open",   clientId, paths:[...], download? }            -> { urls: { path: url } } (one hour)
//   POST { action:"delete", clientId, paths:[...] }                       -> { ok }
//   POST { action:"study",  clientId, like }                              -> { like }              (AI reads it)
//   POST { action:"study-booking", clientId, example }                    -> { read }              (AI describes a booking example)
import { createClient } from "@supabase/supabase-js";
import Anthropic from "@anthropic-ai/sdk";
import { SUPABASE_URL } from "../lib/report-shared.mjs";
import { cleanFile, cleanLike, STUDY_PROMPT, parseStudy, pageSummary, SHOT_MAX, FRAME_MAX } from "../lib/site-likes.mjs";
import { fetchPage } from "../lib/brand-read.mjs";

export const BUCKET = "owner-files";
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const safeName = (n) => String(n || "file").replace(/[^a-zA-Z0-9._-]/g, "_").slice(-120);

// A path may only be one this business owns, in one of its folders ("booking": examples of the booking page he wants).
export const ownPath = (id, p) => { const s = String(p || ""); return (s.startsWith(`${id}/files/`) || s.startsWith(`${id}/likes/`) || s.startsWith(`${id}/booking/`)) && !s.includes(".."); };
// What the AI is asked about a booking example (Bryson, 2026-12-22: "send pictrues or video examples of what i want for
// the booking system on the webistes"). Plain words he can check against what he meant, and that a later design pass
// can follow. Written without dashes, because a model mirrors the style it is given.
export const BOOKING_STUDY_PROMPT = `These are screenshots of an online booking page a business owner likes, for the booking page on his own website. Describe what makes it work, in plain words, as short lines starting with "- ":
- how the steps are laid out (one page or step by step, what comes first)
- how the choices look (cards, list, photos on each option, prices shown how)
- how picking a day and a time works
- the look: colours, corners, spacing, type, anything that stands out
- one line on what to copy first
No more than 9 lines. No dashes inside a line, no emojis, no headings.`;

async function owner(req, supabase) {
  const h = req.headers.get("authorization") || "";
  const jwt = h.startsWith("Bearer ") ? h.slice(7) : "";
  if (!jwt) return false;
  const { data, error } = await supabase.auth.getUser(jwt);
  return !error && !!(data && data.user);
}

export default async (req) => {
  if (req.method !== "POST") return json({ ok: false, error: "Method not allowed" }, 405);
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return json({ ok: false, error: "Storage isn't set up." }, 500);
  const db = createClient(SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
  if (!(await owner(req, db))) return json({ ok: false, error: "Sign in again." }, 401);
  let body; try { body = JSON.parse((await req.text()) || "{}"); } catch { return json({ ok: false, error: "Invalid JSON" }, 400); }

  const id = String(body.clientId || "");
  const { data: row } = await db.from("clients").select("id, data").eq("id", id).maybeSingle();
  const cl = row && row.data;
  if (!cl || !(cl.internal && cl.owned)) return json({ ok: false, error: "That's only for your own businesses." }, 404);
  const action = String(body.action || "");

  if (action === "sign") {
    const folder = body.folder === "likes" ? "likes" : body.folder === "booking" ? "booking" : "files";
    const path = `${id}/${folder}/${Date.now()}-${safeName(body.filename)}`;
    await db.storage.createBucket(BUCKET, { public: false }).catch(() => {});
    const { data, error } = await db.storage.from(BUCKET).createSignedUploadUrl(path);
    if (error) { console.error("owner-files sign:", error.message); return json({ ok: false, error: "Couldn't start the upload. Try again." }, 500); }
    return json({ ok: true, signedUrl: data.signedUrl, path });
  }

  if (action === "confirm") {
    const file = cleanFile({ ...body, addedAt: new Date().toISOString() }, id);
    if (!file) return json({ ok: false, error: "That file isn't in this business's folder." }, 400);
    return json({ ok: true, file });
  }

  const paths = (Array.isArray(body.paths) ? body.paths : []).map(String).filter((p) => ownPath(id, p)).slice(0, 60);

  if (action === "open") {
    const urls = {};
    for (const p of paths) {
      const name = body.download ? (String(p).split("/").pop() || "file").replace(/^\d+-/, "") : undefined;
      // A preview asks for a small copy, so the OS never decodes a full phone photo for a 42px square (KB os-photo-weight).
      const opts = name ? { download: name } : body.thumb && /\.(png|jpe?g|webp)$/i.test(p) ? { transform: { width: 240, height: 240, resize: "cover", quality: 70 } } : undefined;
      const { data } = await db.storage.from(BUCKET).createSignedUrl(p, 3600, opts);
      if (data && data.signedUrl) urls[p] = data.signedUrl;
    }
    return json({ ok: true, urls });
  }

  if (action === "delete") {
    if (!paths.length) return json({ ok: true });
    const { error } = await db.storage.from(BUCKET).remove(paths);
    if (error) console.error("owner-files delete:", error.message);
    return json({ ok: true });
  }

  if (action === "study") {
    const like = cleanLike(body.like, id);
    const content = [];
    for (const p of [...like.shots.slice(0, SHOT_MAX), ...like.frames.slice(0, FRAME_MAX)]) {
      const { data } = await db.storage.from(BUCKET).createSignedUrl(p, 600);
      if (data && data.signedUrl && /\.(png|jpe?g|webp|gif)$/i.test(p)) content.push({ type: "image", source: { type: "url", url: data.signedUrl } });
    }
    // Frames from a screen recording come in order, so the model can tell how the page moves and scrolls.
    const framesNote = like.frames.length ? `\nThe last ${Math.min(like.frames.length, FRAME_MAX)} pictures are stills taken in order from a screen recording of the site, scrolling from top to bottom. Use them to describe how it moves and how the sections flow too.` : "";
    let summary = "";
    if (like.url) { const page = await fetchPage(like.url); if (!page.error) summary = pageSummary(page.html); }
    if (!content.length && !summary) return json({ ok: false, error: like.url ? "That site doesn't let us look at it automatically. Add a screenshot or two and it can be read from those." : "Add a link or a screenshot first." }, 400);
    content.push({ type: "text", text: `${STUDY_PROMPT}${like.url ? `\n\nThe site: ${like.url}` : ""}${summary ? `\nWhat the page says about itself:\n${summary}` : ""}${like.note ? `\nWhat the owner likes about it: ${like.note}` : ""}${framesNote}${content.length ? "" : "\nThere are no screenshots, so go on the page's own words and say only what they tell you."}` });
    const ai = new Anthropic();
    const t0 = Date.now();
    for (const model of ["claude-sonnet-5-5", "claude-sonnet-5"]) {
      if (Date.now() - t0 > 8000) break;   // a page has about 26 seconds; never start a second try that can't finish
      try {
        const msg = await ai.messages.create({ model, max_tokens: 700, messages: [{ role: "user", content }] }, { timeout: 18000, maxRetries: 0 });
        const read = parseStudy((msg.content || []).filter((c) => c.type === "text").map((c) => c.text).join(""));
        if (read.design) return json({ ok: true, like: { ...like, ...read } });
      } catch (e) { console.error("owner-files study:", model, e.message); }
    }
    return json({ ok: false, error: "Couldn't read that one just now. It's saved, so try Read it again later." }, 502);
  }

  if (action === "study-booking") {
    const ex = body.example || {};
    const shots = (Array.isArray(ex.files) ? ex.files : []).map((f) => String((f && f.path) || "")).filter((p) => ownPath(id, p) && p.startsWith(`${id}/booking/`) && /\.(png|jpe?g|webp|gif)$/i.test(p)).slice(0, SHOT_MAX);
    if (!shots.length) return json({ ok: false, error: "The AI can read pictures, not videos. Add a screenshot (a frame from the video works) and it can describe it." }, 400);
    const content = [];
    for (const p of shots) { const { data } = await db.storage.from(BUCKET).createSignedUrl(p, 600); if (data && data.signedUrl) content.push({ type: "image", source: { type: "url", url: data.signedUrl } }); }
    const note = String(ex.note || "").replace(/\s+/g, " ").trim().slice(0, 600);
    content.push({ type: "text", text: `${BOOKING_STUDY_PROMPT}${note ? `\nWhat he likes about it: ${note}` : ""}` });
    const ai = new Anthropic();
    const t0 = Date.now();
    for (const model of ["claude-sonnet-5-5", "claude-sonnet-5"]) {
      if (Date.now() - t0 > 8000) break;
      try {
        const msg = await ai.messages.create({ model, max_tokens: 500, messages: [{ role: "user", content }] }, { timeout: 18000, maxRetries: 0 });
        const read = (msg.content || []).filter((c) => c.type === "text").map((c) => c.text).join("").replace(/[\u2014\u2013]/g, ",").trim().slice(0, 1500);
        if (read) return json({ ok: true, read });
      } catch (e) { console.error("owner-files study-booking:", model, e.message); }
    }
    return json({ ok: false, error: "Couldn't read it just now. It's saved, so try again later." }, 502);
  }

  return json({ ok: false, error: "Unknown action" }, 400);
};
