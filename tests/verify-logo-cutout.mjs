// A logo is just the logo, never a box (Bryson, 2026-12-07, Springbok's logo in a white rectangle on a cream header:
// "it should just be the logo with no background even if they upload one with a background (unless the background is
// meant to be with the logo)"). What has to stay true:
//  1. A plain light background running in from the edges is removed; white INSIDE the logo stays; the margin is trimmed.
//  2. A coloured or dark panel, a busy edge (a photo) and an already see-through logo are left exactly as they are.
//  3. The server records the cleaned copy against the original, only for this client's own logos and own folder, and
//     Bryson's "Keep its background" survives a re-clean.
//  4. The landing page, all websites, emails and the portal brand kit show the cleaned copy; "keep" shows the original.
//  5. The OS cleans every logo in the background, the portal cleans right after a logo upload, and nothing that
//     RENDERS a page ever runs it (a preview can't write; KB preview-safety). The OS copy is the server's, exactly.
//  6. In a real browser, the whole thing works end to end: canvas, upload, record.
// Run: node tests/verify-logo-cutout.mjs
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

process.env.ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY || "test";
const ROOT = join(fileURLToPath(new URL(".", import.meta.url)), "..");
const src = (f) => readFileSync(join(ROOT, f), "utf8");
const UI = src("index.html");
let pass = 0; const fails = [];
const ok = (what, cond, detail = "") => { if (cond) pass++; else fails.push(`${what}${detail ? " — " + detail : ""}`); };
const L = await import("../netlify/lib/logo-cutout.mjs");

// ── 1 and 2: the pixels ───────────────────────────────────────────────────────
const canvas = (w, h, fill) => { const px = new Uint8ClampedArray(w * h * 4); for (let i = 0; i < w * h; i++) px.set(fill(i % w, Math.floor(i / w)), i * 4); return px; };
const at = (px, w, x, y) => Array.from(px.slice((y * w + x) * 4, (y * w + x) * 4 + 4));
const W = 200, H = 100;
const WHITE = [255, 255, 255, 255], CREAM = [245, 239, 227, 255], NAVY = [20, 33, 61, 255], GOLD = [201, 162, 39, 255];
// A gold ring with white inside it, a dark bar of text, on a white background with a little JPEG-style noise.
const logo = (bg, noise = 0) => (x, y) => {
  const d = Math.hypot(x - 50, y - 50);
  if (d >= 22 && d <= 34) return GOLD;
  if (x >= 100 && x <= 170 && y >= 42 && y <= 58) return [30, 30, 30, 255];
  const n = noise ? ((x * 7 + y * 13) % (2 * noise + 1)) - noise : 0;
  return [bg[0] + n, bg[1] + n, bg[2] + n, 255].map((v, i) => (i < 3 ? Math.max(0, Math.min(255, v)) : v));
};
{
  const px = canvas(W, H, logo(WHITE, 6)); const r = L.blCutout(px, W, H);
  ok("🔴 a logo on a white background is cut out", r.changed && r.why === "cut", JSON.stringify(r));
  ok("🔴 its corners become see-through", at(px, W, 0, 0)[3] === 0 && at(px, W, W - 1, H - 1)[3] === 0 && at(px, W, 185, 10)[3] === 0);
  ok("the logo itself stays solid", at(px, W, 50, 22)[3] === 255 && at(px, W, 120, 50)[3] === 255);
  ok("🔴 white INSIDE the logo stays (the middle of the ring)", at(px, W, 50, 50)[3] === 255 && at(px, W, 50, 50)[0] > 240);
  ok("the empty margin is trimmed, with a little room", r.box && r.box[0] > 5 && r.box[0] < 20 && r.box[2] <= 166 && r.box[3] < 80, JSON.stringify(r.box));
}
{ const px = canvas(W, H, logo(CREAM)); ok("a cream or off-white background is removed too", L.blCutout(px, W, H).changed && at(px, W, 0, 0)[3] === 0); }
{ const px = canvas(W, H, logo([228, 228, 228, 255])); ok("a light grey background is removed too", L.blCutout(px, W, H).changed); }
{
  const px = canvas(W, H, logo(NAVY)); const before = px.slice(); const r = L.blCutout(px, W, H);
  ok("🔴 a navy panel is part of the design: left exactly as it is", !r.changed && r.why === "designed" && px.every((v, i) => v === before[i]));
}
{ const px = canvas(W, H, logo([200, 30, 40, 255])); ok("🔴 a red panel too", !L.blCutout(px, W, H).changed); }
{ const px = canvas(W, H, (x, y) => (Math.hypot(x - 100, y - 50) < 30 ? GOLD : [0, 0, 0, 0])); ok("an already see-through logo is left alone", L.blCutout(px, W, H).why === "clear"); }
{ const px = canvas(W, H, (x, y) => [(x * 37 + y * 91) % 256, (x * 53) % 256, (y * 29) % 256, 255]); ok("🔴 a photo (busy edges) is left alone", L.blCutout(px, W, H).why === "busy"); }
{ const px = canvas(W, H, () => WHITE); ok("a plain white square is not turned into nothing", !L.blCutout(px, W, H).changed); }
{
  const px = canvas(400, 400, (x, y) => (x >= 190 && x <= 209 && y >= 195 && y <= 204 ? NAVY : WHITE)); const r = L.blCutout(px, 400, 400);
  ok("🔴 a small logo on a big white canvas is still cleaned and trimmed", r.changed && r.box[2] < 30 && r.box[3] < 20, JSON.stringify(r));
}
{
  // An anti-aliased edge: half gold, half white. It becomes half see-through gold, not a pale fringe.
  const px = canvas(W, H, (x, y) => (x >= 60 && x <= 140 && y >= 30 && y <= 70 ? GOLD : x === 59 && y >= 30 && y <= 70 ? [228, 208, 147, 255] : WHITE));
  L.blCutout(px, W, H); const e = at(px, W, 59, 50);
  ok("an anti-aliased rim keeps its colour and becomes partly see-through (no white halo)", e[3] > 20 && e[3] < 255 && Math.abs(e[0] - GOLD[0]) < 30 && Math.abs(e[2] - GOLD[2]) < 40, JSON.stringify(e));
}

