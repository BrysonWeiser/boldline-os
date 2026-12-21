// A logo fits the header it sits on, on websites AND landing pages, measured in a real browser (KB logo-cutout).
// Bryson, 2026-12-09, Springbok's website showing its logo in a white box: "Remember for not only the landing pages but
// websites to that the logo shouldn't have a background and needs to fit in with the site and the look".
import { createRequire } from "node:module";
import zlib from "node:zlib";
let chromium = null;
try { ({ chromium } = createRequire(import.meta.url)("/opt/node22/lib/node_modules/playwright")); } catch {}
if (!chromium) { console.log("verify-logo-fit: skipped, no browser in this environment"); process.exit(0); }
const { renderSite } = await import("../netlify/lib/site-render.mjs");
const { renderLandingPage } = await import("../netlify/functions/landing.mjs");
const { LANDING_DEMOS } = await import("../scripts/site-showcase-demo.mjs");
const { cleanLogo, logoSourceOf } = await import("../netlify/lib/logo-cutout.mjs");

let pass = 0, fail = 0;
const ok = (n, c, why = "") => { if (c) pass++; else { fail++; console.log("  FAIL ", n, why ? `(${why})` : ""); } };

// A real PNG: a black wordmark (4:1) on a see-through background, or a white box (opaque) version.
const crc = (buf) => { let c = ~0; for (const b of buf) { c ^= b; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xEDB88320 & -(c & 1)); } return ~c >>> 0; };
const chunk = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]); const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const c = Buffer.alloc(4); c.writeUInt32BE(crc(b)); return Buffer.concat([l, b, c]); };
const png = (w, h, px) => { const rows = []; for (let y = 0; y < h; y++) { const r = [0]; for (let x = 0; x < w; x++) r.push(...px(x, y)); rows.push(Buffer.from(r)); }
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ih), chunk("IDAT", zlib.deflateSync(Buffer.concat(rows))), chunk("IEND", Buffer.alloc(0))]); };
const ink = (x, y) => (y > 8 && y < 32 && x % 20 < 12);
const CLEAR = png(160, 40, (x, y) => (ink(x, y) ? [10, 10, 10, 255] : [0, 0, 0, 0]));
const BOXED = png(160, 40, (x, y) => (ink(x, y) ? [10, 10, 10, 255] : [255, 255, 255, 255]));
// A two-colour logo (black and gold stripes): both colours must survive on every header (Bryson, 2026-12-20).
const TWO = png(160, 40, (x, y) => (y > 8 && y < 32 ? (x % 40 < 12 ? [10, 10, 10, 255] : x % 40 >= 20 && x % 40 < 32 ? [200, 150, 30, 255] : [0, 0, 0, 0]) : [0, 0, 0, 0]));
// The colour the visitor actually sees at a spot inside the logo (fraction of its width/height), read off a screenshot.
const seen = async (p, sel, fx, fy) => { const r = await p.evaluate((sel) => { const b = document.querySelector(sel).getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height }; }, sel);
  const shot = (await p.screenshot({ clip: { x: r.x + r.w * fx - 1, y: r.y + r.h * fy - 1, width: 3, height: 3 } })).toString("base64");
  return p.evaluate(async (b64) => { const im = new Image(); im.src = "data:image/png;base64," + b64; await im.decode(); const c = document.createElement("canvas"); c.width = 3; c.height = 3;
    const x = c.getContext("2d"); x.drawImage(im, 0, 0); return [...x.getImageData(1, 1, 1, 1).data.slice(0, 3)]; }, shot); };
const near = (c, want, tol = 40) => c.every((v, i) => Math.abs(v - want[i]) <= tol);
const COLOUR_CHANGERS = /brightness|invert|grayscale|sepia|saturate|hue-rotate|contrast/;
const ORIG = "https://x.supabase.co/storage/v1/object/public/m/c1/logo/Springbok Logo.png";
const CLEAN = "https://x.supabase.co/storage/v1/object/public/m/c1/logo-clean/a.png";

// 1. The clean copy is found even when the address is written differently (the Springbok bug).
const cl0 = { logoClean: { [ORIG]: { url: CLEAN } } };
ok("🔴 clean copy found for an address with spaces written as %20", cleanLogo(cl0, ORIG.replace(/ /g, "%20")) === CLEAN);
ok("clean copy found as typed", cleanLogo(cl0, ORIG) === CLEAN);
ok("Keep its background is still respected", cleanLogo({ logoClean: { [ORIG]: { url: CLEAN, keep: true } } }, ORIG) === ORIG);
// 2. One logo: landing page and website pick the same file.
const two = { brandLogo: "https://a.co/brand.png", mediaLibrary: [{ category: "logo", url: "https://a.co/lib.png", path: "l" }] };
ok("🔴 the uploaded logo wins over the library's first logo, for both", logoSourceOf(two, two.mediaLibrary[0]) === "https://a.co/brand.png");

