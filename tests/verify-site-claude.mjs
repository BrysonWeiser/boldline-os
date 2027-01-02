// 🔴 THE WEBSITE AI IS CLAUDE ON BRYSON'S PLAN (Bryson, 2027-01-01: "lets make it only you. i dont want to spend more money
// if i dont have to", "keep the os the same look as it is now just instead you do all the back end stuff", "what if when i
// press send it sends straight to you"). KB site-claude. Drives netlify/functions/site-claude.mjs against a stand-in
// database through the whole loop: he sends, the listener sees it, Claude claims it (getting the robot's exact brief and
// pictures), checks an answer without storing it, finishes, and the OS's existing poll shows it. Then the guards: the key,
// a newer message wins, Claude never writes the website, a stopped build is offered again. Then the OS wiring and the
// Claude side (scripts/site-claude.mjs check renders and page-checks an answer locally).
// Run: node tests/verify-site-claude.mjs
import { readFileSync, writeFileSync, mkdtempSync, existsSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
let pass = 0; const fails = [];
const ok = (what, cond, detail = "") => { if (cond) pass++; else fails.push(`${what}${detail ? " — " + JSON.stringify(detail).slice(0, 400) : ""}`); };
const src = (f) => readFileSync(new URL(f, import.meta.url), "utf8");
const SC = await import("../netlify/functions/site-claude.mjs");
const UI = src("../index.html"), FN = src("../netlify/functions/site-claude.mjs"), SCRIPT = src("../scripts/site-claude.mjs"), SKILL = src("../.claude/skills/website-requests/SKILL.md");

// ── A stand-in database: the clients table (JSON data column), file storage and sign-in ──────────────────────────────
function fakeDb(rows) {
  const files = new Map(), updates = [];
  const get = (o, p) => p.split("->").reduce((x, k) => x && x[k.replace(/^>/, "")], o);
  const db = {
    files, updates, rows,
    auth: { getUser: async (jwt) => jwt === "good-session" ? { data: { user: { id: "owner" } }, error: null } : { data: null, error: { message: "bad" } } },
    from(table) { if (table !== "clients") throw new Error("only clients: " + table);
      const q = { f: [], sel: "data" };
      const run = () => Object.entries(rows).filter(([id, data]) => q.f.every((fn) => fn(id, data)));
      const api = {
        select(s) { q.sel = s; return api; },
        eq(col, v) { q.f.push((id, data) => col === "id" ? id === v : get({ data }, col.replace(/->>/g, "->")) === v); return api; },
        in(col, vs) { q.f.push((id, data) => vs.includes(get({ data }, col.replace(/->>/g, "->")))); return api; },
        async maybeSingle() { const r = run()[0]; return { data: r ? { data: structuredClone(r[1]) } : null, error: null }; },
        update(patch) { return { eq: async (col, v) => { updates.push({ id: v, patch }); rows[v] = structuredClone(patch.data); return { error: null }; } }; },
        then(res) { const out = run().map(([id, data]) => q.sel.startsWith("id,") ? { id, siteAiJob: structuredClone(data.siteAiJob), name: data.name } : { id, data }); return Promise.resolve({ data: out, error: null }).then(res); },
      };
      return api; },
    storage: {
      createBucket: async () => ({}),
      from() { return {
        upload: async (path, blob) => { files.set(path, await blob.text()); return { error: null }; },
        download: async (path) => files.has(path) ? { data: { text: async () => files.get(path) }, error: null } : { data: null, error: { message: "nope" } },
        remove: async (paths) => { paths.forEach((p) => files.delete(p)); return { error: null }; },
        createSignedUrl: async (path) => ({ data: { signedUrl: `https://abc.supabase.co/storage/v1/object/sign/owner-files/${path}?token=t` } }),
      }; },
    },
  };
  return db;
}
const U = "https://abc.supabase.co/storage/v1/object/public/client-media/cv/";
const covet = () => ({ name: "Covet Detailing", niche: "Auto Detailing", owned: true, internal: true, landingSlug: "covet", businessPhone: "(602) 555-0100",
  campaignSetup: { serviceArea: "Gilbert, Chandler, Mesa" }, intake: { how: "call" }, contactWays: "phone",
  mediaLibrary: [0, 1, 2].map((i) => ({ path: `cv/p${i}.jpg`, url: `${U}p${i}.jpg`, category: "photo", label: `job ${i}`, subject: "results" })),
  siteLikes: [{ id: "l1", url: "https://glassmobiledetailing.com", note: "Premium, not too much", shots: ["c1/likes/a.png"], use: true }],
  website: { theme: "showcase", content: { hero: { headline: "Love your car again", sub: "Hand washed at your door." }, services: [{ name: "Full Detail", blurb: "Inside and out" }] } } });
const rows = { c1: covet(), c2: { name: "Standard Client", website: { content: {} } } };
const db = fakeDb(rows);
const post = async (body, headers = {}) => { const r = await SC.handle(new Request("https://os.example/.netlify/functions/site-claude", { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) }), db);
  return { status: r.status, ...(await r.json()) }; };