// ── 3: what the server records ────────────────────────────────────────────────
const LOGO = "https://store.example/storage/v1/object/public/client-media/r1/logo/1-logo.jpg";
const SITE = "https://their-site.example/logo.png";
const CL = { name: "Springbok", brandLogo: LOGO, brand: { logoUrl: LOGO }, siteBrand: { logo: SITE }, mediaLibrary: [{ path: "r1/logo/1-logo.jpg", url: LOGO, category: "logo" }] };
const urlOf = (p) => `https://store.example/storage/v1/object/public/client-media/${p}`;
ok("every logo the business has is found once each", JSON.stringify(L.logoUrlsOf(CL)) === JSON.stringify([LOGO, SITE]));
{
  const r = L.applyLogoClean(CL, "r1", { from: LOGO, path: "r1/logo-clean/2-logo-clear.png" }, urlOf);
  ok("🔴 the cleaned copy is recorded against the original address", r.next && r.next.logoClean[LOGO].url === urlOf("r1/logo-clean/2-logo-clear.png"));
  ok("🔴 the upload itself is never touched", r.next.brandLogo === LOGO && r.next.mediaLibrary[0].url === LOGO);
  ok("🔴 only this client's own logos", !!L.applyLogoClean(CL, "r1", { from: "https://evil.example/x.png", path: "r1/logo-clean/x.png" }, urlOf).error);
  ok("🔴 only this client's own logo-clean folder", !!L.applyLogoClean(CL, "r1", { from: LOGO, path: "r2/logo-clean/x.png" }, urlOf).error && !!L.applyLogoClean(CL, "r1", { from: LOGO, path: "r1/logo/../x.png" }, urlOf).error && !!L.applyLogoClean(CL, "r1", { from: LOGO, path: "r1/photo/x.png" }, urlOf).error);
  const kept = L.applyLogoClean(r.next, "r1", { from: LOGO, keep: true }, urlOf).next;
  ok("🔴 Keep its background is saved", kept.logoClean[LOGO].keep === true && kept.logoClean[LOGO].url);
  const again = L.applyLogoClean(kept, "r1", { from: LOGO, path: "r1/logo-clean/3-logo-clear.png" }, urlOf);
  ok("🔴 and survives a re-clean; the older copy is cleared away", again.next.logoClean[LOGO].keep === true && again.dropped === "r1/logo-clean/2-logo-clear.png");
  ok("nothing to clean is recorded, so it is not tried again", L.applyLogoClean(CL, "r1", { from: SITE, none: "designed" }, urlOf).next.logoClean[SITE].none === "designed");
  const stale = L.applyLogoClean({ ...CL, logoClean: { "https://old.example/gone.png": { url: urlOf("r1/logo-clean/0.png") } } }, "r1", { from: LOGO, none: "clear" }, urlOf).next;
  ok("an old logo's record is tidied away", !stale.logoClean["https://old.example/gone.png"]);
}

