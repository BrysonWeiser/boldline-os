#!/usr/bin/env node
// Claude's side of the website AI (KB site-claude; runbook .claude/skills/website-requests/SKILL.md). Run from a Claude
// Code session on Bryson's plan. Talks to the OS's site-claude function; the private key is added to every request to the
// OS by the session's network proxy (saved once with the Claude app's secure credential box), so this file never sees it.
//
//   node scripts/site-claude.mjs listen [minutes]        wait quietly; exits 0 printing the waiting requests (JSON) as soon
//                                                       as there is one, or 3 after `minutes` (default 110) so it can be
//                                                       started again. Waiting costs nothing on his plan.
//   node scripts/site-claude.mjs claim <clientId> <jobId> [dir]   take a request: writes the brief (prompt.md), the
//                                                       pictures (pics/), and context.json into dir
//   node scripts/site-claude.mjs check <dir> <answer.json>   apply the answer LOCALLY with the same code the OS uses, render
//                                                       every page, run the OS page check at 390 / 768 / 1280, and save
//                                                       screenshots in dir/shots. Changes nothing anywhere.
//   node scripts/site-claude.mjs finish <dir> <answer.json> [--dry]   hand the answer to the OS (a DRAFT he previews)
//   node scripts/site-claude.mjs progress <dir> "<line>" ["<line>"...]   show him what is done so far
//   node scripts/site-claude.mjs fail <dir> "<message for him>"
//
// answer.json is { "answers": [ { "reply", "suggestions", "changes": [ ...ops of the answer tool... ] } ] } (or one answer).
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { hostname, tmpdir } from "node:os";
import { join } from "node:path";

// Node's own fetch ignores the proxy unless told to (see /root/.ccr/README.md), so start again with it switched on.
if (!process.env.NODE_USE_ENV_PROXY && process.env.HTTPS_PROXY) {
  const r = spawnSync(process.execPath, process.argv.slice(1), { stdio: "inherit", env: { ...process.env, NODE_USE_ENV_PROXY: "1" } });
  process.exit(r.status == null ? 1 : r.status);
}

export const OS = process.env.BL_OS_ORIGIN || "https://os.boldlinemedia.com";
const ROOT = new URL("..", import.meta.url).pathname;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function call(action, body = {}) {
  const headers = { "content-type": "application/json" };
  if (process.env.CLAUDE_SITE_KEY) headers["x-claude-site-key"] = process.env.CLAUDE_SITE_KEY;   // only when run outside the proxy
  const r = await fetch(`${OS}/.netlify/functions/site-claude`, { method: "POST", headers, body: JSON.stringify({ action, ...body }), signal: AbortSignal.timeout(60000) });
  const t = await r.text(); let d = {}; try { d = JSON.parse(t); } catch (e) { d = { ok: false, error: t.slice(0, 300) }; }
  return { status: r.status, ...d };
}
const readAnswer = (f) => { const a = JSON.parse(readFileSync(f, "utf8")); return Array.isArray(a.answers) ? a.answers : [a]; };
const ctxOf = (dir) => JSON.parse(readFileSync(join(dir, "context.json"), "utf8"));

async function listen(minutes) {
  const id = `${hostname()}-${process.pid}`, end = Date.now() + minutes * 60000;
  let fails = 0;
  while (Date.now() < end) {
    try {
      const d = await call("ping", { id });
      if (d.status === 401) { console.log(JSON.stringify({ stop: "key", error: "The OS refused the key. He needs to press Connect Claude again and paste the new key." })); process.exit(4); }
      if (d.ok && d.pending && d.pending.length) { console.log(JSON.stringify({ pending: d.pending })); process.exit(0); }
      fails = 0;
    } catch (e) { if (++fails % 10 === 1) console.error("listen: could not reach the OS:", String(e.message || e).slice(0, 200)); }
    await sleep(30000);
  }
  console.log(JSON.stringify({ stop: "time" })); process.exit(3);
}

