// EVERY LIST FITS ITS COUNT (Bryson, 2026-12-04: "always make sure with anything for the landing pages and websites that
// they are always formatted no matter how many there are or how big they are. like for this there is only two reviews
// ... they are not formatted properly even if there were only two"). Two reviews in a three-column grid left an empty
// column; one step sat in a third of the page; six gallery photos lost one on a phone. Driven in a real browser: every
// list on a landing page (classic and the new design) and on all four website designs, with 1 to 6 items, at phone,
// tablet and laptop width. A row that hugs one side and leaves a big gap on the other FAILS. KB landing-any-count.
// The mosaic gallery and the Showcase tile wall are left out of the row check on purpose: their uneven rows are the design.
// And nothing anywhere may scroll sideways (the swipeable photo strip was removed for that, 2026-12-07).
// Run: node tests/verify-any-count.mjs
import { createRequire } from "node:module";
let pass = 0; const fails = [];
const ok = (what, cond, detail = "") => { if (cond) pass++; else fails.push(`${what}${detail ? " — " + detail : ""}`); };
const { chromium } = createRequire(import.meta.url)("playwright");
const { renderLandingPage } = await import("../netlify/functions/landing.mjs");
const { renderSite } = await import("../netlify/lib/site-render.mjs");
const { LANDING_DEMOS } = await import("../scripts/site-showcase-demo.mjs");
const WIDTHS = [390, 768, 1280];
const SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1200"/>';

// Same measure everywhere: each row of a grid should sit centred, or fill the width.
const lopsided = ([sel, skip]) => {
  const out = [];
  for (const c of document.querySelectorAll(sel)) {
    const cs = getComputedStyle(c); if (cs.display !== "grid" || (skip && c.matches(skip)) || c.closest(".mnav,.ft,header,.hd,nav")) continue;
    const kids = [...c.children].filter((k) => getComputedStyle(k).display !== "none" && k.getBoundingClientRect().width > 0);
    if (!kids.length || new Set(kids.map((k) => k.tagName + "." + String(k.className).split(" ")[0])).size > 1) continue;
    const cr = c.getBoundingClientRect(); if (cr.width < innerWidth * 0.5) continue;
    const L = cr.left + parseFloat(cs.paddingLeft), R = cr.right - parseFloat(cs.paddingRight);
    const rows = {}; for (const k of kids) { const kr = k.getBoundingClientRect(); const t = Math.round(kr.top / 6); (rows[t] = rows[t] || []).push(kr); }
    for (const row of Object.values(rows)) { const gL = Math.min(...row.map((x) => x.left)) - L, gR = R - Math.max(...row.map((x) => x.right));
      if (Math.abs(gL - gR) > 4 && Math.max(gL, gR) > 24) out.push(`${String(c.className).split(" ").slice(0, 2).join(".")} (${kids.length} items) row of ${row.length}: gaps ${Math.round(gL)}/${Math.round(gR)}`); }
    if (cr.right > innerWidth + 1) out.push(`${String(c.className).split(" ")[0]} runs off the side`);
  }
  return out;
};

const b = await chromium.launch();
const page = await b.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
await page.route(/\.(jpe?g|png|webp)(\?|$)|x\.example/, (r) => r.fulfill({ contentType: "image/svg+xml", body: SVG }));
// 🔴 NOTHING SCROLLS SIDEWAYS (Bryson, 2026-12-07, a swipeable photo strip: "with the pictures i also never want to have
// to scroll like this for anything on websites or landing pages"). Any box that can be dragged or swiped sideways fails.
const sideways = () => [...document.querySelectorAll("body *")].filter((e) => { const cs = getComputedStyle(e);
  return /auto|scroll/.test(cs.overflowX) && e.scrollWidth > e.clientWidth + 1 && cs.display !== "none"; }).map((e) => `${String(e.className).split(" ").slice(0, 2).join(".") || e.tagName} scrolls sideways`);
const check = async (html, sel, skip) => { await page.setContent(html, { waitUntil: "load" }); const bad = [];
  for (const w of WIDTHS) { await page.setViewportSize({ width: w, height: 900 }); bad.push(...(await page.evaluate(lopsided, [sel, skip])).map((x) => `@${w}: ${x}`), ...(await page.evaluate(sideways)).map((x) => `@${w}: ${x}`)); }
  return bad; };

