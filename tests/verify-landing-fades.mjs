// No hard edges between sections: every full-width change of colour fades (Bryson, 2026-12-02: "I never want it to be
// one color then another with a distinct line I want it to be a clean fade/transition"). Run: node tests/verify-landing-fades.mjs
let pass = 0; const fails = [];
const ok = (what, cond, detail = "") => { if (cond) pass++; else fails.push(`${what}${detail ? " — " + detail : ""}`); };
const { renderLandingPage } = await import("../netlify/functions/landing.mjs");
const { mixCss } = await import("../netlify/lib/landing-mix.mjs");
const U = "https://x.supabase.co/storage/v1/object/public/client-media/c1/";
const base = (lp = {}, extra = {}) => ({ id: "c1", name: "Desert Gloss", niche: "Auto Detailing", leadToken: "lt", landingSlug: "dg", reviews: "Great - Sam T.",
  mediaLibrary: ["a", "b", "c", "d"].map((n) => ({ path: "c1/" + n, url: U + n + ".jpg", category: "photo", label: n })), landingPage: { headline: "x", bullets: ["A: a", "B: b"], ...lp }, ...extra });
const styleOf = (h) => (h.match(/<style>([\s\S]*?)<\/style>/g) || []).join("\n");
for (const [label, lp, extra] of [["classic light", {}, {}], ["classic dark", { mode: "dark" }, {}], ["new design", { mix: true }, {}], ["new design light", { mix: true, mode: "light" }, {}]]) {
  const h = renderLandingPage(base(lp, extra)), css = styleOf(h);
  ok(`🔴 ${label}: shaded sections fade in and out, never start on a line`, /\.sec\.alt\{background:linear-gradient\(180deg,[^)]*\) 0,[^,]+ 110px/.test(css) && /\.formsec\{background:linear-gradient\(180deg/.test(css));
  ok(`${label}: no line under the header or above the footer`, /\.foot\{border-top:0\}/.test(css) && /\.hdr\{border-bottom:0;/.test(css));
}
const ov = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => renderLandingPage(base({ design: { layout: "overlay" } }, { landingSlug: "dg" + i, mediaLibrary: ["a", "b", "c", "d", "e"].map((n) => ({ path: "c1/" + n, url: U + n + ".jpg", category: "photo", label: n })) }))).find((h) => /class="hero hero-ov/.test(h));
ok("🔴 a photo at the top melts into the page", !!ov && /<div class="hero-ov-fade" aria-hidden="true"><\/div>/.test(ov) && /\.hero-ov-fade\{[^}]*linear-gradient\(180deg,/.test(ov));
const M = mixCss({ brand: "#c7362f", tint: "rgba(1,1,1,.1)", bandGrad: "x", band: "#000", bg: "#fff", line: "#eee", mode: "light" });
ok("the new design's services strip has no lines across the page", !/\.mx-marq\{[^}]*border-(top|bottom)/.test(M));
ok("the bold look's shaded sections fade too", /body\.look-bold \.sec\.alt\{background:linear-gradient\(180deg,transparent 0,/.test(M));
// Websites too (Bryson, 2026-12-02: "make sure that fix is applied to the websites as well that way we don't have to go
// back and fix them later"). Driven in a browser: no line across the page above the footer or around the strip, divider
// lines fade at their ends, full-width photos and shaded bands melt in, rounded cards untouched.
const { renderSite } = await import("../netlify/lib/site-render.mjs");
const { createRequire } = await import("node:module");
const { chromium } = createRequire(import.meta.url)("playwright");
const { LANDING_DEMOS } = await import("../scripts/site-showcase-demo.mjs");
const demo = LANDING_DEMOS.find((x) => x.slug === "car-detailing").demo;
const br = await chromium.launch();
for (const th of ["cinematic", "aurora", "editorial", "showcase"]) for (const mode of ["dark", "light"]) {
  const h = renderSite({ ...demo, website: { ...demo.website, theme: th, mode } }, "home", { base: "https://boldlinemedia.netlify.app/site/x", theme: th });
  const p = await br.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" }); await p.setContent(h);
  const r = await p.evaluate(() => {
    const W = innerWidth, bad = [], cs = (s) => { const e = document.querySelector(s); return e ? getComputedStyle(e) : null; };
    for (const el of document.querySelectorAll("body *")) {
      if (el.closest(".mnav")) continue;
      const b = el.getBoundingClientRect(); if (b.width < W * 0.9 || b.height < 2) continue;
      const c = getComputedStyle(el);
      for (const side of ["Top", "Bottom"]) if (parseFloat(c["border" + side + "Width"]) > 0 && c["border" + side + "Style"] !== "none" && c.borderImageSource === "none" && !/rgba\([^)]*, 0\)/.test(c["border" + side + "Color"])) bad.push(side + " line: " + el.tagName.toLowerCase() + "." + String(el.className).split(" ")[0]);
    }
    const masked = (s) => { const c = cs(s); return !c || /gradient/.test(c.maskImage || c.webkitMaskImage || ""); };
    const card = cs(".card");
    return { bad: [...new Set(bad)], photos: [".scbg", ".cnh-m", ".pframe", ".cn-end-bg", ".fx"].every(masked), roundedKept: !card || parseFloat(card.borderTopLeftRadius) === 0 || card.borderImageSource === "none" };
  });
  ok(`🔴 website ${th} ${mode}: no hard line across the page`, r.bad.length === 0, r.bad.join(", "));
  ok(`website ${th} ${mode}: full-width photos and bands melt into the page`, r.photos);
  ok(`website ${th} ${mode}: rounded cards keep their corners`, r.roundedKept);
  await p.close();
}
await br.close();

if (fails.length) { console.log(`✕ ${fails.length} failed, ${pass} passed`); fails.forEach((f) => console.log("  ✕ " + f)); process.exit(1); }
console.log(`✓ verify-landing-fades: ${pass} checks passed`);