// ── 4: every page shows the cleaned copy ──────────────────────────────────────
const CLEAN = "https://store.example/storage/v1/object/public/client-media/r1/logo-clean/2-logo-clear.png";
const cleaned = (keep) => ({ ...CL, logoClean: { [LOGO]: { url: CLEAN, path: "r1/logo-clean/2-logo-clear.png", ...(keep ? { keep: true } : {}) } } });
ok("cleanLogo gives the cleaned copy, or the original when kept or not cleaned", L.cleanLogo(cleaned(), LOGO) === CLEAN && L.cleanLogo(cleaned(true), LOGO) === LOGO && L.cleanLogo(CL, LOGO) === LOGO);
ok("a record that isn't a safe https address is never used", L.cleanLogo({ logoClean: { [LOGO]: { url: "javascript:alert(1)" } } }, LOGO) === LOGO);
const { renderLandingPage } = await import("../netlify/functions/landing.mjs");
const { renderSite } = await import("../netlify/lib/site-render.mjs");
const { bizBrand } = await import("../netlify/lib/biz-email-shell.mjs");
const { LANDING_DEMOS } = await import("../scripts/site-showcase-demo.mjs");
const hdrLogo = (html) => (html.match(/class="blogo" src="([^"]+)"/) || [])[1] || "";
const base = { id: "r1", niche: "Chiropractor", leadToken: "lt", landingSlug: "sb", landingPage: { headline: "Gentle relief", layout: "split" } };
for (const mix of [false, true]) {
  const lp = (c) => renderLandingPage({ ...c, ...base, landingPage: { ...base.landingPage, ...(mix ? { mix: true, mixSeed: "3" } : {}) } });
  ok(`🔴 landing page (${mix ? "new design" : "classic"}) shows the cleaned logo`, hdrLogo(lp(cleaned())).includes("2-logo-clear") && !hdrLogo(lp(cleaned())).includes("1-logo.jpg"), hdrLogo(lp(cleaned())));
  ok(`landing page (${mix ? "new design" : "classic"}): Keep its background shows the original`, hdrLogo(lp(cleaned(true))).includes("1-logo.jpg"));
}
const d = LANDING_DEMOS.find((x) => x.slug === "car-detailing").demo;
for (const th of ["cinematic", "aurora", "editorial", "showcase"]) {
  const html = renderSite({ ...d, ...cleaned(), website: { ...d.website, theme: th } }, "home", { base: "https://boldlinemedia.netlify.app/site/x", theme: th });
  ok(`🔴 website (${th}) shows the cleaned logo`, html.includes("2-logo-clear") && !/class="brand"[^]*?1-logo\.jpg/.test(html.slice(0, html.indexOf("</header>") + 1 || 4000)));
}
ok("🔴 business emails show the cleaned logo", bizBrand(cleaned()).logo === CLEAN && bizBrand(cleaned(true)).logo === LOGO);
ok("the portal brand kit shows the cleaned logo", src("netlify/lib/portal-brand.mjs").includes("cleanLogo(c, (logoEntryOf(c)"));