const owner = { authorization: "Bearer good-session" };

// ── 1. Connect: the key is made once, shown once, stored only as a hash ─────────────────────────────────────────────
ok("🔴 nobody signed out can make a key", (await post({ action: "make-key" })).status === 401);
const mk = await post({ action: "make-key" }, owner);
const KEY = mk.key;
ok("he gets a long private key", mk.ok && typeof KEY === "string" && KEY.length >= 30, mk);
const stored = db.files.get(SC.KEY_FILE) || "";
ok("🔴 the key is stored only as a hash", stored.includes(SC.hashKey(KEY)) && !stored.includes(KEY));
const claude = { "x-claude-site-key": KEY };
let st = await post({ action: "status" }, owner);
ok("before the listener checks in, Claude shows offline", st.ok && st.connected === true && st.ready === false, st);

// ── 2. He sends a message from the same box ─────────────────────────────────────────────────────────────────────────
const draft = { content: covet().website.content };
const ask = (jobId, text, extra = {}) => post({ action: "ask", clientId: "c1", jobId, gz: gzipSync(Buffer.from(JSON.stringify({ draft, messages: [{ role: "user", text }] }))).toString("base64"), ...extra }, owner);
ok("🔴 a signed out message is refused", (await post({ action: "ask", clientId: "c1", jobId: "ai-1", messages: [] })).status === 401);
ok("a standard client's site cannot be sent (the AI editor is Signature or his own)", (await post({ action: "ask", clientId: "c2", jobId: "ai-9x", draft: {}, messages: [{ role: "user", text: "hi" }] }, owner)).status === 403);
ok("an empty message is refused with a plain sentence", (await post({ action: "ask", clientId: "c1", jobId: "ai-8x", draft, messages: [] }, owner)).error === "Say what you'd like changed.");
const a1 = await ask("ai-100", "Make the headline punchier");
ok("his message is queued for Claude", a1.ok && a1.queued === true && a1.ready === false, a1);
ok("the request waits in private storage", db.files.has("c1/claude/ai-100.json"));
ok("🔴 the OS's own poll sees it as queued (same record the robot used)", rows.c1.siteAiJob && rows.c1.siteAiJob.id === "ai-100" && rows.c1.siteAiJob.status === "queued" && rows.c1.siteAiJob.by === "claude");
ok("🔴 queueing never touches the website itself", JSON.stringify(rows.c1.website) === JSON.stringify(covet().website));

// ── 3. The listener ─────────────────────────────────────────────────────────────────────────────────────────────────
ok("🔴 the wrong key is refused", (await post({ action: "ping" }, { "x-claude-site-key": "bl_" + "x".repeat(32) })).status === 401);
ok("🔴 no key is refused", (await post({ action: "ping" })).status === 401);
ok("🔴 the key does not open the owner's actions", (await post({ action: "make-key" }, claude)).status === 401);
const ping = await post({ action: "ping", id: "listener-1" }, claude);
ok("the listener sees the waiting request", ping.ok && ping.pending.length === 1 && ping.pending[0].jobId === "ai-100" && ping.pending[0].name === "Covet Detailing", ping);
st = await post({ action: "status" }, owner);
ok("once it checks in, the tab says Claude is ready", st.ready === true, st);
ok("asleep after two and a half minutes of silence", SC.listenerReady({ lastSeen: new Date(Date.now() - 3 * 60000).toISOString() }) === false && SC.listenerReady({ lastSeen: new Date().toISOString() }) === true);

// ── 4. Claim: the robot's exact brief ───────────────────────────────────────────────────────────────────────────────
const cl = await post({ action: "claim", clientId: "c1", jobId: "ai-100" }, claude);
ok("Claude can take it", cl.ok, cl);
ok("🔴 it gets the same brief as the robot: every house rule", /PREMIUM MEANS RESTRAINT/.test(cl.system) && /NEVER use a dash/.test(cl.system) && /Never mention BoldLine/.test(cl.system) && /Covet Detailing/.test(cl.system));
ok("it gets the site as it is now and his message", /Make the headline punchier/.test(cl.turns[cl.turns.length - 1].text) && typeof cl.state === "string" && cl.state.length > 100);
ok("it gets the pictures he chose, with what he said about them", cl.pictures.some((p) => /glassmobiledetailing\.com/.test(p.label) && /Premium, not too much/.test(p.label)) && cl.pictures.some((p) => /^Photo https:/.test(p.label)));
ok("it gets the change menu and everything to render locally", cl.tool && cl.tool.name === "answer" && cl.client && cl.client.name === "Covet Detailing" && cl.draft && Array.isArray(cl.photos));
ok("the tab now shows it is being worked on", rows.c1.siteAiJob.status === "running" && rows.c1.siteAiJob.by === "claude");
ok("a second Claude cannot take the same request", (await post({ action: "claim", clientId: "c1", jobId: "ai-100" }, claude)).status === 409);
ok("the listener stops offering it once taken", (await post({ action: "ping", id: "listener-1" }, claude)).pending.length === 0);

