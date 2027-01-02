// The website AI works through a whole list (Bryson, 2026-12-31: "the website ai needs to be able to handle multiple tasks
// and giving suggestions for the website"). It got "That was too much to build in one answer" on one small ask, because
// every change meant sending a whole page or the whole stylesheet again, and an answer that hit the size limit threw
// everything away. Now: small edits (edit_page, edit_css), rounds that carry on while there is more, a cut off answer
// retried in smaller pieces without losing what earlier rounds did, and ideas when he asks for them.
// Run: node tests/verify-site-ai-rounds.mjs
import { readFileSync } from "node:fs";
const A = await import("../netlify/lib/site-ai.mjs");
const BG = await import("../netlify/functions/site-ai-background.mjs");
const BGS = readFileSync(new URL("../netlify/functions/site-ai-background.mjs", import.meta.url), "utf8") + readFileSync(new URL("../netlify/lib/site-job.mjs", import.meta.url), "utf8");
const UI = readFileSync(new URL("../index.html", import.meta.url), "utf8");
let pass = 0, fail = 0;
const ok = (name, cond, info) => { if (cond) { pass++; console.log("  ✓", name); } else { fail++; console.log("  ✗", name, info === undefined ? "" : JSON.stringify(info).slice(0, 400)); } };

const HOME = '<section class="ba"><h2>Before and after</h2><p>Drag the line to see the difference.</p></section><section class="cta"><h2>Book your detail</h2><p>Pick a time that works.</p></section>';
const CSS = ".ba{display:grid;grid-template-columns:repeat(3,1fr)}\n.ba img{width:100%}";
const draft = () => ({ content: {}, blocks: [], photoPick: {}, extraPages: [], layout: {},
  design: { on: true, base: "showcase", name: "Daylight Glass", colors: { bg: "#ffffff", ink: "#111111", accent: "#00aa55" }, css: CSS, pages: { home: HOME } } });
const layout = [{ key: "hero", hidden: false }, { key: "cta", hidden: false }];
const cl = { name: "Covet Detailing", intake: { how: "book" }, website: {} };
const apply = (ops, d = draft()) => A.applySiteOps(d, ops, { layout, photos: [], videos: [], cl });

