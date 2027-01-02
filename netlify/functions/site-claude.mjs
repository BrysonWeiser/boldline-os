// 🔴 THE WEBSITE AI, ANSWERED BY CLAUDE ON BRYSON'S OWN PLAN (Bryson, 2027-01-01: "lets make it only you. i dont want to
// spend more money if i dont have to" + "keep the os the same look as it is now just instead you do all the back end stuff"
// + "what if when i press send it sends straight to you"). KB site-claude.
// The Website tab's "Ask the AI" box looks and works exactly as before. Pressing send no longer calls the paid robot
// (site-ai-background.mjs): the request is QUEUED here, and a Claude Code session on his plan (the "listener", kept open
// and waiting, with an hourly backup check) picks it up within about a minute, builds it, checks it at phone, tablet and
// computer size, and hands back an answer in the robot's exact shape on `data.siteAiJob`, so the OS shows it the same way.
// Waiting costs nothing; only real work uses his plan. No paid API credits are spent here at all.
//
// Two kinds of caller:
//  - The OS, with his signed-in session:   ask | status | make-key
//  - Claude, with the private key (header x-claude-site-key; he makes it once with "Connect Claude" and pastes it into the
//    secure box the Claude app shows, so it is saved on his Claude environment and never written in the repo or the chat):
//    ping | claim | progress | finish | fail
// 🔴 Claude can never make anything live. Its one write is the answer on `siteAiJob` (a DRAFT the OS previews); only his Save
// button changes the website. Its changes go through the same applySiteOps checks as the robot's, on this server.
// 🔴 The key is stored only as a hash. It reaches his businesses' website requests, nothing else.
import { gunzipSync } from "node:zlib";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "../lib/report-shared.mjs";
import { humanize, NO_DASH_RULE } from "../lib/humanize.mjs";
import { SITE_AI_TOOL, siteAISystem, siteAIState, applySiteOps, cleanAnswer } from "../lib/site-ai.mjs";
import { siteAiAllowed, writeJob, pictureJobs, PICTURE_SECTIONS, prepareSiteJob, finishSiteDraft, OWNER_FILES } from "../lib/site-job.mjs";

export const KEY_FILE = "_claude/key.json", LISTENER_FILE = "_claude/listener.json";
export const READY_MS = 150 * 1000;              // the listener checks in every 30 seconds; silent this long means asleep
export const STALE_MS = 40 * 60 * 1000;          // a job claimed this long ago and never finished is offered again
const reqPath = (clientId, jobId) => `${clientId}/claude/${jobId}.json`;
export const hashKey = (k) => createHash("sha256").update(String(k || ""), "utf8").digest("hex");
const json = (b, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "content-type": "application/json", "cache-control": "no-store" } });