// ── 5. Finish ───────────────────────────────────────────────────────────────────────────────────────────────────────
const answer = { reply: "Shorter and more confident. Here it is.", suggestions: ["Build the Services page next"], changes: [{ op: "set_text", path: "hero.headline", value: "Showroom shine, at your door" }, { op: "set_text", path: "nope.nope", value: "x" }] };
const dry = await post({ action: "finish", clientId: "c1", jobId: "ai-100", answers: [answer], dry: true }, claude);
ok("a dry run says what would land and what would be refused", dry.ok && dry.dry && dry.done.some((d) => /Showroom shine/.test(d)) && dry.skipped.some((s) => /nope/.test(s)), dry);
ok("a dry run stores nothing", rows.c1.siteAiJob.status === "running");
ok("progress lines show while it works", (await post({ action: "progress", clientId: "c1", jobId: "ai-100", done: ["Rewrote the headline"] }, claude)).ok && rows.c1.siteAiJob.progress[0] === "Rewrote the headline");
const before = JSON.stringify(rows.c1.website);
const fin = await post({ action: "finish", clientId: "c1", jobId: "ai-100", answers: [answer] }, claude);
const job = rows.c1.siteAiJob;
ok("finishing stores the answer in the robot's exact shape", fin.ok && job.status === "done" && job.reply === answer.reply && job.suggestions[0] === "Build the Services page next" && Array.isArray(job.done) && Array.isArray(job.skipped), job);
ok("🔴 the change went through the OS's own checks (a bad one is refused, not stored)", job.draft && job.draft.content.hero.headline === "Showroom shine, at your door" && job.skipped.some((s) => /nope/.test(s)));
ok("🔴 Claude never writes the website: only the draft on the answer", JSON.stringify(rows.c1.website) === before && db.updates.every((u) => JSON.stringify(u.patch.data.website) === JSON.stringify(covet().website)));
ok("the request file is cleared once answered", !db.files.has("c1/claude/ai-100.json"));
const poll = (await import("../netlify/functions/site-ai-poll.mjs")).default;
ok("the OS reads it with the same poll as before (unchanged)", /row\.data\.siteAiJob/.test(src("../netlify/functions/site-ai-poll.mjs")) && typeof poll === "function");

// ── 6. Guards ───────────────────────────────────────────────────────────────────────────────────────────────────────
await ask("ai-200", "Add a gallery");
await post({ action: "claim", clientId: "c1", jobId: "ai-200" }, claude);
await ask("ai-201", "Actually, make the gallery bigger");
const late = await post({ action: "finish", clientId: "c1", jobId: "ai-200", answers: [answer] }, claude);
ok("🔴 a newer message from him wins: an older answer is never stored over it", late.status === 409 && rows.c1.siteAiJob.id === "ai-201" && rows.c1.siteAiJob.status === "queued", late);
ok("finishing something never claimed is refused", (await post({ action: "finish", clientId: "c1", jobId: "ai-201", answers: [answer] }, claude)).status === 409);
const stale = { id: "ai-201", status: "running", by: "claude", startedAt: new Date(Date.now() - 45 * 60000).toISOString() };
ok("🔴 a build that stopped halfway is offered again after 40 minutes", SC.isPending(stale) && !SC.isPending({ ...stale, startedAt: new Date().toISOString() }) && !SC.isPending({ ...stale, status: "done" }));
await post({ action: "claim", clientId: "c1", jobId: "ai-201" }, claude);
const f2 = await post({ action: "fail", clientId: "c1", jobId: "ai-201", error: "I couldn't do that one — try again." }, claude);
ok("giving up leaves him a plain sentence, no dash", f2.ok && rows.c1.siteAiJob.status === "error" && !/[—–]/.test(rows.c1.siteAiJob.error), rows.c1.siteAiJob);
const mk2 = await post({ action: "make-key" }, owner);
ok("🔴 a new key switches the old one off", mk2.key !== KEY && (await post({ action: "ping" }, claude)).status === 401 && (await post({ action: "ping" }, { "x-claude-site-key": mk2.key })).ok);
ok("🔴 the function spends no paid credits (no AI client in it)", !/@anthropic-ai\/sdk|new Anthropic|messages\.(create|stream)/.test(FN));
ok("🔴 no key or secret is written in the code", !/bl_[A-Za-z0-9_-]{20,}/.test(FN + SCRIPT + SKILL));

