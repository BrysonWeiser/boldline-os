// 🔴 THE WEBSITE AI'S PHONE CHECK (Bryson, 2027-01-01: "while its making a website which is good for pc i want to make
// sure its also making it good for mobile as well"). The AI was told to design for phones first but never saw one. Now,
// after every answer that changed the draft, the OS opens each page at phone (390) and tablet (768) width in a hidden,
// sandboxed copy of the preview, measures it, and sends what does not fit back to the AI once (sitePhoneCheck in
// index.html). This file drives the REAL in-page code in a browser:
//  1. Our own designs and a well-made AI page measure clean. This matters for money: a false alarm is a paid fix round.
//  2. A page built like a computer screen (fixed widths, three squeezed columns, tiny text, a word too long for the
//     screen, small buttons) is caught, in plain sentences.
//  3. The wiring: one automatic fix round at most, the check's notes never reach the AI, the frame keeps the preview's
//     sandbox (verify-preview-safety), and the AI is told what a PHONE CHECK message means.
// Run: node tests/verify-site-phone-check.mjs   KB site-custom-build.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
let pass = 0; const fails = [];
const ok = (what, cond, detail = "") => { if (cond) pass++; else fails.push(`${what}${detail ? " — " + detail : ""}`); };
const { chromium } = createRequire(import.meta.url)("playwright");
const UI = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const { renderSite, pagesFor } = await import("../netlify/lib/site-render.mjs");
const D = await import("../netlify/lib/site-design.mjs");
const X = await import("../netlify/lib/site-custom.mjs");
const { DEMO } = await import("../scripts/site-showcase-demo.mjs");
const AIS = readFileSync(new URL("../netlify/lib/site-ai.mjs", import.meta.url), "utf8");

// The block of the OS that does the checking, exactly as shipped.
const a = UI.indexOf("function sitePhoneMeasure(T){"), z = UI.indexOf("const sitePhoneAsk=");
ok("the phone check is in the OS", a > 0 && z > a);
const BLOCK = UI.slice(a, UI.indexOf("\n", z) + 1);
const lib = new Function(BLOCK + "; return { sitePhoneLines, sitePhoneAsk, sitePhoneCheckDoc, SITE_CHECK_SIZES };")();
ok("it checks phone, tablet and computer widths", JSON.stringify(lib.SITE_CHECK_SIZES.map((s) => s[0])) === "[390,768,1280]");

// A business with a lot on its pages: long service names, many photos, seven towns.
const U = "https://abc.supabase.co/storage/v1/object/public/media/pc/";
const dims = [[4032, 3024, "place"], [3024, 4032, "place"], [4032, 3024, "results"], [3024, 4032, "team"], [1600, 1200, "place"], [1080, 1350, "results"]];
const media = dims.map(([w, h, s], i) => ({ path: `pc/p${i}.jpg`, url: `${U}p${i}.jpg?w=${w}&h=${h}`, category: "photo", subject: s, w, h, label: `Photo ${i}` }));
const P = media.map((m) => m.url);
const svc = ["Full interior and exterior detail", "Ceramic coating and paint protection", "Paint correction", "Pet hair removal", "Headlight restoration", "Engine bay cleaning"]
  .map((name) => ({ name, blurb: "Careful work, done right the first time.", detail: "We take our time on every panel, seat and vent so it looks new when we hand the keys back." }));
const site = (theme, extra = {}) => ({ ...DEMO, id: "pc", name: "Ridgeview Auto Spa", niche: "Auto Detailing", businessPhone: "(480) 555-0199", businessAddress: "1234 E Main St, Mesa, AZ 85203",
  campaignSetup: { serviceArea: "Mesa, Gilbert, Chandler, Tempe, Queen Creek, San Tan Valley, Scottsdale" }, contactWays: "phone", intake: { how: "call" }, mediaLibrary: media,
  website: { ...DEMO.website, theme, brandName: "Ridgeview Auto Spa", brandColor: "#B8902E", publicEmail: "", stock: [],
    reviews: [{ name: "Jess L.", text: "Car looks brand new. They got out stains I thought were permanent and were on time.", stars: 5 }, { name: "Mark D.", text: "Fair price, careful work.", stars: 5 }, { name: "Ana P.", text: "Booked in a minute.", stars: 5 }],
    content: { ...DEMO.website.content, services: svc, hero: { ...DEMO.website.content.hero, headline: "Love your car again", lineA: "Love your", lineB: "car again." } }, ...extra } });

