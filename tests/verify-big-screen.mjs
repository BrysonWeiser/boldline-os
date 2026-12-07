// Big enough on a computer (Bryson, 2026-12-07, a client's landing page full screen on a wide monitor: "make sure for
// computer for landing pages and websites that the number and the logo and other details are big enough").
// Driven in a browser: the logo, the phone number and the small labels grow on a laptop and a big monitor, the top bar
// still fits on one line with nothing spilling, and a phone looks exactly as before. Run: node tests/verify-big-screen.mjs
import { createRequire } from "node:module";
let pass = 0; const fails = [];
const ok = (what, cond, detail = "") => { if (cond) pass++; else fails.push(`${what}${detail ? " — " + detail : ""}`); };
const { chromium } = createRequire(import.meta.url)("playwright");
const { renderLandingPage } = await import("../netlify/functions/landing.mjs");
const { renderSite } = await import("../netlify/lib/site-render.mjs");
const { LANDING_DEMOS } = await import("../scripts/site-showcase-demo.mjs");
const LOGO = "https://x.example/logo.png";
const SVG = (w, h) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="#c9a227"/></svg>`;
const b = await chromium.launch();
const open = async (html, w) => { const p = await b.newPage({ viewport: { width: w, height: 900 }, reducedMotion: "reduce" });
  await p.route(/logo\.png/, (r) => r.fulfill({ contentType: "image/svg+xml", body: SVG(600, 120) }));
  await p.route(/\.(jpe?g|webp)(\?|$)|x\.example/, (r) => r.fulfill({ contentType: "image/svg+xml", body: SVG(1600, 1000) }));
  await p.setContent(html, { waitUntil: "load" }); return p; };
const px = (p, sel, prop) => p.evaluate(([s, k]) => { const e = document.querySelector(s); return e ? parseFloat(getComputedStyle(e)[k]) : null; }, [sel, prop]);
const oneLine = (p, sel) => p.evaluate((s) => { const h = document.querySelector(s); if (!h) return "no header";
  const r = h.getBoundingClientRect(); const bad = [...h.querySelectorAll("a,img,button,span")].filter((e) => { const x = e.getBoundingClientRect();
    return x.width && getComputedStyle(e).display !== "none" && (x.right > innerWidth + 1 || x.bottom > r.bottom + 1 || x.top < r.top - 1); });
  return bad.length ? bad.map((e) => e.className || e.tagName).join(",") : "" ; }, sel);
const sideways = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);

// 1. Landing page (classic and the new design), a wide logo and a phone number.
const lp = (mix) => renderLandingPage({ id: "c1", name: "Springbok Chiropractic, LLC", niche: "Chiropractor", leadToken: "lt", landingSlug: "sb", callTrackingNumber: "(480) 558-0474", brandLogo: LOGO,
  landingPage: { headline: "Gentle relief for pain that slows you down", subheadline: "Friendly care for back, neck and hips.", layout: "split", ...(mix ? { mix: true, mixSeed: "2" } : {}) } });
for (const mix of [false, true]) {
  const tag = mix ? "new design" : "classic";
  let p = await open(lp(mix), 390);
  ok(`landing (${tag}): a phone is unchanged (30px logo)`, (await px(p, ".blogo", "height")) === 30); await p.close();
  p = await open(lp(mix), 1280);
  ok(`🔴 landing (${tag}) on a laptop: logo 46px tall, phone number 16.5px, label 13.5px`, (await px(p, ".blogo", "height")) === 46 && (await px(p, ".hdr-cta", "fontSize")) === 16.5 && (await px(p, ".eyebrow", "fontSize")) >= 13.5,
    `${await px(p, ".blogo", "height")} / ${await px(p, ".hdr-cta", "fontSize")} / ${await px(p, ".eyebrow", "fontSize")}`);
  ok(`landing (${tag}) on a laptop: the top bar fits on one line`, (await oneLine(p, ".hdr")) === "", await oneLine(p, ".hdr")); await p.close();
  p = await open(lp(mix), 1920);
  ok(`🔴 landing (${tag}) on a big monitor: logo 54px, phone number 18px`, (await px(p, ".blogo", "height")) === 54 && (await px(p, ".hdr-cta", "fontSize")) === 18);
  ok(`landing (${tag}) on a big monitor: no sideways scroll, top bar on one line`, (await sideways(p)) <= 0 && (await oneLine(p, ".hdr")) === ""); await p.close();
}

// 2. Websites, all four designs, five links plus phone plus button: the busiest top bar there is.
const d = LANDING_DEMOS.find((x) => x.slug === "car-detailing").demo;
const site = (th) => renderSite({ ...d, mediaLibrary: [...(d.mediaLibrary || []), { path: "c1/logo/l", url: LOGO, category: "logo", label: "logo" }], businessPhone: "(480) 558-0474", website: { ...d.website, theme: th } }, "home", { base: "https://boldlinemedia.netlify.app/site/x", theme: th });
for (const th of ["cinematic", "aurora", "editorial", "showcase"]) {
  let p = await open(site(th), 390);
  ok(`website ${th}: a phone is unchanged (34px logo)`, (await px(p, ".brand img", "height")) === 34); await p.close();
  for (const w of [1024, 1180, 1280, 1600, 1920]) {
    p = await open(site(th), w);
    const bad = await oneLine(p, ".hd");
    ok(`website ${th} @${w}: the top bar fits on one line, nothing spills`, bad === "" && (await sideways(p)) <= 0, bad);
    if (w === 1280) ok(`🔴 website ${th} on a laptop: logo 44px, phone 16.5px`, (await px(p, ".brand img", "height")) === 44 && [null, 16.5].includes(await px(p, ".hd .hph", "fontSize")), `${await px(p, ".brand img", "height")} / ${await px(p, ".hd .hph", "fontSize")}`);
    if (w === 1920) ok(`website ${th} on a big monitor: logo 52px`, (await px(p, ".brand img", "height")) === 52);
    await p.close();
  }
}
await b.close();
if (fails.length) { console.log(`✕ ${fails.length} failed, ${pass} passed`); fails.forEach((f) => console.log("  ✕ " + f)); process.exit(1); }
console.log(`✓ verify-big-screen: ${pass} checks passed`);
