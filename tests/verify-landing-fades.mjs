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
if (fails.length) { console.log(`✕ ${fails.length} failed, ${pass} passed`); fails.forEach((f) => console.log("  ✕ " + f)); process.exit(1); }
console.log(`✓ verify-landing-fades: ${pass} checks passed`);