// 1. Landing pages.
const U = "https://x.example/";
const landing = (n, mix, seed) => {
  const ml = Array.from({ length: 6 }, (_, i) => ({ path: "c1/p" + i, url: U + "p" + i + ".jpg", category: "photo", label: "p" + i, w: 1600, h: 1200 }));
  return renderLandingPage({ id: "c1", name: "Desert Gloss", niche: "Auto Detailing", leadToken: "lt", landingSlug: "dg" + seed, mediaLibrary: ml.slice(0, Math.max(2, n)),
    reviews: Array.from({ length: n }, (_, i) => `Review number ${i + 1} is great work. - Name ${i + 1}`).join("\n"),
    landingPage: { headline: "x", bullets: Array.from({ length: n }, (_, i) => `Benefit ${i + 1}: detail`), steps: Array.from({ length: Math.min(3, n) }, (_, i) => "Step " + (i + 1)), faqs: [{ q: "Q?", a: "A." }],
      people: Array.from({ length: n }, (_, i) => ({ photoPath: "c1/p" + i, name: "Person " + (i + 1), role: "Role", bio: "Short bio here." })), galleryPaths: ml.slice(0, n).map((m) => m.path),
      ...(mix ? { mix: true, mixSeed: String(seed) } : {}) } });
};
const LSEL = ".revs,.bene,.benum,.ppl-grid,.gal,.steps,.mx-bento,.mx-bn,.mx-tl,.mx-bandg,.mx-rows";
const lbad = [];
for (const mix of [false, true]) for (let n = 1; n <= 6; n++) for (const seed of mix ? [1, 2, 3, 4, 5, 6] : [1])
  for (const x of await check(landing(n, mix, seed), LSEL, ".gal.mos,.mx-bento:not(:has(>:only-child))")) lbad.push(`${mix ? "new design " + seed : "classic"}, ${n} of each ${x}`);
ok("🔴 landing pages: reviews, benefits, steps, people and photos sit right with 1 to 6 of each, at every width", !lbad.length, lbad.slice(0, 6).join(" | "));

// 2. Websites, all four designs.
const d = LANDING_DEMOS.find((x) => x.slug === "car-detailing").demo;
const rep = (arr, n, f) => Array.from({ length: n }, (_, i) => f(arr[i % arr.length], i));
const sbad = [];
for (const th of ["cinematic", "aurora", "editorial", "showcase"]) for (let n = 1; n <= 6; n++) {
  const c = d.website.content;
  const cl = { ...d, website: { ...d.website, theme: th, reviews: rep(d.website.reviews, n, (r, i) => ({ ...r, name: r.name + " " + i })),
    content: { ...c, services: rep(c.services, n, (x, i) => ({ ...x, name: x.name + " " + (i + 1) })), why: rep(c.why, n, (x, i) => ({ ...x, title: x.title + " " + (i + 1) })),
      process: rep(c.process, n, (x, i) => ({ ...x, title: (x.title || x.name || "Step") + " " + (i + 1) })) } } };
  for (const pg of ["home", "services", "reviews"]) for (const x of await check(renderSite(cl, pg, { base: "https://boldlinemedia.netlify.app/site/x", theme: th }), "body *", ".bento")) sbad.push(`${th} ${pg}, ${n} of each ${x}`);
}
ok("🔴 websites: every grid on every design sits right with 1 to 6 items, at every width", !sbad.length, sbad.slice(0, 6).join(" | "));
ok("🔴 the booking day picker wraps onto rows, never a sideways strip", !/overflow-x:\s*(auto|scroll)/.test((await import("node:fs")).readFileSync(new URL("../netlify/lib/booking-widget.mjs", import.meta.url), "utf8")));
ok("🔴 the swipeable photo strip can never be picked again", !/"strip"/.test((await import("node:fs")).readFileSync(new URL("../netlify/lib/landing-mix.mjs", import.meta.url), "utf8")));
await b.close();

if (fails.length) { console.log(`✕ ${fails.length} failed, ${pass} passed`); fails.forEach((f) => console.log("  ✕ " + f)); process.exit(1); }
console.log(`✓ verify-any-count: ${pass} checks passed`);