// A well-made AI page: one column on a phone, two or three on a computer.
const GOOD_CSS = `.x-hero{display:grid;gap:24px;padding:96px 0 48px;align-items:center}.x-hero h1{font-size:clamp(38px,8vw,92px);line-height:.98}
.x-hero img{width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:12px}@media(min-width:900px){.x-hero{grid-template-columns:1.1fr .9fr}}
.x-cols{display:grid;gap:18px}@media(min-width:700px){.x-cols{grid-template-columns:repeat(2,1fr)}}@media(min-width:1100px){.x-cols{grid-template-columns:repeat(3,1fr)}}
.x-cols p{font-size:17px;line-height:1.6}`;
const GOOD_HOME = `<section class="x-hero wrap"><div><h1 class="disp">Love your car again</h1><p>Hand washed and protected at your door, anywhere in {{area}}.</p>{{cta}}</div><figure><img src="${P[0]}" alt="A detailed car"></figure></section>
<section><div class="wrap"><h2>Why people pick us</h2><div class="x-cols"><p>We show up on time, bring our own water and power, and we do not rush a single panel on your car.</p><p>Every job gets photos before and after, so you can see exactly what changed and what it cost you.</p><p>If something is not right, tell us and we come back to fix it. No charge and no arguing about it.</p></div></div></section>
<section><div class="wrap"><h2>What we do</h2>{{services_brief}}</div></section><section><div class="wrap"><h2>Recent work</h2>{{gallery}}</div></section><section><div class="wrap">{{reviews}}</div></section>`;
// The same page built like a computer screen: it ignores the phone completely.
const BAD_CSS = `.x-hero{display:grid;grid-template-columns:1.1fr .9fr;gap:24px;padding:96px 0 48px}.x-hero h1{font-size:88px;line-height:.98}
.x-cols{display:grid;grid-template-columns:repeat(3,1fr);gap:18px}.x-cols p{font-size:11px}.x-wide{width:980px}.x-tiny{display:inline-block;padding:4px 10px;font-size:12px}`;
const BAD_HOME = GOOD_HOME.replace("<h1 class=\"disp\">Love your car again</h1>", "<h1 class=\"disp\">Uncompromising craftsmanship</h1>")
  .replace("</figure></section>", "</figure></section><section><div class=\"wrap\"><div class=\"x-wide\"><p>Serving the whole valley since 2014, with the same two people doing every single car.</p></div><a class=\"x-tiny\" href=\"tel:+14805550199\">Call now</a></div></section>");
const custom = (css, home) => site("showcase", { design: { ...D.cleanDesign({ name: "Night Garage", base: "editorial", colors: { bg: "#0E1412", surface: "#151C19", ink: "#F3EBDD", muted: "#B9B2A6", accent: "#C9A86A" },
  headingFont: "Cormorant Garamond", bodyFont: "Manrope", radius: 10, css }, { photos: P.map((url) => ({ url })) }), pages: { home: X.cleanCustomHtml(home, { okPhotos: P, okMedia: [] }) } } });

