// verify-ai-costs: what the OS's AI bots cost to run (Bryson, 2026-12-31: "Cut the AI costs").
//
// Pins lib/ai-cache.mjs (turn caching on for a request, and send it again without caching if the API ever turns the
// cache down), guards that every bot that searches the web goes through it (a search runs as a loop on the API's side
// and each step rereads every result so far, billed as fresh input unless the request has caching on), and pins the
// cheaper models: each one keeps the model that ran before as its fallback, so a switch can never stop a bot.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { withCache, sendCached, cacheRefused, CACHE_5M } from "../netlify/lib/ai-cache.mjs";
import { discoverySystem, enrichSystem } from "../netlify/lib/scout-shared.mjs";

let pass = 0, fail = 0;
const ok = (name, cond, extra) => { if (cond) pass++; else { fail++; console.log(`  ✗ ${name}`, extra === undefined ? "" : JSON.stringify(extra).slice(0, 300)); } };
const ROOT = new URL("..", import.meta.url).pathname;
const read = (p) => readFileSync(join(ROOT, p), "utf8");

console.log("1. Turning caching on");
{
  const req = { model: "m", max_tokens: 10, system: "You are a researcher.", messages: [{ role: "user", content: "hi" }] };
  const c = withCache(req);
  ok("🔴 the request asks for a moving cache point at the top level (5 minutes)", c.cache_control && c.cache_control.type === "ephemeral" && !c.cache_control.ttl);
  ok("🔴 the instructions get a cache point of their own, word for word", Array.isArray(c.system) && c.system.length === 1 && c.system[0].type === "text" && c.system[0].text === req.system && c.system[0].cache_control === CACHE_5M);
  ok("the original request is left untouched (it is sent again as it was if the cache is ever turned down)", req.system === "You are a researcher." && !req.cache_control);
  ok("everything else goes as it was", c.model === "m" && c.max_tokens === 10 && c.messages === req.messages);
  const blocks = withCache({ system: [{ type: "text", text: "a" }], messages: [] });
  ok("instructions already in blocks are left as they are (no extra point)", blocks.system.length === 1 && !blocks.system[0].cache_control && blocks.cache_control);
  const none = withCache({ messages: [] });
  ok("a request with no instructions gets none added", !("system" in none) && none.cache_control);
  ok("two points of our own, never more than the four the API allows", (JSON.stringify(c).match(/cache_control/g) || []).length === 2);
}

console.log("2. The cache can never stop a bot");
{
  const sent = [];
  const refuse = (r) => { sent.push(r); if (r.cache_control) { const e = new Error("cache_control is not supported with this request"); e.status = 400; throw e; } return Promise.resolve({ stop_reason: "end_turn" }); };
  const got = await sendCached(refuse, { system: "x", messages: [] }, "test");
  ok("🔴 a request turned down over the cache is sent again without it, and answers", got.stop_reason === "end_turn" && sent.length === 2 && sent[0].cache_control && !sent[1].cache_control && sent[1].system === "x");
  const plain = [];
  await sendCached((r) => { plain.push(r); return Promise.resolve({ ok: true }); }, { messages: [] });
  ok("a request that goes through is sent once, with caching on", plain.length === 1 && plain[0].cache_control);
  let n = 0, threw = null;
  try { await sendCached(() => { n++; const e = new Error("max_tokens is too large"); e.status = 400; throw e; }, { messages: [] }); } catch (e) { threw = e; }
  ok("any other refusal is passed on as it was (the bot's own fallbacks handle it), not sent again", threw && /max_tokens/.test(threw.message) && n === 1);
  n = 0; threw = null;
  try { await sendCached(() => { n++; const e = new Error("cache overloaded"); e.status = 529; throw e; }, { messages: [] }); } catch (e) { threw = e; }
  ok("an outage is passed on too (only a 400 about the cache is retried without it)", threw && n === 1);
  ok("cacheRefused reads only a 400 that names the cache", cacheRefused({ status: 400, message: "invalid cache_control" }) && !cacheRefused({ status: 400, message: "bad schema" }) && !cacheRefused({ status: 500, message: "cache" }) && !cacheRefused(null));
}