// 3. In a browser.
const d = LANDING_DEMOS.find((x) => x.slug === "car-detailing").demo;
const withLogo = (extra = {}) => ({ ...d, brandLogo: ORIG, logoClean: { [ORIG]: { url: CLEAN } }, mediaLibrary: [...(d.mediaLibrary || [])], ...extra });
const b = await chromium.launch();
const open = async (html, w, serve = CLEAN, body = CLEAR) => {
  const p = await b.newPage({ viewport: { width: w, height: 900 } });
  await p.route("https://x.supabase.co/**", (r) => r.fulfill({ status: 200, contentType: "image/png", headers: { "access-control-allow-origin": "*" }, body: r.request().url() === serve ? body : body }));
  await p.route(/^https:\/\/(?!x\.supabase\.co).*/, (r) => r.abort());
  await p.setContent(html, { waitUntil: "load" }); await p.waitForTimeout(2300); return p;
};
for (const th of ["showcase", "cinematic", "editorial", "aurora"]) {
  for (const mode of ["dark", "light"]) {
    const html = renderSite(withLogo({ website: { ...d.website, theme: th, mode } }), "home", { base: "https://boldlinemedia.netlify.app/site/x", theme: th });
    ok(`${th}/${mode}: the website shows the clean copy, not the boxed original`, html.includes(CLEAN) && !html.includes("Springbok Logo"));
    const p = await open(html, 390);
    const r = await p.evaluate(() => { const im = document.querySelector(".hd .brand img"); const a = im.closest("a"); const span = a.querySelector("span");
      const m = String(getComputedStyle(a).color).match(/\d+/g).map(Number); const textLight = (0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]) / 255 > 0.6;
      return { w: im.classList.contains("lg-w"), k: im.classList.contains("lg-k"), filter: getComputedStyle(im).filter, textLight, nameHidden: !span || getComputedStyle(span).display === "none", sideways: document.documentElement.scrollWidth - innerWidth }; });
    ok(`🔴 ${th}/${mode}: a black logo keeps its colour: a soft light glow on a dark header, untouched on a light one`, (r.textLight ? (r.w && /drop-shadow/.test(r.filter)) : (!r.w && !r.k)) && !COLOUR_CHANGERS.test(r.filter), JSON.stringify(r));
    ok(`${th}/${mode}: a wide logo already says the name, so the typed name beside it is hidden`, r.nameHidden, JSON.stringify(r));
    ok(`${th}/${mode}: no sideways scroll`, r.sideways <= 0);
    await p.close();
  }
}
// 🔴 THE LOGO'S COLOURS NEVER CHANGE (Bryson, 2026-12-20, Springbok's logo painted white on Showcase's photo header:
// "make sure that no matter what type of website we are on the colors for their logo always stays the same"). Read off
// the screen: the black stays black and the gold stays gold, on every design, light and dark, phone and desktop.
for (const th of ["showcase", "cinematic", "editorial", "aurora"]) for (const mode of ["dark", "light"]) for (const w of [390, 1280]) {
  const html = renderSite(withLogo({ website: { ...d.website, theme: th, mode } }), "home", { base: "https://boldlinemedia.netlify.app/site/x", theme: th });
  const p = await open(html, w, CLEAN, TWO);
  const black = await seen(p, ".hd .brand img", 6 / 160, 0.5), gold = await seen(p, ".hd .brand img", 26 / 160, 0.5);
  ok(`🔴 ${th}/${mode} @${w}: the logo's black and gold look exactly as uploaded`, near(black, [10, 10, 10]) && near(gold, [200, 150, 30]), `black ${black} gold ${gold}`);
  await p.close();
}
for (const dark of [false, true]) {
  const html = renderLandingPage(withLogo({ landingPage: { ...(d.landingPage || {}), logo: ORIG, headline: "H", subheadline: "S", design: { ...((d.landingPage || {}).design || {}), background: dark ? "dark" : "clean" } } }));
  const p = await open(html, 390, CLEAN, TWO);
  const black = await seen(p, ".hdr .blogo", 6 / 160, 0.5), gold = await seen(p, ".hdr .blogo", 26 / 160, 0.5);
  ok(`🔴 landing (${dark ? "dark" : "light"}): the logo's black and gold look exactly as uploaded`, near(black, [10, 10, 10]) && near(gold, [200, 150, 30]), `black ${black} gold ${gold}`);
  await p.close();
}
{ const { LOGO_FIT_CSS } = await import("../netlify/lib/logo-cutout.mjs");
  ok("🔴 the logo styles never change a colour (glow only)", !COLOUR_CHANGERS.test(LOGO_FIT_CSS) && /\.lg-w\{filter:drop-shadow/.test(LOGO_FIT_CSS) && /\.lg-k\{filter:drop-shadow/.test(LOGO_FIT_CSS)); }
// 🔴 THE BOX NEVER REACHES A VISITOR (Bryson, 2026-12-14, Springbok's website, the white box AGAIN after several fixes:
// "ive had you fix this mulitple times so make sure now you make a note of it and check it"). A logo the OS never got to
// clean (no saved see-through copy at all) is cleaned by the page itself, on every design, light and dark headers.
const boxAt = async (p, sel) => p.evaluate((sel) => { const im = document.querySelector(sel); const r = im.getBoundingClientRect();
  const c = document.createElement("canvas"); c.width = im.naturalWidth; c.height = im.naturalHeight; const x = c.getContext("2d"); x.drawImage(im, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height).data; let see = 0; for (let i = 3; i < d.length; i += 4) if (d[i] < 40) see++;
  return { cut: im.getAttribute("data-lg"), clear: see / (d.length / 4), blend: getComputedStyle(im).mixBlendMode, cls: im.className, shown: r.width > 0 && r.height > 0 }; }, sel);
const RAW = { ...d, brandLogo: ORIG, logoClean: {} };
for (const th of ["showcase", "cinematic", "editorial", "aurora"]) for (const mode of ["dark", "light"]) {
  const html = renderSite({ ...RAW, website: { ...d.website, theme: th, mode } }, "home", { base: "https://boldlinemedia.netlify.app/site/x", theme: th });
  const p = await open(html, 1280, ORIG, BOXED);
  const r = await boxAt(p, ".hd .brand img");
  ok(`🔴 ${th}/${mode}: a logo with a white box that was never cleaned is cut out by the page itself`, r.cut === "cut" && r.clear > 0.3 && r.shown, JSON.stringify(r));
  await p.close();
}
for (const dark of [false, true]) {
  const html = renderLandingPage({ ...RAW, landingPage: { ...(d.landingPage || {}), logo: ORIG, headline: "H", subheadline: "S", design: { ...((d.landingPage || {}).design || {}), background: dark ? "dark" : "clean" } } });
  const p = await open(html, 390, ORIG, BOXED);
  const r = await boxAt(p, ".hdr .blogo");
  ok(`🔴 landing (${dark ? "dark" : "light"}): a never-cleaned boxed logo is cut out by the page itself`, r.cut === "cut" && r.clear > 0.3, JSON.stringify(r));
  await p.close();
}
// "Keep its background" (chosen in the OS) is respected: the page neither cuts nor blends nor recolours it.
{ const kept = { ...d, brandLogo: ORIG, logoClean: { [ORIG]: { keep: true } } };
  const html = renderSite({ ...kept, website: { ...d.website, theme: "showcase", mode: "dark" } }, "home", { base: "https://boldlinemedia.netlify.app/site/x", theme: "showcase" });
  const p = await open(html, 390, ORIG, BOXED);
  const r = await p.evaluate(() => { const im = document.querySelector(".hd .brand img"); return { cls: im.className, cut: im.getAttribute("data-lg"), blend: getComputedStyle(im).mixBlendMode }; });
  ok("a logo kept with its background on purpose is left exactly as it is", !/lg-w|lg-k/.test(r.cls) && !r.cut && r.blend === "normal", JSON.stringify(r)); await p.close(); }
// A logo whose host will not let the page read it (no CORS): on a light header the white box is blended away.
{ const html = renderSite({ ...RAW, website: { ...d.website, theme: "editorial", mode: "light" } }, "home", { base: "https://boldlinemedia.netlify.app/site/x", theme: "editorial" });
  const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
  // The readable copy is refused (what a host without CORS amounts to); the visible logo still loads.
  await p.route("https://x.supabase.co/**", (r) => ("origin" in r.request().headers() ? r.abort() : r.fulfill({ status: 200, contentType: "image/png", body: BOXED })));
  await p.route(/^https:\/\/(?!x\.supabase\.co).*/, (r) => r.abort());
  await p.setContent(html, { waitUntil: "load" }); await p.waitForTimeout(2300);
  const r = await p.evaluate(() => { const im = document.querySelector(".hd .brand img"); return { blend: getComputedStyle(im).mixBlendMode, shown: im.naturalWidth > 0 }; });
  ok("🔴 editorial/light: a logo on a host that blocks reading still loses its white box (blended into the header)", r.blend === "multiply" && r.shown, JSON.stringify(r)); await p.close(); }
{ const { logoKeptOf, logoFitJS, logoCopyURL, serveLogoCopy } = await import("../netlify/lib/logo-cutout.mjs");
  ok("the logo copy address is a path (no BoldLine address on a client's page)", logoCopyURL({ landingSlug: "springbok" }) === "/.netlify/functions/landing?slug=springbok&logo=1");
  const fake = (type, body = new Uint8Array([1, 2, 3])) => async () => new Response(body, { status: 200, headers: { "content-type": type } });
  const okCopy = await serveLogoCopy("https://old.site/logo.png", fake("image/png"));
  ok("🔴 the logo copy is readable by the page", okCopy.status === 200 && okCopy.headers.get("access-control-allow-origin") === "*" && /sandbox/.test(okCopy.headers.get("content-security-policy")));
  ok("🔴 the logo copy refuses an SVG (it could carry script under our address)", (await serveLogoCopy("https://old.site/logo.svg", fake("image/svg+xml"))).status === 404);
  ok("the logo copy refuses a web page", (await serveLogoCopy("https://old.site/", fake("text/html"))).status === 404);
  ok("the logo copy refuses a plain http address", (await serveLogoCopy("http://old.site/logo.png", fake("image/png"))).status === 404);
  const landSrc = (await import("node:fs")).readFileSync(new URL("../netlify/functions/landing.mjs", import.meta.url), "utf8");
  ok("🔴 the copy service only ever serves the matched client's own logo", /searchParams\.get\("logo"\) === "1"\) return serveLogoCopy\(logoSourceOf\(data\.data/.test(landSrc));
  ok("logoKeptOf: keep is found even when the address is written differently", logoKeptOf({ brandLogo: ORIG.replace(/ /g, "%20"), logoClean: { [ORIG]: { keep: true } } }) === true);
  ok("logoKeptOf: an ordinary logo is not kept", logoKeptOf({ brandLogo: ORIG, logoClean: { [ORIG]: { url: CLEAN } } }) === false);
  const js = logoFitJS(".x").replace(/https?:\/\//g, "");
  ok("the shipped logo script carries no // comment and parses", !/\/\//.test(js) && (() => { try { new Function(js); return true; } catch { return false; } })()); }
// A logo host without CORS must never break the visible logo: only the hidden measuring copy asks for CORS.
{ const html = renderSite(withLogo({ website: { ...d.website, theme: "showcase", mode: "dark" } }), "home", { base: "https://boldlinemedia.netlify.app/site/x", theme: "showcase" });
  const tag = (html.match(/<img[^>]*class="?[^"]*"?[^>]*>|<a[^>]*class="brand"[^>]*>[\s\S]*?<\/a>/) || [""])[0];
  ok("the visible logo never asks for CORS (a host without it would blank the logo)", !/<a[^>]*class="brand"[^>]*>[^]*?crossorigin/i.test(html.slice(html.indexOf('class="brand"') - 200, html.indexOf('class="brand"') + 600))); }
// Landing page: same logo, same rule.
for (const dark of [false, true]) {
  const html = renderLandingPage(withLogo({ landingPage: { ...(d.landingPage || {}), logo: ORIG, headline: "H", subheadline: "S", design: { ...((d.landingPage || {}).design || {}), background: dark ? "dark" : "clean" } } }));
  ok(`landing (${dark ? "dark" : "light"}): shows the clean copy (resized address)`, html.includes("logo-clean/a.png") && !html.includes("Springbok Logo"));
  ok("landing: the fit script carries no // comment (it ships to the client's domain)", !/[^:]\/\/ /.test((html.match(/<script>\(function\(\)\{var im=[\s\S]*?<\/script>/) || [""])[0]));
  const p = await open(html, 390);
  const r = await p.evaluate(() => { const im = document.querySelector(".hdr .blogo"); const m = String(getComputedStyle(im.parentNode).color).match(/\d+/g).map(Number);
    return { w: im.classList.contains("lg-w"), textLight: (0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]) / 255 > 0.6 }; });
  ok(`landing (${dark ? "dark" : "light"}): a black logo gets the light glow on a dark header, nothing on a light one`, r.textLight === r.w, JSON.stringify(r));
  await p.close();
}
await b.close();
console.log(fail ? `\n✗ verify-logo-fit: ${pass} passed, ${fail} FAILED` : `✓ verify-logo-fit: ${pass} checks passed`);
process.exit(fail ? 1 : 0);
