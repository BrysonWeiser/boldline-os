// 🔴 EVERYTHING ON THE SITE IS SHOWN, ALWAYS (Bryson, 2026-12-17: "make sure everything for the website is shown when saved
// and live and that even after i make the preview their website I can still full screen it" + "make sure all of the
// services and other content is shown as well" + "and make a safety check to make sure it always is especially for sites
// that are made live"). The home page's services layouts held three to six cards while the heading counted them all, and a
// ninth service vanished from the whole site. Now:
//   1. Every service, story paragraph, review, person and the phone number reaches its page, in every design, 1 to 12
//      services (siteMissing, read back from the rendered pages).
//   2. The check really catches a gap: a copy of the renderer with the "Also" chips cut out must be reported.
//   3. In a real browser, with the motion ON, every design and every scroll effect it can draw: no scroll position where
//      the page goes blank, and every service name actually comes into view.
//   4. "Put it live" refuses while anything is missing, a 9:01am check reads back every live site, and the Website tab
//      has a Full screen view that works after the preview became their website.
// Run: node tests/verify-site-everything-shown.mjs   KB site-everything-shown.
import { createRequire } from "node:module";
import { readFileSync, writeFileSync, unlinkSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join } from "node:path";
let pass = 0; const fails = [];
const ok = (what, cond, detail = "") => { if (cond) pass++; else fails.push(`${what}${detail ? " — " + detail : ""}`); };
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = (p) => readFileSync(join(ROOT, p), "utf8");
const SR = await import("../netlify/lib/site-render.mjs");
const { siteMissing, siteCheck, renderSite, motionRecipe, SERVICES_MAX } = SR;
const { LANDING_DEMOS } = await import("../scripts/site-showcase-demo.mjs");
const demo = LANDING_DEMOS.find((x) => x.slug === "car-detailing").demo;
const THEMES = ["showcase", "cinematic", "editorial", "aurora"];
const svcList = (n) => Array.from({ length: n }, (_, i) => ({ name: `Service number ${i + 1}`, blurb: `What service ${i + 1} does for you.`, detail: `More about what service ${i + 1} includes.` }));
const U = "https://abc.supabase.co/storage/v1/object/public/media/c/";
const lib = ["team", "place", "place", "results", "results", ""].map((s, i) => ({ path: `c/p${i}.jpg`, url: `${U}p${i}.jpg`, category: "photo", subject: s }));
const client = (theme, n, extra = {}) => ({ ...demo, niche: "Chiropractor", mediaLibrary: lib, contactWays: "phone",
  website: { ...demo.website, theme, ...extra, content: { ...demo.website.content, services: svcList(n),
    about: { ...(demo.website.content.about || {}), story: ["We opened our doors to help people feel better every day.", "Every visit starts with listening, then a plan that fits you."] } } } });

// 1. Every piece of content reaches its page, every design, any count.
ok("up to 12 services are kept", SERVICES_MAX === 12, String(SERVICES_MAX));
for (const th of THEMES) for (const n of [1, 3, 5, 7, 9, 12]) for (const seed of [1, 2, 3]) {
  const cl = client(th, n, { motionSeed: "s" + seed });
  const miss = siteMissing(cl, { theme: th });
  ok(`${th}, ${n} services, mix ${seed}: nothing missing`, miss.length === 0, miss.join(" | "));
}
ok("siteCheck carries the missing list", Array.isArray(siteCheck(client("showcase", 8), { theme: "showcase" }).missing));
// A thirteenth service is the one honest cut: the editor stops at 12, so the site and the editor agree.
ok("the editor's services list stops at the same 12", /detail:""\},12,"Services"\)/.test(src("index.html")) && /\(E\.services\|\|\[\]\)\.length<12\?/.test(src("index.html")));