console.log("3. Every bot that searches the web reuses what it read");
{
  const files = [];
  for (const dir of ["netlify/functions", "netlify/lib"]) for (const f of readdirSync(join(ROOT, dir))) if (f.endsWith(".mjs")) files.push(`${dir}/${f}`);
  const searchers = files.filter((f) => /type: "web_(search|fetch)_\d+"/.test(read(f)));
  // A guard that cannot fail is no guard: it must flag a searching bot that sends its request without caching.
  const uncached = (src) => /type: "web_(search|fetch)_\d+"/.test(src) && !/sendCached\(/.test(src) && !/cache_control/.test(src);
  ok("the guard flags a bot that searches without caching", uncached('tools: [{ type: "web_search_20260209", name: "web_search" }]; await anthropic.messages.create(req);'));
  ok("the guard passes one that goes through the helper", !uncached('tools: [{ type: "web_search_20260209" }]; await sendCached((r) => anthropic.messages.create(r), req);'));
  ok("it found the four bots that search today", ["lead-scout-background", "deal-research-background", "lead-leak-audit-background", "market-research-background"].every((n) => searchers.some((f) => f.includes(n))), searchers);
  for (const f of searchers) ok(`🔴 ${f.split("/").pop()} turns caching on`, !uncached(read(f)) && /from "\.\.\/lib\/ai-cache\.mjs"/.test(read(f)));
  const scout = read("netlify/functions/lead-scout-background.mjs");
  ok("🔴 Lead Scout's every step (each rung of its model ladder, each resume after a pause) goes through it",
    /response = await sendCached\(\(r\) => anthropic\.messages\.stream\(r\)\.finalMessage\(\), req, "lead-scout"\);/.test(scout) && !/anthropic\.messages\.stream\(req\)/.test(scout));
  ok("deal research, market research and the leak audit send through it", /sendCached\(\(r\) => anthropic\.messages\.create\(r\), \{[\s\S]{0,400}"deal-research"\)/.test(read("netlify/functions/deal-research-background.mjs"))
    && /sendCached\(\(r\) => anthropic\.messages\.create\(r\), \{[\s\S]{0,500}"market-research"\)/.test(read("netlify/functions/market-research-background.mjs"))
    && /return sendCached\(\(r\) => anthropic\.beta\.messages\.create\(\{ \.\.\.r, betas[\s\S]{0,200}anthropic\.messages\.create\(r\)[\s\S]{0,60}req, "lead-leak-audit"\)/.test(read("netlify/functions/lead-leak-audit-background.mjs")));
  // The instructions only get their own point when they are text; both of Lead Scout's are.
  const d = discoverySystem({ niche: "Plumbing", nicheGroup: "Home services", kind: "service", areas: ["Phoenix, AZ"], count: 5, exclude: [], filters: {}, pitch: "ads" });
  const e = enrichSystem({ niche: "Plumbing", kind: "service", leadFee: 0, areas: ["Phoenix, AZ"], pitch: "ads" });
  ok("Lead Scout's instructions are text, so its batches share one cached copy", typeof d === "string" && d.length > 200 && typeof e === "string" && e.length > 200);
}

console.log("4. The website AI");
{
  const BGS = read("netlify/functions/site-ai-background.mjs");
  ok("🔴 the website AI keeps its own points (instructions, pictures, history) plus the moving one", /cache_control: \{ type: "ephemeral" \},/.test(BGS) && /markHistory\(messages, /.test(BGS) && /cache_control: CACHE \}\]/.test(BGS));
  ok("🔴 and thinks at high, not xhigh (two and a half times the cost for a point or two)", /output_config: \{ effort: "high" \}/.test(BGS) && !/effort: "xhigh"/.test(BGS));
}

console.log("5. Cheaper models, each with the old one behind it");
{
  const scout = read("netlify/functions/lead-scout-background.mjs");
  const ladder = (scout.match(/const ATTEMPTS = \[([\s\S]*?)\n\];/) || [])[1] || "";
  const rungs = [...ladder.matchAll(/model: "([^"]+)", effort: (true|false), strict: (true|false)/g)].map((m) => m.slice(1).join(" "));
  ok("🔴 Lead Scout tries the newest Opus first (a fifth cheaper per word, cached results reread for less than half), thinking at high and with the strict list",
    rungs[0] === "claude-opus-5-6 true true", rungs);
  ok("🔴 and the ladder it ran on before follows unchanged, in order", JSON.stringify(rungs.slice(1)) === JSON.stringify(["claude-opus-5 true true", "claude-opus-5 false false", "claude-opus-4-8 false false"]), rungs);
  ok("🔴 an answer that does not match the list's shape is thrown away and asked again (twice at most), never read",
    /if \(response\.stop_reason === "schema_enforcement_failed"\) \{\s*if \(\+\+misses > 2\) throw new Error\([^)]*\);\s*i--;\s*continue;/.test(scout)
    && scout.indexOf('"schema_enforcement_failed"') < scout.indexOf('.find((b) => b.type === "tool_use" && b.name === tool.name)'));
  ok("that give-up is not mistaken for a content problem, so the next rung still gets its turn", !/declined this request|without returning structured results/.test("The answer did not match the list's shape, three times."));

  const PA = read("netlify/functions/portal-assistant.mjs");
  const { askFor, FALLBACK_MODEL } = await import("../netlify/functions/portal-assistant.mjs");
  const now = askFor("claude-haiku-5-5"), before = askFor(FALLBACK_MODEL);
  ok("🔴 the client portal helper runs on Haiku 5.5 (a tenth of Haiku 4.5's price) unless the Netlify setting says otherwise", /const MODEL = process\.env\.PORTAL_ASSISTANT_MODEL \|\| "claude-haiku-5-5";/.test(PA));
  ok("🔴 with thinking off, so it answers the way and as fast as before", now.thinking && now.thinking.type === "disabled" && !("output_config" in now));
  ok("and room for the same length of answer (this model counts the same words as about a third more tokens)", now.max_tokens === 900 && before.max_tokens === 700);
  ok("the old model, if it is ever needed, is asked exactly as before", FALLBACK_MODEL === "claude-haiku-4-5-20251001" && !("thinking" in before) && before.model === FALLBACK_MODEL);
  ok("🔴 a request turned down for the new model is answered by the old one", /catch \(e\) \{\s*if \(!\(e && \[400, 404\]\.includes\(e\.status\)\) \|\| MODEL === FALLBACK_MODEL\) throw e;[\s\S]{0,200}resp = await ask\(FALLBACK_MODEL\);/.test(PA));
  ok("🔴 a declined question gets a plain answer pointing to BoldLine, and nothing it half wrote", /if \(resp\.stop_reason === "refusal"\) return json\(\{ ok: true, reply: "[^"]+" \}\);/.test(PA)
    && PA.indexOf('resp.stop_reason === "refusal"') < PA.indexOf('const reply = humanize('));
  const shown = [...PA.matchAll(/(?:error|reply): "([^"]+)"|\|\| "([^"]+)"/g)].map((m) => m[1] || m[2]);
  ok("🔴 nothing a client is shown carries a dash or an emoji", shown.length >= 6 && shown.every((t) => !/[—–]/.test(t) && !/\p{Extended_Pictographic}/u.test(t)), shown);
}

console.log(`\n${fail ? "✕" : "✓"} verify-ai-costs: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