async function claim(clientId, jobId, dir) {
  const d = await call("claim", { clientId, jobId });
  if (!d.ok) { console.log(JSON.stringify({ error: d.error, status: d.status })); process.exit(2); }
  mkdirSync(join(dir, "pics"), { recursive: true }); mkdirSync(join(dir, "shots"), { recursive: true });
  const { system, state, turns, pictures, tool, ...rest } = d;
  writeFileSync(join(dir, "context.json"), JSON.stringify({ ...rest, tool }, null, 1));
  // The pictures, downloaded so they can be looked at one by one.
  const list = [];
  for (let i = 0; i < pictures.length; i++) { const p = pictures[i], f = `pics/${String(i + 1).padStart(2, "0")}.jpg`;
    try { const r = await fetch(p.url, { signal: AbortSignal.timeout(30000) }); if (r.ok) { writeFileSync(join(dir, f), Buffer.from(await r.arrayBuffer())); list.push(`- ${f}: ${p.label}`); } }
    catch (e) {} }
  const sections = [...new Set(pictures.map((p) => p.section))];
  const convo = turns.map((t, i) => i === turns.length - 1 ? `### ${t.role === "user" ? "HIM" : "YOU (earlier)"}\n${state}\n\nHIS MESSAGE\n${t.text}` : `### ${t.role === "user" ? "HIM" : "YOU (earlier)"}\n${t.text}`).join("\n\n");
  writeFileSync(join(dir, "prompt.md"), `# Website request for ${d.name}\n\n## YOUR BRIEF (the rules the OS gives its website AI; follow every one)\n\n${system}\n\n## THE PICTURES (look at every one with the Read tool)\n${sections.map((s) => `> ${s}`).join("\n")}\n${list.join("\n") || "none"}\n\n## HOW TO ANSWER\nWrite answer.json: { "answers": [ { "reply": "...", "suggestions": ["..."], "changes": [ ...ops... ] } ] }. The ops are exactly the "changes" items of this tool's input schema:\n\n\`\`\`json\n${JSON.stringify(tool.input_schema || tool, null, 1)}\n\`\`\`\n\n## THE CONVERSATION (newest last, with the site as it is now)\n\n${convo}\n`);
  console.log(JSON.stringify({ dir, name: d.name, pictures: list.length, brief: join(dir, "prompt.md") }));
}

// The same order of work as the OS's finish: each answer's changes applied in turn with applySiteOps.
async function applyLocal(dir, answers) {
  const { applySiteOps, cleanAnswer } = await import(join(ROOT, "netlify/lib/site-ai.mjs"));
  const c = ctxOf(dir);
  let cur = c.draft, layout = c.layout, changed = false; const done = [], skipped = [];
  for (const raw of answers) { const a = cleanAnswer(raw); const r = applySiteOps(cur, a.changes, { layout, photos: c.photos, videos: c.videos, cl: c.client });
    if (a.changes.length) { cur = r.draft; layout = r.draft.layout.home; changed = true; } done.push(...r.done); skipped.push(...r.skipped); }
  return { c, cur, changed, done, skipped };
}