const svgFor = (url) => { const u = new URL(url); const sm = /small\.jpg/.test(url); const w = sm ? 400 : +u.searchParams.get("w") || 1600, h = sm ? 300 : +u.searchParams.get("h") || 1200; return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="#678"/></svg>`; };
const b = await chromium.launch();
// The OS at a computer width, as Bryson uses it. The check builds its own hidden frames at phone and tablet width inside it.
const ctx = await b.newContext({ viewport: { width: 1280, height: 800 } });
await ctx.route(/^https:.*/, (r) => /supabase|pexels|\.(jpe?g|png|webp)/.test(r.request().url()) ? r.fulfill({ contentType: "image/svg+xml", body: svgFor(r.request().url()) }) : r.abort());
const os = await ctx.newPage();
await os.setContent("<!doctype html><html><body><h1>OS</h1></body></html>");
await os.addScriptTag({ content: BLOCK + ";window.__pc={sitePhoneFrame,sitePhoneCheckDoc,SITE_CHECK_SIZES};" });
const measure = (html) => os.evaluate(async (html) => { const out = {};
  for (const [w, h, size] of window.__pc.SITE_CHECK_SIZES) { const t = "t" + Math.random().toString(36).slice(2); out[size] = await window.__pc.sitePhoneFrame(window.__pc.sitePhoneCheckDoc(html, t), t, w, h); }
  out.left = document.querySelectorAll("iframe").length; out.url = location.href; return out; }, html);

// 1. Nothing false on what we already know is good.
let clean = 0, seen = 0;
for (const th of ["showcase", "cinematic", "editorial", "aurora"]) { const cl = site(th);
  for (const pg of pagesFor(cl).filter((x) => x.id !== "blog")) { const r = await measure(renderSite(cl, pg.id, { base: "https://x.example/site/pc", theme: th }));
    for (const size of ["phone", "tablet", "computer"]) { seen++; const got = r[size]; ok(`${th} ${pg.id} on a ${size} measures`, Array.isArray(got), String(got));
      if (Array.isArray(got)) { if (!got.length) clean++; ok(`${th} ${pg.id} on a ${size}: no false alarm`, got.length === 0, got.join("; ")); } }
    ok(`${th} ${pg.id}: the hidden frames are gone afterwards and the OS did not move`, r.left === 0 && r.url === "about:blank", `${r.left} frames, ${r.url}`); } }
ok("every built-in design page measured", clean === seen && seen >= 48, `${clean} clean of ${seen}`);
{ const r = await measure(renderSite(custom(GOOD_CSS, GOOD_HOME), "home", { base: "https://x.example/site/pc", theme: "custom" }));
  ok("a well-made AI page measures clean on a phone", Array.isArray(r.phone) && r.phone.length === 0, String(r.phone));
  ok("a well-made AI page measures clean on a tablet", Array.isArray(r.tablet) && r.tablet.length === 0, String(r.tablet));
  ok("a well-made AI page measures clean on a computer", Array.isArray(r.computer) && r.computer.length === 0, String(r.computer)); }
// Bryson, 2027-01-01: "always make sure words and images are always clear and never blurred or distorted ... doesnt make
// things to small or dispraportioned". Each is caught on a computer, in words.
{ const SMALL = `${U}small.jpg?w=400&h=300`;
  const css = GOOD_CSS + `.q-stretch{width:100%;height:220px;object-fit:fill}.q-blur{filter:blur(6px)}.q-tiny p{font-size:12px}.q-split{display:grid;grid-template-columns:1fr 1fr;gap:32px;align-items:center}.q-split img{width:100%;height:640px;object-fit:cover}.q-big{width:100%;aspect-ratio:16/9;object-fit:cover}`;
  const home = GOOD_HOME + `<section><div class="wrap"><img class="q-stretch" src="${P[1]}" alt="Stretched"><img class="q-big" src="${SMALL}" alt="Too small a file"><p class="q-blur">A line of words someone put a blur filter on, which nobody can read.</p>
<div class="q-tiny"><p>Words set at twelve pixels on a computer screen, which is too small for anyone to read comfortably at a glance.</p></div>
<div class="q-split"><div><h3>Pick your detail</h3><p>Choose a package.</p></div><img src="${P[0]}" alt="Tall photo"></div></div></section>`;
  const cl = custom(css, home); cl.mediaLibrary = [...cl.mediaLibrary, { path: "pc/small.jpg", url: SMALL, category: "photo", subject: "place", w: 400, h: 300, label: "Small" }];
  cl.website.design.pages.home = X.cleanCustomHtml(home, { okPhotos: [...P, SMALL], okMedia: [] });
  const html = renderSite(cl, "home", { base: "https://x.example/site/pc", theme: "custom" });
  ok("the quality test page keeps its problems through the cleaner", html.includes("q-stretch") && html.includes("small.jpg") && html.includes("q-split"));
  const r = await measure(html), c = (r.computer || []).join("\n");
  ok("🔴 a stretched photo is caught", /"Stretched"\) is stretched out of shape/.test(c), c);
  ok("🔴 a photo shown bigger than its file is caught as blurry", /"Too small a file"\) is shown bigger than the file \(400px wide shown at \d+px\), so it looks blurry/.test(c), c);
  ok("🔴 blurred words are caught", /"A line of words someone put a blur[^\n]*is blurred/.test(c), c);
  ok("🔴 words too small on a computer are caught", /"Words set at twelve pixels[^\n]*12px text, small to read on a computer/.test(c), c);
  ok("🔴 small text beside a photo far taller than it is caught", /the words beside a photo \("Pick your detail[^\n]*fill under half its height/.test(c), c); }
{ const html = renderSite(custom(GOOD_CSS + ".x-hero h1{font-size:190px}.x-cols p{font-size:30px}", GOOD_HOME), "home", { base: "https://x.example/site/pc", theme: "custom" });
  const r = await measure(html), c = (r.computer || []).join("\n");
  ok("🔴 a heading far too big for the screen is caught", /h1[^\n]*is 190px, too big for the screen/.test(c), c);
  ok("🔴 a paragraph blown up to heading size is caught", /is a paragraph blown up to 30px/.test(c), c); }

// 2. A computer-only page is caught, in words.
{ const html = renderSite(custom(BAD_CSS, BAD_HOME), "home", { base: "https://x.example/site/pc", theme: "custom" });
  ok("the broken page really is the AI's page", html.includes("x-wide") && html.includes("Uncompromising"));
  const r = await measure(html), ph = (r.phone || []).join("\n");
  ok("🔴 a computer-only page is caught on a phone", Array.isArray(r.phone) && r.phone.length >= 4, ph);
  ok("it names the block wider than the screen", /runs off the side of the screen/.test(ph), ph);
  ok("it names the squeezed columns", /squeezed into a column \d+px wide/.test(ph), ph);
  ok("it names the tiny text", /too small to read \(11px\)/.test(ph), ph);
  ok("it names the word too long for the screen", /h1[^\n]*(has a word too long to fit|runs off the side)/.test(ph), ph);
  ok("it names the button too small to tap", /"Call now" is too small to tap/.test(ph), ph);
  ok("the tablet is checked too", Array.isArray(r.tablet) && r.tablet.length >= 1, (r.tablet || []).join("; "));
  const lines = lib.sitePhoneLines([{ page: "home", label: "Home", size: "phone", problems: r.phone }, { page: "home", label: "Home", size: "tablet", problems: r.tablet }]);
  ok("a problem found at both widths is one line", lines.some((l) => /phone and tablet/.test(l)), lines);
  ok("each line says which page", lines.every((l) => /^Home page, /.test(l)), lines);
  const ask = lib.sitePhoneAsk(lines);
  ok("the message to the AI starts PAGE CHECK and lists every line", ask.startsWith("PAGE CHECK") && lines.every((l) => ask.includes(l)));
  ok("it asks for media queries and leaves the computer layout alone", /media queries/.test(ask) && /leave the computer layout exactly as it is/.test(ask) && /object-fit:cover/.test(ask));
  ok("no dashes in the message (it shapes how the AI writes)", !/[—–]/.test(ask)); }
// A page that scrolls sideways is caught even when nothing is named.
{ const html = renderSite(custom(GOOD_CSS + "html,body{overflow-x:visible!important}.x-cols{width:1400px}", GOOD_HOME), "home", { base: "https://x.example/site/pc", theme: "custom" });
  const r = await measure(html); ok("a page wider than a phone is caught", (r.phone || []).some((x) => /runs off|scrolls sideways/.test(x)), String(r.phone)); }
// A page that never answers is not guessed at.
{ const r = await os.evaluate(() => window.__pc.sitePhoneFrame("<p>no script</p>", "never", 390, 844).then((v) => v === null));
  ok("a page that cannot be measured says nothing (no invented problems)", r); }
await b.close();

// 3. The wiring.
const chat = UI.slice(UI.indexOf("function SiteAIChat("), UI.indexOf("// What a standard client sees where the AI editor would be"));
ok("the editor hands the chat its pages, design and draft", /<SiteAIChat [\s\S]{0,240}phoneTarget=\{\(\)=>phoneRef\.current\}/.test(UI) && /phoneRef\.current=\{client:preview,pages:pvPages,theme:siteTheme\}/.test(UI));
ok("a check is asked for only when the AI changed something", /if\(job\.draft&&\(job\.done\|\|\[\]\)\.length\) setPendingCheck\(\{auto:autoRef\.current,seq:seqRef\.current\}\)/.test(chat));
// Since 2027-01-02 Claude answers and checks its own pages first (KB site-claude), so the OS never sends a fix on its own.
ok("🔴 no automatic fix round: what the check finds is shown with a button", !/sendRef\.current\(sitePhoneAsk/.test(chat) && /phone:lines,text:`Page check: \$\{n\} thing/.test(chat));
ok("a newer message wins over an older check", /if\(found===null\|\|seq!==seqRef\.current\) return;/.test(chat));
ok("the check's notes never reach the AI", /next\.filter\(m=>!m\.error&&!m\.note\)\.map\(siteAiTurn\)/.test(chat));
ok("a page he can still fix himself: a button sends what is left", /Ask Claude to fix these/.test(chat) && /send\(sitePhoneAsk\(m\.phone\),\{auto:true/.test(chat));
ok("he sees the short version, the AI gets the full list", /\{m\.shown\|\|m\.text\}/.test(chat));
ok("a fix still running after a refresh stays marked as the check's own", /auto:!!opts\.auto\}/.test(chat) && /autoRef\.current=!!j\.auto;/.test(chat));
ok("he sees it checking", /Checking every page on a phone, a tablet and a computer/.test(chat));
const frame = BLOCK.slice(BLOCK.indexOf("const sitePhoneFrame="), BLOCK.indexOf("async function sitePhoneCheck"));
ok("🔴 the hidden frame keeps the preview's sandbox (scripts only, never same-origin or forms)", /setAttribute\("sandbox","allow-scripts"\)/.test(frame) && !/allow-same-origin|allow-forms|allow-top|allow-popups/.test(frame));
ok("the hidden frame listens only to itself", /e\.source===f\.contentWindow/.test(frame) && /d\.blPhoneCheck===token/.test(frame));
ok("the hidden frame is removed and cannot be clicked", /f\.remove\(\)/.test(frame) && /pointer-events:none/.test(frame) && /aria-hidden/.test(frame));
ok("the check fetches the same owner-only preview the editor shows", /action:"preview",client,page:j\.page,theme/.test(BLOCK));
ok("the measuring script is added only to the check's own copy", (UI.match(/sitePhoneCheckDoc\(/g) || []).length === 1);
ok("🔴 the measuring script runs as written when injected (no arrows, spreads or template strings)", (() => { const f = BLOCK.slice(0, BLOCK.indexOf("// The preview page with")); return !/=>|\.\.\.|`/.test(f); })());
ok("🔴 no closing script tag written out in the OS (it would end the whole app's script there: a blank screen)", !/<\/script>/i.test(BLOCK));
ok("🔴 the AI is told what a PAGE CHECK message means", /When a message starts with PAGE CHECK/.test(AIS) && /leave everything else as it is/.test(AIS));
// The habits Bryson named (2027-01-01): the heavy green bar on top, little drawings as "enhanced", words stacked in a corner.
const PREM = AIS.slice(AIS.indexOf("PREMIUM MEANS RESTRAINT"), AIS.indexOf("Motion that feels expensive"));
ok("🔴 the AI is told premium is restraint, not more", PREM.length > 500 && /the right amount of motion, copy and placement/.test(PREM));
ok("🔴 no heavy solid bar as the header", /A flat slab of heavy colour across the top as the header/.test(PREM) && /never a solid band/.test(PREM));
ok("🔴 no drawings to fill space; fuller means photos, proof and copy", /doodles, clip art/.test(PREM) && /little illustrations/.test(PREM) && /rating and review count next to the main button/.test(PREM));
ok("🔴 use the space: one even width, balanced splits, rows that span it", /same content width/.test(PREM) && /balanced/.test(PREM) && /3 or 4 across/.test(PREM) && /Stacking words/.test(PREM));
ok("🔴 sizes that read and photos that stay sharp", /never under 15/.test(PREM) && /object-fit:cover with an aspect-ratio/.test(PREM) && /never show a photo wider than the file/.test(PREM) && /never put a blur or filter/.test(PREM));
ok("the site he likes is described, never copied, and no numbers are made up", /glassmobiledetailing\.com/.test(PREM) && /never copy its words/.test(PREM) && /only use numbers and promises this business has given you/.test(PREM));
ok("no dashes in the premium rules", !/[—–]/.test(PREM));
ok("the AI is told the phone rules it is measured on", /body text is at least 16 pixels/.test(AIS) && /no word is wider than the screen/.test(AIS) && /no photo is taller than the screen/.test(AIS) && /390, 768 and 1280 pixels/.test(AIS));
ok("no dashes in what the AI is told about the check", !/[—–]/.test(AIS.slice(AIS.indexOf("On a phone every multi-column"), AIS.indexOf("leave everything else as it is"))));

if (fails.length) { console.log(`✗ ${fails.length} failed, ${pass} passed`); for (const f of fails) console.log("  - " + f); process.exit(1); }
console.log(`✓ site-phone-check: ${pass} checks passed`);