// ── 5: who runs it, and who never does ────────────────────────────────────────
const mark = (s) => { const a = s.indexOf("// LOGO-CUTOUT-MIRROR-START"), b = s.indexOf("// LOGO-CUTOUT-MIRROR-END"); return a < 0 || b < 0 ? "" : s.slice(a, b); };
ok("🔴 the OS copy is the server's, character for character", mark(UI).length > 2000 && mark(UI) === mark(src("netlify/lib/logo-cutout.mjs")));
ok("🔴 the OS never writes over the cleaned record (server-owned)", /SERVER_OWNED_KEYS=\[[^\]]*"logoClean"/.test(UI));
ok("🔴 the OS cleans every logo it knows about, once each, one at a time", /blLogoUrls\(c\)\.forEach/.test(UI) && /logoTried\.current\.add\(k\)/.test(UI) && /blLogoFix\(t, u, \(\) => setTimeout\(next/.test(UI));
ok("the OS brand kit has the Keep its background switch", /Keep its background/.test(UI) && /blLogoMark\(client\.portalToken, \{ from: logo, keep: !lc\.keep \}/.test(UI));
const { _internal } = await import("../netlify/functions/portal.mjs");
const portal = _internal.makePortalHTML({ ...CL, id: "r1", portalToken: "tok", package: "g-growth", contractSigned: true }, _internal.findPkg("g-growth"));
const script = (portal.match(/<script>([^]*?)<\/script>/g) || []).map((x) => x.slice(8, -9)).find((x) => x.includes("function blLogoAfter")) || "";
ok("🔴 the portal carries the same cleaner", script.includes("function blCutout(") && script.includes("function blLogoFix("));
let parses = true; try { new Function(script); } catch (e) { parses = String(e.message); }
ok("the portal script still parses", parses === true, parses);
ok("🔴 the portal cleans right after a logo upload, a switch to Logo, and the brand kit upload", /if\(category==='logo'\)blLogoAfter\(entry\.url\)/.test(script) && /blLogoAfter\(d\.brandLogo\)/.test(script) && /blLogoAfter\(u\.url\)/.test(portal));
ok("🔴 never from the portal preview", /function blLogoAfter\(u\)\{if\(!BL_PREVIEW&&u\)/.test(script));
for (const f of ["netlify/functions/landing.mjs", "netlify/lib/site-render.mjs", "netlify/lib/biz-email-shell.mjs"])
  ok(`🔴 ${f.split("/").pop()} only READS the record, it never cleans or writes`, !/blLogoFix|blLogoMark|logoclean/.test(src(f)));
ok("the server step exists and uses the shared rules", /action === "logoclean"/.test(src("netlify/functions/media.mjs")) && /applyLogoClean\(/.test(src("netlify/functions/media.mjs")));

// ── 6: in a real browser ──────────────────────────────────────────────────────
const { chromium } = createRequire(import.meta.url)("playwright");
const b = await chromium.launch();
const pngOf = async (bg) => { const p = await b.newPage(); const url = await p.evaluate((bg) => { const c = document.createElement("canvas"); c.width = 400; c.height = 200; const x = c.getContext("2d");
  x.fillStyle = bg; x.fillRect(0, 0, 400, 200); x.strokeStyle = "#C9A227"; x.lineWidth = 20; x.beginPath(); x.arc(100, 100, 50, 0, 7); x.stroke(); x.fillStyle = "#1E1E1E"; x.fillRect(190, 85, 160, 30); return c.toDataURL("image/png"); }, bg);
  await p.close(); return Buffer.from(url.split(",")[1], "base64"); };
const run = async (png) => {
  const p = await b.newPage(); const seen = { put: null, marks: [] };
  await p.route("https://os.test/", (r) => r.fulfill({ contentType: "text/html", body: `<!doctype html><script>${L.LOGO_CUTOUT_JS}</script>` }));
  await p.route(/img\.test\/logo\.png/, (r) => r.fulfill({ contentType: "image/png", body: png, headers: { "access-control-allow-origin": "*" } }));
  await p.route(/action=sign/, (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: true, signedUrl: "https://store.test/put", path: "r1/logo-clean/9-logo-clear.png" }) }));
  await p.route("https://store.test/put", (r) => { seen.put = r.request().postDataBuffer(); r.fulfill({ status: 200, body: "{}", headers: { "access-control-allow-origin": "*" } }); });
  await p.route(/action=logoclean/, (r) => { seen.marks.push(JSON.parse(r.request().postData())); r.fulfill({ contentType: "application/json", body: '{"ok":true}' }); });
  await p.goto("https://os.test/");
  await p.evaluate(() => new Promise((res) => blLogoFix("tok", "https://img.test/logo.png", res)));
  let px = null;
  if (seen.put) px = await p.evaluate((b64) => new Promise((res) => { const i = new Image(); i.onload = () => { const c = document.createElement("canvas"); c.width = i.width; c.height = i.height; const x = c.getContext("2d"); x.drawImage(i, 0, 0);
    const a = (X, Y) => x.getImageData(X, Y, 1, 1).data[3]; res({ w: i.width, h: i.height, corner: a(0, 0), ring: a(Math.round(100 - 50 - (400 - i.width) / 2 + 2), Math.round(i.height / 2)), mid: a(Math.round(100 - (400 - i.width) / 2 + 0), Math.round(i.height / 2)) }); }; i.src = "data:image/png;base64," + b64; }), seen.put.toString("base64"));
  await p.close(); return { ...seen, px };
};
{
  const r = await run(await pngOf("#FFFFFF"));
  ok("🔴 browser: a white-background logo is uploaded as a see-through PNG and recorded", !!r.put && r.marks.length === 1 && r.marks[0].from === "https://img.test/logo.png" && r.marks[0].path === "r1/logo-clean/9-logo-clear.png", JSON.stringify(r.marks));
  ok("🔴 browser: its corner is see-through and it is trimmed smaller", r.px && r.px.corner === 0 && r.px.w < 400 && r.px.h < 200, JSON.stringify(r.px));
  ok("browser: the inside of the ring is still solid", r.px && r.px.mid === 255, JSON.stringify(r.px));
}
{
  const r = await run(await pngOf("#14213D"));
  ok("🔴 browser: a navy logo panel is left alone, nothing uploaded, recorded as designed", !r.put && r.marks.length === 1 && r.marks[0].none === "designed", JSON.stringify(r.marks));
}
await b.close();

if (fails.length) { console.log(`✕ ${fails.length} failed, ${pass} passed`); fails.forEach((f) => console.log("  ✕ " + f)); process.exit(1); }
console.log(`✓ verify-logo-cutout: ${pass} checks passed`);