async function check(dir, answerFile) {
  const { renderSite, pagesFor } = await import(join(ROOT, "netlify/lib/site-render.mjs"));
  const { bookingOn } = await import(join(ROOT, "netlify/lib/booking.mjs"));
  const { c, cur, done, skipped } = await applyLocal(dir, readAnswer(answerFile));
  // The client as the editor's preview shows it, with this draft.
  const w = c.client.website || {};
  const pv = { ...c.client, website: { ...w, content: cur.content, extraPages: cur.extraPages || [], layout: cur.layout, blocks: cur.blocks, photoPick: cur.photoPick, headerLogo: cur.headerLogo, ...(cur.design ? { design: cur.design } : {}) } };
  const theme = cur.design && cur.design.on !== false ? "custom" : (w.theme || "aurora");
  const pages = [...pagesFor(pv).filter((p) => p.id !== "blog").map((p) => p.id), ...(bookingOn(pv) ? ["book"] : []), ...(cur.extraPages || []).map((p) => "x-" + p.slug)];
  const UI = readFileSync(join(ROOT, "index.html"), "utf8");
  const a = UI.indexOf("function sitePhoneMeasure(T){"), z = UI.indexOf("const sitePhoneAsk=");
  const BLOCK = UI.slice(a, UI.indexOf("\n", z) + 1);
  const { chromium } = createRequire(import.meta.url)("playwright");
  const b = await chromium.launch();
  const host = await (await b.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  await host.setContent("<!doctype html><html><body></body></html>");
  await host.addScriptTag({ content: BLOCK + ";window.__pc={sitePhoneFrame,sitePhoneCheckDoc,SITE_CHECK_SIZES};" });
  const shots = { phone: await (await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" })).newPage(),
    computer: await (await b.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" })).newPage() };
  const report = [];
  for (const pg of [...new Set(pages)]) {
    let html; try { html = renderSite(pv, pg, { base: "https://preview.invalid", theme, noindex: true }); } catch (e) { report.push(`${pg}: could not render (${e.message})`); continue; }
    const found = await host.evaluate(async (html) => { const out = {};
      for (const [w, h, size] of window.__pc.SITE_CHECK_SIZES) { const t = "t" + Math.random().toString(36).slice(2); out[size] = await window.__pc.sitePhoneFrame(window.__pc.sitePhoneCheckDoc(html, t), t, w, h); }
      return out; }, html);
    for (const [size, list] of Object.entries(found)) { if (list === null) report.push(`${pg} @${size}: could not be measured`); else for (const p of list) report.push(`${pg} @${size}: ${p}`); }
    for (const [size, p] of Object.entries(shots)) { await p.setContent(html, { waitUntil: "load" }).catch(() => {}); await p.waitForTimeout(600);
      const h = await p.evaluate(() => document.documentElement.scrollHeight);
      await p.screenshot({ path: join(dir, "shots", `${pg}-${size}.png`), fullPage: h < 9000, ...(h >= 9000 ? { clip: { x: 0, y: 0, width: size === "phone" ? 390 : 1280, height: 9000 } } : {}) }); }
  }
  await b.close();
  console.log(JSON.stringify({ applied: done, refused: skipped, pageCheck: report.length ? report : "every page passed at phone, tablet and computer size", shots: join(dir, "shots") }, null, 1));
}

async function finish(dir, answerFile, dry) {
  const c = ctxOf(dir);
  const d = await call("finish", { clientId: c.clientId, jobId: c.jobId, answers: readAnswer(answerFile), dry: !!dry });
  console.log(JSON.stringify(d, null, 1)); process.exit(d.ok ? 0 : 2);
}

const [cmd, ...args] = process.argv.slice(2);
if (cmd === "listen") await listen(Number(args[0]) || 110);
else if (cmd === "claim") await claim(args[0], args[1], args[2] || join(process.env.CLAUDE_SCRATCH || tmpdir(), `site-job-${args[1]}`));
else if (cmd === "check") await check(args[0], args[1]);
else if (cmd === "finish") await finish(args[0], args[1], args.includes("--dry"));
else if (cmd === "progress") { const c = ctxOf(args[0]); console.log(JSON.stringify(await call("progress", { clientId: c.clientId, jobId: c.jobId, done: args.slice(1) }))); }
else if (cmd === "fail") { const c = ctxOf(args[0]); console.log(JSON.stringify(await call("fail", { clientId: c.clientId, jobId: c.jobId, error: args[1] }))); }
else { console.log("usage: listen [minutes] | claim <clientId> <jobId> [dir] | check <dir> <answer.json> | finish <dir> <answer.json> [--dry] | progress <dir> <lines...> | fail <dir> <message>"); process.exit(1); }