console.log("\n1. Small edits to a page or the stylesheet");
{
  let r = apply([{ op: "edit_page", target: "home", find: "<h2>Before and after</h2>", replace: "<h2>See the difference</h2>" }]);
  ok("🔴 edit_page changes just that piece of the page", r.draft.design.pages.home.includes("<h2>See the difference</h2>") && r.draft.design.pages.home.includes("Book your detail") && /Changed part of the Home page/.test(r.done.join()), r);
  r = apply([{ op: "edit_page", target: "home", find: "<p>Pick a time that works.</p>", replace: '<p>Pick a time.</p><script>alert(1)</script><a href="/admin">x</a>' }]);
  ok("🔴 an edit is cleaned like a whole page (no scripts, no relative links)", !/<script|alert\(1\)/.test(r.draft.design.pages.home) && !/href="\/admin"/.test(r.draft.design.pages.home) && r.draft.design.pages.home.includes("Pick a time."), r.draft.design.pages.home);
  r = apply([{ op: "edit_page", target: "home", find: "<h2>Nowhere</h2>", replace: "x" }]);
  ok("a piece that isn't there changes nothing, and says so", r.draft.design.pages.home === HOME && /was not found/.test(r.skipped.join()), r.skipped);
  r = apply([{ op: "edit_page", target: "home", find: "<h2>", replace: "<h3>" }]);
  ok("a piece found twice changes nothing (it could hit the wrong one)", r.draft.design.pages.home === HOME && /found more than once/.test(r.skipped.join()), r.skipped);
  r = apply([{ op: "edit_page", target: "about", find: "a", replace: "b" }]);
  ok("a page it hasn't built can't be edited piece by piece", /isn't one I built yet/.test(r.skipped.join()) && !r.draft.design.pages.about, r.skipped);
  r = apply([{ op: "edit_css", find: "grid-template-columns:repeat(3,1fr)", replace: "grid-template-columns:1fr" }]);
  ok("🔴 edit_css changes just that rule, keeps the colours, the pages and the look switched on", r.draft.design.css.includes("grid-template-columns:1fr") && r.draft.design.css.includes(".ba img{width:100%}")
    && r.draft.design.pages.home === HOME && r.draft.design.on === true && r.draft.design.colors.accent.toLowerCase() === "#00aa55", r.draft.design);
  r = apply([{ op: "edit_css", find: ".ba img{width:100%}", replace: ".ba img{width:100%" }]);
  ok("an edit that would break the stylesheet is refused, the stylesheet kept", r.draft.design.css === CSS && /would have broken the stylesheet/.test(r.skipped.join()), r);
  r = apply([{ op: "edit_page", target: "home", find: "<h2>Before and after</h2>", replace: "<h2>One</h2>" }, { op: "edit_page", target: "home", find: "<h2>Book your detail</h2>", replace: "<h2>Two</h2>" },
    { op: "edit_css", find: ".ba img{width:100%}", replace: ".ba img{width:100%;border-radius:12px}" }]);
  ok("🔴 several asks in one answer all land", /<h2>One<\/h2>/.test(r.draft.design.pages.home) && /<h2>Two<\/h2>/.test(r.draft.design.pages.home) && /border-radius:12px/.test(r.draft.design.css) && r.done.length === 3, r.done);
  const inSet = A.applySiteOps(draft(), [{ op: "edit_page", target: "services", find: "Our work", replace: "All our work" }, { op: "set_design", design: { css: CSS } },
    { op: "set_page", target: "services", html: "<section class=\"sv\"><h1>Our work</h1><p>Every service we offer, priced by size.</p>{{services}}</section>" }], { layout, photos: [], videos: [], cl });
  ok("an edit to a page built in the same answer runs after it is built", /All our work/.test(inSet.draft.design.pages.services || ""), inSet);
}

console.log("\n2. The rounds, with a stand-in model");
const said = (input, id = "t" + Math.random().toString(36).slice(2, 7)) => ({ stop_reason: "tool_use", usage: { output_tokens: 10 }, content: [{ type: "thinking", thinking: "", signature: "s" }, { type: "tool_use", id, name: "answer", input }] });
const cut = () => ({ stop_reason: "max_tokens", usage: { output_tokens: 32000 }, content: [{ type: "tool_use", id: "cut", name: "answer", input: {} }] });
const run = async (answers, extra = {}) => {
  const asked = [], stored = [];
  const convo = [{ role: "user", content: [{ type: "text", text: "STATE" }, { type: "text", text: "HIS MESSAGE\nthree things" }] }];
  let i = 0;
  const R = await BG.runRounds({ base: { model: "m", max_tokens: 32000 }, convo, draft: draft(), layout, cl, t0: Date.now(), ...extra,
    ask: async (req) => { asked.push(JSON.parse(JSON.stringify(req.messages))); const a = answers[i++]; if (a instanceof Error) throw a; if (!a) throw new Error("no more answers"); return a; },
    progress: async (d) => { stored.push([...d]); } });
  return { R, asked, stored, convo };
};
{
  const one = { op: "edit_page", target: "home", find: "<h2>Before and after</h2>", replace: "<h2>One at a time</h2>" };
  const two = { op: "edit_css", find: ".ba img{width:100%}", replace: ".ba img{width:100%;object-fit:contain}" };
  let t = await run([said({ reply: "Did the first.", suggestions: [], changes: [one], more: true }, "u1"), said({ reply: "And the second.", suggestions: ["Build the Services page next"], changes: [two], more: false }, "u2")]);
  ok("🔴 a two part ask runs in two rounds and both land", t.asked.length === 2 && t.R.changed && /One at a time/.test(t.R.cur.design.pages.home) && /object-fit:contain/.test(t.R.cur.design.css) && t.R.done.length === 2 && !t.R.stopped, t.R);
  const r2 = t.asked[1];
  ok("🔴 round two is told what landed and sees the page as it now is (so its next edit can quote it)", r2.length === 3 && r2[1].role === "assistant" && r2[2].content[0].type === "tool_result" && r2[2].content[0].tool_use_id === "u1"
    && /Applied: Changed part of the Home page/.test(r2[2].content[0].content) && /The home page as it is now:\n<section class="ba"><h2>One at a time<\/h2>/.test(r2[2].content[0].content), r2[2]);
  ok("its own answer (thinking included) goes back exactly as it came, never edited", r2[1].content[0].type === "thinking" && r2[1].content[0].signature === "s" && r2[1].content[1].id === "u1");
  ok("both replies reach him, with the last round's ideas", t.R.replies.join(" ") === "Did the first. And the second." && t.R.suggestions[0] === "Build the Services page next");
  ok("🔴 what's done so far is stored after every round (the OS shows it while it works)", t.stored.length === 2 && t.stored[0].length === 1 && t.stored[1].length === 2);

  t = await run([cut(), said({ reply: "Done in smaller pieces.", suggestions: [], changes: [one], more: false })]);
  ok("🔴 an answer cut off by the size limit is thrown away whole and asked again in smaller pieces", t.asked.length === 2 && t.asked[1].length === 1 && /hit the size limit before it finished, so none of it was applied/.test(t.asked[1][0].content.slice(-1)[0].text)
    && t.R.changed && !t.R.stopped, t.asked[1]);
  ok("the cut off answer is never applied or sent back", !t.asked[1].some((m) => m.role === "assistant"));

  t = await run([cut(), cut()]);
  ok("cut off twice with nothing done: nothing changes", t.R.stopped === "size" && !t.R.changed && t.R.done.length === 0);

  t = await run([said({ reply: "First part done.", suggestions: [], changes: [one], more: true }), cut(), cut()]);
  ok("🔴 cut off after a round that worked: that round's changes are KEPT", t.R.stopped === "size" && t.R.changed && /One at a time/.test(t.R.cur.design.pages.home) && t.R.done.length === 1, t.R);

  t = await run([said({ reply: "First part done.", suggestions: [], changes: [one], more: true }), new Error("overloaded")]);
  ok("an error after a round that worked keeps it too", t.R.stopped === "error" && t.R.changed && t.R.done.length === 1);

  let threw = ""; try { await run([new Error("credit balance is too low")]); } catch (e) { threw = e.message; }
  ok("an error before anything is done still reaches him as an error", /credit balance/.test(threw));

  t = await run([said({ reply: "First part.", suggestions: [], changes: [one], more: true }), said({ reply: "never", changes: [two] })], { deadline: 100000 });
  ok("🔴 it stops itself with time to spare and keeps what it did", t.R.stopped === "time" && t.asked.length === 1 && t.R.changed);

  t = await run([said({ reply: "a", changes: [one], more: true }), said({ reply: "b", changes: [two], more: true })], { maxRounds: 2 });
  ok("a list longer than the rounds allowed stops and says there's more", t.R.stopped === "rounds" && t.R.done.length === 2);

  t = await run([{ stop_reason: "end_turn", usage: {}, content: [{ type: "text", text: "Here are my top three ideas." }] }]);
  ok("a plain answer (advice, ideas) is shown with no changes", t.R.replies[0] === "Here are my top three ideas." && !t.R.changed && t.asked.length === 1);
}

console.log("\n3. What it is told, and what he sees");
{
  const sys = A.siteAISystem({ name: "Covet Detailing" }, { photos: [] });
  const T = JSON.stringify(A.SITE_AI_TOOL);
  ok("🔴 it does every ask in a message, and carries on instead of asking him to send the rest", /Do every one of them, in order/.test(sys) && /set more to true, and you get another answer straight away/.test(sys) && /Never ask him to send the rest separately/.test(sys));
  ok("🔴 when he asks for ideas it gives its honest top few, best first, each with why, and waits for him to pick", /answer with your honest top few improvements, best first/.test(sys) && /Don't change anything until he picks/.test(sys));
  ok("it is told to use the small edits for small changes", /use edit_page: find is an exact piece/.test(sys) && /use edit_css the same way/.test(sys));
  {
    const SYS = A.siteAISystem({ name: "Covet Detailing", niche: "auto detailing" }, { photos: [] });
    ok("🔴 it thinks for itself: a vague message is a brief, it says how it read it, builds its best version instead of asking, has opinions and pitches bold ideas",
      /THINKING FOR YOURSELF/.test(SYS) && /A short or vague message is a brief, not a gap to ask about/.test(SYS) && /Open your reply with one line saying how you read it/.test(SYS)
      && /Don't answer a vague message with questions/.test(SYS) && /Have opinions\./.test(SYS) && /Bring ideas he wouldn't think of/.test(SYS) && /at least one bigger, bolder move/.test(SYS));
    ok("its new instructions carry no long dashes (a model mirrors the style it is given)", !/[\u2013\u2014]/.test(SYS.slice(SYS.indexOf("THINKING FOR YOURSELF"), SYS.indexOf("HOW YOU BUILD THE SITE"))));
    ok("its ideas always include one fresh idea of its own", /at least one fresh idea of your own/.test(JSON.stringify(A.SITE_AI_TOOL)));
  }
  ok("the answer tool has more, edit_page, edit_css, find and replace, and up to four ideas", /"more":\{"type":"boolean"/.test(T) && /"edit_page"/.test(T) && /"edit_css"/.test(T) && /"find":/.test(T) && /"replace":/.test(T) && A.SITE_AI_TOOL.input_schema.properties.suggestions.maxItems === 4);
  ok("no dashes in what it is told", !/[—–]/.test(sys + T));
  ok("cleanAnswer keeps four ideas and the carry on flag", A.cleanAnswer({ reply: "x", suggestions: ["a", "b", "c", "d", "e"], more: true }).suggestions.length === 4 && A.cleanAnswer({ more: true }).more === true && A.cleanAnswer({}).more === false);
  ok("🔴 a stopped list ends with a Carry on button and says everything done was kept", /\["Carry on", \.\.\.suggestions\]/.test(BGS) && /I got through part of what you asked and kept all of it/.test(BGS));
  {
    // 🔴 A refused change gets fixed in another answer instead of being reported as done.
    const bad = { op: "edit_css", find: ".ba img{width:100%}", replace: ".ba img{width:100%;box-shadow:0 0 0 #fff" };
    const good = { op: "edit_css", find: ".ba img{width:100%}", replace: ".ba img{width:100%;box-shadow:0 0 0 #fff}" };
    const f1 = await run([said({ reply: "Changing the buttons.", suggestions: [], changes: [bad] }), said({ reply: "Fixed: every brace matched now.", suggestions: [], changes: [good] })]);
    const note = JSON.stringify(f1.asked[1] || "");
    ok("🔴 a refused stylesheet change gets another answer with the reason, and the fix lands", f1.asked.length === 2 && /were not applied, and the reasons are above/.test(note) && /without its pair/.test(note)
      && /box-shadow:0 0 0 #fff\}/.test(f1.R.cur.design.css), { asked: f1.asked.length, css: f1.R.cur.design && f1.R.cur.design.css });
    ok("🔴 once fixed, nothing is reported as not done, and both replies are kept", f1.R.skipped.length === 0 && f1.R.replies.join(" ").includes("Fixed"), f1.R.skipped);
    const f2 = await run([said({ reply: "a", suggestions: [], changes: [bad] }), said({ reply: "b", suggestions: [], changes: [bad] }), said({ reply: "c", suggestions: [], changes: [bad] }), said({ reply: "d", suggestions: [], changes: [bad] })]);
    ok("it tries to fix at most twice, then says honestly what still isn't done", f2.asked.length === 3 && f2.R.skipped.length === 1 && /without its pair/.test(f2.R.skipped[0]), { asked: f2.asked.length, skipped: f2.R.skipped });
    const big = A.applySiteOps(draft(), [{ op: "edit_css", find: ".ba img{width:100%}", replace: ".ba img{width:100%}" + ".x{color:red}".repeat(Math.ceil((await import("../netlify/lib/site-design.mjs")).MAX_DESIGN_CSS / 13) + 10) }], { layout, photos: [], videos: [], cl });
    ok("a stylesheet that would be too long is refused with that reason (not a vague 'would break')", /longer than the site allows/.test(big.skipped.join()), big.skipped);
  }
  {
    // 🔴 What it already read is reread from the cache (2026-12-31, "Cut the AI costs").
    const pic = (n) => [{ type: "text", text: `picture ${n}` }, { type: "image", source: { type: "base64", media_type: "image/png", data: "x" } }];
    const picsBlocks = [...pic(1), ...pic(2)]; picsBlocks[picsBlocks.length - 1] = { ...picsBlocks[picsBlocks.length - 1], cache_control: { type: "ephemeral", ttl: "1h" } };
    // Built the way the handler builds it: the newest message gets the state and his words, then the pictures go first.
    const mk = (n, steady = true) => { const m = []; for (let k = 0; k < n; k++) m.push({ role: k % 2 ? "assistant" : "user", content: [{ type: "text", text: `turn ${k}` }] });
      m[m.length - 1].content = [{ type: "text", text: "STATE" }, { type: "text", text: "HIS MESSAGE" }]; m[0].content = [...picsBlocks, ...m[0].content]; return BG.markHistory(m, steady); };
    const marks = (m) => m.flatMap((x) => x.content).filter((c) => c.cache_control);
    const m1 = mk(1), m3 = mk(3), m7 = mk(7);
    ok("🔴 the conversation so far gets a 1 hour read point on the turn before his new message", m3[1].content[0].cache_control && m3[1].content[0].cache_control.ttl === "1h" && m7[5].content[0].cache_control && !m7[3].content[0].cache_control);
    ok("the first message of a conversation has nothing to mark beyond the pictures", marks(m1).length === 1);
    ok("🔴 never more than four read points (instructions + pictures + history + the moving one at the end)", [m1, m3, m7].every((m) => 1 + marks(m).length + 1 <= 4));
    ok("🔴 nothing marked on the very last block (the moving 5 minute point lands there; a 1 hour mark there would be refused)", [m1, m3, m7].every((m) => { const l = m[m.length - 1].content; return !l[l.length - 1].cache_control; }));
    ok("🔴 the state of the site and his message stay after the history point (they change every message)", !m7[6].content.some((c) => c.cache_control));
    ok("🔴 a long chat (the oldest turn drops off every message) gets no history mark: it would be written and never read", marks(mk(7, false)).length === 1);
    ok("the handler only marks the history while the whole chat will still fit next time", /markHistory\(messages, sent\.length \+ 2 <= MAX_TURNS\)/.test(BGS) && /for \(const m of sent\.slice\(-MAX_TURNS\)\)/.test(BGS));
    // The safety net: a request turned down over the cache is sent again without the moving point, never failed.
    const tried = [];
    const fake = (tag) => ({ stream: (r) => ({ finalMessage: async () => { tried.push([tag, !!r.cache_control, r.model]);
      if (r.cache_control) { const e = new Error("cache_control: top-level automatic caching is not supported here"); e.status = 400; throw e; } return { stop_reason: "end_turn", content: [] }; } }) });
    const got = await BG.askModel({ beta: { messages: fake("beta") }, messages: fake("plain") }, { model: "claude-opus-5-6", cache_control: { type: "ephemeral" }, messages: [] }, false);
    ok("🔴 a request turned down over the cache is sent again without the moving read point, on the same model, and answers", got && got.stop_reason === "end_turn" && tried.length === 2 && tried[0][1] && !tried[1][1] && tried[1][0] === "beta" && tried[1][2] === "claude-opus-5-6", tried);
    const other = []; const bad = { stream: (r) => ({ finalMessage: async () => { other.push(!!r.cache_control); const e = new Error("max_tokens too large"); e.status = 400; throw e; } }) };
    let threw = false; try { await BG.askModel({ beta: { messages: bad }, messages: bad }, { model: "m", cache_control: { type: "ephemeral" }, messages: [] }, false); } catch (e) { threw = true; }
    ok("any other refusal still steps down as before (the cache point is kept)", threw && other.length === 3 && other.every(Boolean), other);
    ok("the request asks for the moving read point at the top level, the instructions and pictures keep theirs, and every 1 hour point comes before it",
      /cache_control: \{ type: "ephemeral" \},/.test(BGS) && /system: \[\{ type: "text", text: `\$\{siteAISystem[\s\S]{0,120}cache_control: CACHE \}\]/.test(BGS) && /blocks\[blocks\.length - 1\] = \{ \.\.\.blocks\[blocks\.length - 1\], cache_control: CACHE \}/.test(BGS) && /const CACHE = \{ type: "ephemeral", ttl: "1h" \}/.test(BGS) && /markHistory\(messages, /.test(BGS));
    const r2 = await run([said({ reply: "a", suggestions: [], changes: [], more: true }), said({ reply: "b", suggestions: [], changes: [] })]);
    ok("the rounds add no read points of their own (the moving one follows the newest message)", r2.asked.length === 2 && JSON.stringify(r2.asked[1]).split("cache_control").length - 1 === JSON.stringify(r2.asked[0]).split("cache_control").length - 1);
  }
  ok("the handler runs the rounds and stores progress while it works", /await runRounds\(\{/.test(BGS) && /status: "running", startedAt: new Date\(t0\)\.toISOString\(\), progress: done\.slice\(-12\)/.test(BGS));
  ok("🔴 the OS shows each finished change while the rest is worked through", /job\.status==="running"&&Array\.isArray\(job\.progress\)\) setProgress\(job\.progress\)/.test(UI) && /Working through the rest…/.test(UI) && /setBusy\(false\); setProgress\(\[\]\);/.test(UI));
}
console.log(`\n${fail ? "✕" : "✓"} verify-site-ai-rounds: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