async function readJson(db, path) {
  try { const { data, error } = await db.storage.from(OWNER_FILES).download(path); if (error || !data) return null; return JSON.parse(await data.text()); }
  catch (e) { return null; }
}
async function writeJson(db, path, obj) {
  await db.storage.createBucket(OWNER_FILES, { public: false }).catch(() => {});
  const { error } = await db.storage.from(OWNER_FILES).upload(path, new Blob([JSON.stringify(obj)], { type: "application/json" }), { upsert: true, contentType: "application/json" });
  if (error) throw new Error(error.message);
}
// Only ever overwrites the job it was given: a newer message from him (a new job id) is never replaced by an older answer.
async function writeJobIf(db, clientId, jobId, job) {
  const { data: row } = await db.from("clients").select("data").eq("id", clientId).maybeSingle();
  const cur = row && row.data && row.data.siteAiJob;
  if (!cur || cur.id !== jobId) return false;
  await writeJob(db, clientId, job); return true;
}
let keyCache = { at: 0, hash: "" };
async function keyOk(db, given) {
  if (!given || given.length < 20) return false;
  if (Date.now() - keyCache.at > 60000) { const k = await readJson(db, KEY_FILE); keyCache = { at: Date.now(), hash: (k && k.hash) || "" }; }
  if (!keyCache.hash) return false;
  const a = Buffer.from(hashKey(given), "hex"), b = Buffer.from(keyCache.hash, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}
export const listenerReady = (l, now = Date.now()) => !!(l && l.lastSeen && now - Date.parse(l.lastSeen) < READY_MS);
// What is waiting: queued jobs, and any Claude claimed but never finished (the session stopped mid-build).
export const isPending = (job, now = Date.now()) => !!job && (job.status === "queued" || (job.status === "running" && job.by === "claude" && now - Date.parse(job.startedAt || 0) > STALE_MS));

// Everything needed to answer one request, the same material the robot is given.
async function loadJob(db, clientId, jobId) {
  const { data: row } = await db.from("clients").select("data").eq("id", clientId).maybeSingle();
  if (!row || !row.data) return { error: "That business could not be found." };
  const cl = { ...row.data, id: clientId };
  const body = await readJson(db, reqPath(clientId, jobId));
  if (!body) return { error: "That request is gone (he may have sent a newer one)." };
  const job = prepareSiteJob(cl, body);
  if (job.error) return { error: job.error };
  return { cl, job, current: row.data.siteAiJob || null };
}

export default (req) => handle(req, createClient(SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY));
// `db` is handed in so verify-site-claude can drive every path against a stand-in database.
export async function handle(req, db) {
  if (req.method !== "POST") return json({ ok: false, error: "Method not allowed" }, 405);
  let body = {}; try { body = await req.json(); } catch (e) {}
  const action = String(body.action || "");
  const now = Date.now();

  // ── Claude, with the key ───────────────────────────────────────────────────────────────────────────────────────
  if (["ping", "claim", "progress", "finish", "fail"].includes(action)) {
    if (!(await keyOk(db, req.headers.get("x-claude-site-key") || ""))) return json({ ok: false, error: "Wrong or missing key" }, 401);
    const clientId = String(body.clientId || ""), jobId = String(body.jobId || "").slice(0, 60);
    if (action === "ping") {
      if (body.beat !== false) await writeJson(db, LISTENER_FILE, { lastSeen: new Date(now).toISOString(), id: String(body.id || "").slice(0, 80) }).catch(() => {});
      const { data, error } = await db.from("clients").select("id, data->siteAiJob, data->name").in("data->siteAiJob->>status", ["queued", "running"]);
      if (error) return json({ ok: false, error: "Could not check just now." }, 500);
      const pending = (data || []).filter((r) => isPending(r.siteAiJob, now)).map((r) => ({ clientId: r.id, jobId: r.siteAiJob.id, name: r.name || "", queuedAt: r.siteAiJob.queuedAt || "" }));
      return json({ ok: true, pending });
    }
    const L = await loadJob(db, clientId, jobId);
    if (L.error) return json({ ok: false, error: L.error }, 404);
    const { cl, job, current } = L;
    if (!current || current.id !== jobId) return json({ ok: false, error: "He has sent a newer message since, so this one is no longer wanted." }, 409);
    if (action === "claim") {
      if (!isPending(current, now)) return json({ ok: false, error: "Already being worked on." }, 409);
      await writeJob(db, clientId, { id: jobId, status: "running", by: "claude", queuedAt: current.queuedAt || "", startedAt: new Date(now).toISOString() });
      const { jobs } = await pictureJobs(db, cl, job.photos);
      const got = jobs.filter((j) => j.url);
      const counts = { likes: got.filter((j) => j.kind === "like").length, booking: got.filter((j) => j.kind === "book").length, photos: got.filter((j) => j.kind === "own").length };
      return json({ ok: true, clientId, jobId, name: cl.name || "",
        system: `${siteAISystem(cl, { photos: job.photos, pageRule: job.pageRule, pictures: counts })}\n\n${NO_DASH_RULE}`,
        state: siteAIState({ draft: job.draft, layout: job.layout, bookOn: job.bookOn, structure: job.structure, pageStructure: job.pageStructure, bookStructure: job.bookStructure }),
        turns: job.turns, pictures: got.map((j) => ({ section: PICTURE_SECTIONS[j.kind], label: j.label, url: j.url })),
        tool: SITE_AI_TOOL, client: cl, draft: job.draft, layout: job.layout, photos: job.photos, videos: job.videos });
    }
    if (current.status !== "running" || current.by !== "claude") return json({ ok: false, error: "Claim it first." }, 409);
    if (action === "progress") {
      await writeJobIf(db, clientId, jobId, { ...current, progress: (Array.isArray(body.done) ? body.done : []).map((x) => String(x).slice(0, 200)).slice(-12) });
      return json({ ok: true });
    }
    if (action === "fail") {
      await writeJobIf(db, clientId, jobId, { id: jobId, status: "error", finishedAt: new Date().toISOString(), error: humanize(String(body.error || "Claude couldn't finish that one. Try sending it again.")).slice(0, 400) });
      await db.storage.from(OWNER_FILES).remove([reqPath(clientId, jobId)]).catch(() => {});
      return json({ ok: true });
    }
    // finish: the answers are applied HERE, through the same checks as the robot's, so nothing Claude sends can skip them.
    const answers = (Array.isArray(body.answers) ? body.answers : [body.answer]).filter(Boolean).slice(0, 12);
    if (!answers.length) return json({ ok: false, error: "No answer" }, 400);
    let cur = job.draft, curLayout = job.layout, changed = false, suggestions = [];
    const done = [], skipped = [], replies = [];
    for (const raw of answers) {
      const a = cleanAnswer(raw);
      const applied = applySiteOps(cur, a.changes, { layout: curLayout, photos: job.photos, videos: job.videos, cl });
      if (a.changes.length) { cur = applied.draft; curLayout = applied.draft.layout.home; changed = true; }
      done.push(...applied.done); skipped.push(...applied.skipped);
      if (a.reply && a.reply !== "Done.") replies.push(a.reply);
      if (a.suggestions.length) suggestions = a.suggestions;
    }
    if (body.dry) return json({ ok: true, dry: true, done, skipped, changed });
    const draft = changed ? finishSiteDraft(cur, job, skipped) : null;
    const reply = replies.join("\n\n").slice(0, 4000) || (changed ? "Done." : "");
    const wrote = await writeJobIf(db, clientId, jobId, { id: jobId, status: "done", by: "claude", finishedAt: new Date().toISOString(),
      reply: humanize(reply), suggestions: suggestions.map((x) => humanize(x)), done, skipped, draft });
    if (wrote) await db.storage.from(OWNER_FILES).remove([reqPath(clientId, jobId)]).catch(() => {});
    return json({ ok: wrote, done, skipped, changed, ...(wrote ? {} : { error: "He sent a newer message, so this answer was not stored." }) }, wrote ? 200 : 409);
  }

  // ── The OS, with his session ───────────────────────────────────────────────────────────────────────────────────
  const jwt = (req.headers.get("authorization") || "").replace(/^Bearer /, "");
  if (!jwt) return json({ ok: false, error: "Not signed in" }, 401);
  const { data: u, error: ae } = await db.auth.getUser(jwt);
  if (ae || !u || !u.user) return json({ ok: false, error: "Not signed in" }, 401);

  if (action === "status") {
    const [k, l] = await Promise.all([readJson(db, KEY_FILE), readJson(db, LISTENER_FILE)]);
    return json({ ok: true, connected: !!(k && k.hash), ready: listenerReady(l, now), lastSeen: (l && l.lastSeen) || "" });
  }
  if (action === "make-key") {
    // Shown once to him, stored only as a hash. Making a new one switches the old one off.
    const key = `bl_${randomBytes(24).toString("base64url")}`;
    await writeJson(db, KEY_FILE, { hash: hashKey(key), createdAt: new Date(now).toISOString() });
    keyCache = { at: 0, hash: "" };
    return json({ ok: true, key });
  }
  if (action === "ask") {
    const clientId = String(body.clientId || ""), jobId = String(body.jobId || "").slice(0, 60);
    if (!/^[\w-]{4,60}$/.test(jobId)) return json({ ok: false, error: "That message didn't come through. Try sending it again." }, 400);
    const { data: row } = await db.from("clients").select("data").eq("id", clientId).maybeSingle();
    if (!row || !row.data) return json({ ok: false, error: "That business could not be found." }, 404);
    if (!siteAiAllowed(row.data)) return json({ ok: false, error: "The AI editor comes with the Signature website." }, 403);
    let msg = body;
    if (typeof body.gz === "string") {
      try { msg = JSON.parse(gunzipSync(Buffer.from(body.gz, "base64"), { maxOutputLength: 8e6 }).toString("utf8")); }
      catch (e) { return json({ ok: false, error: "That message didn't come through. Try sending it again." }, 400); }
    }
    const request = { draft: msg.draft || {}, messages: Array.isArray(msg.messages) ? msg.messages : [] };
    const check = prepareSiteJob({ ...row.data, id: clientId }, request);
    if (check.error) return json({ ok: false, error: check.error }, 400);
    try { await writeJson(db, reqPath(clientId, jobId), { ...request, queuedAt: new Date(now).toISOString() }); }
    catch (e) { return json({ ok: false, error: "Couldn't save that for Claude just now. Try again in a minute." }, 500); }
    await writeJob(db, clientId, { id: jobId, status: "queued", by: "claude", queuedAt: new Date(now).toISOString() });
    const l = await readJson(db, LISTENER_FILE);
    return json({ ok: true, queued: true, ready: listenerReady(l, now) });
  }
  return json({ ok: false, error: "Unknown action" }, 400);
}