// 2. The check catches a real gap (mutation: the "Also" chips under the home layouts are cut out).
{ const p = join(ROOT, "netlify/lib", `.mut-site-render-${process.pid}.mjs`);
  const s = src("netlify/lib/site-render.mjs"), anchor = "const moreSvc = (C, base, shown) => {";
  ok("mutation anchor present", s.includes(anchor));
  writeFileSync(p, s.replace(anchor, anchor + ' return "";'));
  try { const M = await import(pathToFileURL(p).href); let caught = 0;
    for (const th of ["showcase", "cinematic"]) for (const seed of [1, 2, 3, 4, 5, 6]) {
      const miss = M.siteMissing(client(th, 9, { motionSeed: "s" + seed }), { theme: th }); if (miss.some((m) => /home page leaves out/.test(m))) caught++; }
    ok("a home page that drops services is reported", caught > 0, `${caught} caught`);
    const miss = M.siteMissing({ ...client("editorial", 4), reviews: "" }, { theme: "editorial" });
    ok("reports are plain sentences", miss.every((m) => /^[A-Z"]/.test(m) && !/undefined|\[object/.test(m)), miss.join(" | "));
  } finally { unlinkSync(p); } }
// A review or a story paragraph that never reaches its page is reported too (driven through the real renderer).
{ const cl = client("showcase", 4); cl.website.content.about.story.push("x".repeat(20) + " a paragraph long enough to look for, " + "y".repeat(20));
  const real = siteMissing(cl, { theme: "showcase" });
  ok("a long story paragraph still reaches About", !real.some((m) => /About story/.test(m)), real.join(" | ")); }

// 3. In a real browser, motion on: no blank scroll spot, every service comes into view.
const { chromium } = createRequire(import.meta.url)("playwright");
const SVG = `<svg xmlns='http://www.w3.org/2000/svg' width='800' height='600'><rect width='800' height='600' fill='#7a8'/></svg>`;
const b = await chromium.launch();
const scan = async (html, W, H, names, deadIO = false) => {
  const p = await b.newPage({ viewport: { width: W + 20, height: H + 20 } });
  // The browser's "it's on screen now" report switched off, in every frame: the backstop alone must show the content.
  if (deadIO) await p.addInitScript(() => { window.IntersectionObserver = function () { return { observe() {}, unobserve() {}, disconnect() {} }; }; });
  await p.route(/^https:.*/, (r) => /\.(jpe?g|png|webp)|pexels|supabase/.test(r.request().url()) ? r.fulfill({ status: 200, contentType: "image/svg+xml", body: SVG }) : r.abort());
  // The OS shows the site in a sandboxed frame (SiteFrame), so that is where it is measured.
  await p.setContent(`<html><body style="margin:0;background:#111"><iframe id="f" sandbox="allow-scripts" style="width:${W}px;height:${H}px;border:0"></iframe></body></html>`);
  await p.evaluate((h) => { document.getElementById("f").srcdoc = h; }, html);
  await p.waitForTimeout(1200);
  const f = p.frames()[1], seen = new Set(), blanks = [];
  const total = await f.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y <= total - H; y += Math.round(H * 0.45)) {
    await f.evaluate((y) => window.scrollTo(0, y), y); await p.waitForTimeout(220);
    const r = await f.evaluate((names) => { let c = 0; const got = [];
      for (const e of document.querySelectorAll("h1,h2,h3,p,img,a,blockquote,li,figure,video,span")) {
        const q = e.getBoundingClientRect(); if (q.bottom < 60 || q.top > innerHeight - 60 || q.width < 12 || q.right < 0 || q.left > innerWidth) continue;
        if (e.closest(".hd,header,nav,.pill,.dock,.callbar,.mcall,.mnav")) continue;
        let o = 1, x = e; while (x && x !== document.documentElement) { const s = getComputedStyle(x); o *= +s.opacity; if (s.visibility === "hidden" || s.display === "none") o = 0; x = x.parentElement; }
        if (o <= 0.15) continue; c++;
        const t = (e.textContent || "").trim(); for (const n of names) if (t === n || (t.length < 120 && t.includes(n))) got.push(n); }
      return { c, got }; }, names);
    if (r.c === 0) blanks.push(y); r.got.forEach((n) => seen.add(n));
  }
  await p.close();
  return { blanks, unseen: names.filter((n) => !seen.has(n)) };
};
const names = svcList(8).map((s) => s.name);
// The scans wait on real scrolling, so they run a few at a time. Results are checked in a fixed order afterwards.
const jobs = [], drove = {};
for (const th of THEMES) {
  // One client per distinct scroll scene this design can draw (the scene is the big moving piece; reveal styles ride along).
  const done = new Set();
  for (let seed = 1; seed <= 60 && done.size < 3; seed++) {
    const cl = client(th, 8, { motionSeed: "s" + seed }); const m = motionRecipe(cl, th);
    if ([...done].some((k) => k.startsWith(m.scene + "/"))) continue; const key = `${m.scene}/${m.reveal}`; done.add(key);
    const html = renderSite(cl, "home", { base: "https://x.example/site/x", theme: th });
    for (const [W, H] of [[980, 820], ...(done.size === 1 ? [[390, 760]] : [])]) jobs.push({ label: `${th} ${key} @${W}`, html, W, H, dead: false });
    // The browser's on-screen report switched off: the backstop alone must still show everything.
    if (done.size === 1) jobs.push({ label: `${th} ${key} @980, on-screen report dead`, html, W: 980, H: 820, dead: true });
  }
  drove[th] = [...done];
}
const results = new Array(jobs.length); let next = 0;
await Promise.all(Array.from({ length: 5 }, async () => { while (next < jobs.length) { const i = next++, j = jobs[i]; results[i] = await scan(j.html, j.W, j.H, names, j.dead); } }));
jobs.forEach((j, i) => { const r = results[i];
  ok(`${j.label}: never blank while scrolling`, r.blanks.length === 0, `blank at ${r.blanks.join(",")}px`);
  ok(`${j.label}: every service comes into view`, r.unseen.length === 0, `never seen: ${r.unseen.join(", ")}`); });
for (const th of THEMES) ok(`${th}: more than one scroll effect was driven`, drove[th].length >= 2, drove[th].join(" "));
await b.close();

// 4. The guards around it.
const deal = src("netlify/functions/website-deal.mjs");
ok("Put it live reads the site back first", /import \{ siteMissing \} from "\.\.\/lib\/site-render\.mjs"/.test(deal) && /case "launch"[\s\S]{0,2500}siteMissing\(cl/.test(deal));
ok("Put it live refuses while anything is missing", /if \(miss\.length\) return json\(\{ ok: false, error: `Not put live[\s\S]{0,200}missing: miss \}, 409\)/.test(deal));
const launchAt = deal.indexOf("siteMissing(cl"), firstSave = deal.indexOf("launchedAt: deal.launchedAt", launchAt - 400);
ok("the check runs before anything is saved or charged", launchAt > 0 && firstSave > launchAt);
const health = await import("../netlify/functions/site-health.mjs");
const bad = health.sweep([
  { data: { ...client("showcase", 5), website: { ...client("showcase", 5).website, published: true } } },
  { data: { ...client("editorial", 3), website: { ...client("editorial", 3).website, published: false } } },
  { data: { ...client("aurora", 3), internal: true, website: { ...client("aurora", 3).website, published: true } } },
]);
ok("the morning check passes a complete live site", Array.isArray(bad) && bad.length === 0, JSON.stringify(bad));
ok("the morning check is scheduled for 9:01am Phoenix", /\[functions\."site-health"\]\s*\n\s*schedule = "1 16 \* \* \*"/.test(src("netlify.toml")));
ok("the morning check only reads and alerts", !/\.update\(|\.upsert\(|\.insert\(|sendEmail|stripe/.test(src("netlify/functions/site-health.mjs")));
const html = src("index.html");
ok("Website tab has a Full screen button", /onClick=\{\(\)=>setFull\(true\)\} style=\{\{\.\.\.btn\(true,false\),padding:"7px 11px"\}\}>Full screen</.test(html));
ok("Full screen view exists and uses the safe preview frame", /function SiteFullView\([\s\S]{0,2200}<SiteFrame client=\{client\}/.test(html));
ok("Full screen has a way back (button + Escape)", /function SiteFullView[\s\S]{0,1600}e\.key==="Escape"[\s\S]{0,1600}Back to the OS/.test(html));
ok("the editor shows what's missing", /Missing from the site \(it can't go live like this\)/.test(html));
// A site whose words were blanked (KB site-words-in-os) shows one stand-in service; the check must not call that complete.
{ const cl = client("showcase", 4); const blank = { ...cl, website: { ...cl.website, content: { hero: (cl.website.content || {}).hero } } };
  ok("🔴 a site with no services written can't pass the check (blanked words are caught)", siteMissing(blank, { theme: "showcase" }).some((m) => /No services are written/.test(m)));
  ok("a site with its services passes that line", !siteMissing(cl, { theme: "showcase" }).some((m) => /No services are written/.test(m))); }

if (fails.length) { console.log(`✗ ${fails.length} failed, ${pass} passed`); for (const f of fails) console.log("  - " + f); process.exit(1); }
console.log(`✓ site-everything-shown: ${pass} checks passed`);