// ── 7. The OS: same box, now sent to Claude ─────────────────────────────────────────────────────────────────────────
const chat = UI.slice(UI.indexOf("function SiteAIChat("), UI.indexOf("// What a standard client sees where the AI editor would be"));
ok("🔴 the box sends to Claude, never the paid robot", /siteClaudeCall\(packed\.gz\?\{action:"ask"/.test(chat) && !/site-ai-background/.test(chat));
ok("🔴 nothing in the OS calls the paid website robot any more", !/\/\.netlify\/functions\/site-ai-background/.test(UI));
ok("the answer still arrives through the same poll", /\/\.netlify\/functions\/site-ai-poll/.test(chat));
ok("it shows whether Claude is ready, and the one-time Connect step", /<SiteClaudeStatus onReady=\{setClaudeReady\}\/>/.test(chat) && /Claude is ready\. Requests start within a minute\./.test(UI) && /Claude is offline right now/.test(UI) && /Connect Claude \(one time\)/.test(UI) && /Make my key/.test(UI));
ok("🔴 the key is shown once and he is told where to paste it (never a chat)", /Your key \(shown once\)/.test(UI) && /never into a chat/.test(UI));
ok("a queued request can wait for the hourly check without timing out", /SITE_AI_CLAUDE_WAIT=2\*60\*60\*1000/.test(UI) && /while\(Date\.now\(\)-started<SITE_AI_CLAUDE_WAIT\)/.test(chat) && /Date\.now\(\)-Number\(j\.started\|\|0\)<SITE_AI_CLAUDE_WAIT/.test(chat));
ok("he is told what is happening while it waits", /Sent to Claude\. It starts within a minute/.test(chat) && /waits for the next hourly check/.test(chat));
ok("Claude checks its own pages, so the OS does not send a second request on its own", !/sendRef\.current\(sitePhoneAsk/.test(chat) && /Ask Claude to fix these/.test(chat));
ok("no emojis or dashes in what he reads about Claude", !/[—–]|[\u{1F300}-\u{1FAFF}]/u.test(UI.slice(UI.indexOf("function SiteClaudeStatus"), UI.indexOf("function SiteClaudeStatus") + 4000)));

// ── 8. Claude's side ────────────────────────────────────────────────────────────────────────────────────────────────
ok("the runbook covers listening, claiming, checking with screenshots, finishing and telling him", /listen/.test(SKILL) && /claim/.test(SKILL) && /check <dir>/.test(SKILL) && /Look at the screenshots/.test(SKILL) && /PushNotification/.test(SKILL) && /run_in_background: true/.test(SKILL));
ok("🔴 the listener never polls the model: waiting is a plain 30 second loop in the script", /await sleep\(30000\)/.test(SCRIPT) && /process\.exit\(0\)/.test(SCRIPT));
ok("the script never holds the key (the proxy adds it)", !/readFileSync\([^)]*key/i.test(SCRIPT));
{ // check: apply an answer locally with the OS's own code, render, page check, screenshots
  const dir = mkdtempSync(join(tmpdir(), "site-claude-"));
  const c = covet();
  writeFileSync(join(dir, "context.json"), JSON.stringify({ clientId: "c1", jobId: "ai-t", name: c.name, client: { ...c, id: "c1" }, draft: { ...draft, layout: {}, blocks: [], photoPick: {}, extraPages: [], headerLogo: "main" }, layout: [], photos: c.mediaLibrary.map((m) => ({ url: m.url, own: true })), videos: [] }));
  writeFileSync(join(dir, "answer.json"), JSON.stringify({ answers: [answer] }));
  const r = spawnSync(process.execPath, [new URL("../scripts/site-claude.mjs", import.meta.url).pathname, "check", dir, join(dir, "answer.json")], { encoding: "utf8", timeout: 240000, env: { ...process.env, NODE_USE_ENV_PROXY: "1" } });
  let out = {}; try { out = JSON.parse(r.stdout); } catch (e) { out = { raw: (r.stdout || "") + (r.stderr || "") }; }
  ok("check applies the answer with the OS's own code", Array.isArray(out.applied) && out.applied.some((d) => /Showroom shine/.test(d)) && out.refused.some((s) => /nope/.test(s)), out);
  ok("check runs the OS page check on every page", out.pageCheck !== undefined, out);
  ok("check saves phone and computer screenshots to look at", existsSync(join(dir, "shots", "home-phone.png")) && existsSync(join(dir, "shots", "home-computer.png")));
}

if (fails.length) { console.log(`✗ ${fails.length} failed, ${pass} passed`); for (const f of fails) console.log("  - " + f); process.exit(1); }
console.log(`✓ site-claude: ${pass} checks passed`);
