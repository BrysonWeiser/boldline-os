// Phone only, form only, or both, on landing pages AND websites; and landing pages in the client's own published colours
// (Bryson, 2026-11-30: "for landing pages we have the option (same for websites) to only have a phone number to call and
// not just a phone number and a form there needs to be the option to have both or just one or the other. The landing
// pages also need to take the colors from any existing websites or branding they have published"). Run:
// node tests/verify-contact-ways.mjs
import { readFileSync } from "node:fs";
let pass = 0; const fails = [];
const ok = (what, cond, detail = "") => { if (cond) pass++; else fails.push(`${what}${detail ? " — " + detail : ""}`); };
const B = await import("../netlify/lib/booking.mjs");
const { renderLandingPage, landingTheme } = await import("../netlify/functions/landing.mjs");
const { renderSite } = await import("../netlify/lib/site-render.mjs");
const W = await import("../netlify/functions/site-brand-watch.mjs");
const S = readFileSync(new URL("../index.html", import.meta.url), "utf8");

// 1. The setting.
const biz = { businessPhone: "(480) 555-0100" };
ok("both is the default, and what every page did before", B.contactWaysOf({}).mode === "both" && B.contactWaysOf({ contactWays: "nonsense" }).mode === "both");
ok("phone only and form only", B.contactWaysOf({ ...biz, contactWays: "phone" }).form === false && B.contactWaysOf({ ...biz, contactWays: "form" }).phone === false);
ok("🔴 phone only with no number on record falls back to both, so a page is never left with no way in", B.contactWaysOf({ contactWays: "phone" }).mode === "both");
ok("phone only makes every main button call; form only never calls", B.intakeOf({ ...biz, contactWays: "phone", intake: { how: "quote" } }).how === "call"
  && B.intakeOf({ ...biz, contactWays: "form", intake: { how: "call" } }).how === "quote" && B.intakeOf({ ...biz, contactWays: "form" }).phone === "");
const osW = new Function(S.slice(S.indexOf("const osContactWays = (cl) => {"), S.indexOf("function ContactWaysRow(")) + "; return osContactWays;")();
ok("🔴 the OS reads the setting the same way the pages do", ["both", "phone", "form", "x", undefined].every((m) => [biz, {}].every((p) => JSON.stringify(osW({ ...p, contactWays: m })) === JSON.stringify(B.contactWaysOf({ ...p, contactWays: m })))));

// 2. Landing pages, every layout.
const base = { id: "x1", name: "Desert Gloss", niche: "Auto Detailing", leadToken: "lt", landingSlug: "desert-gloss", callTrackingNumber: "(480) 555-0199", businessPhone: "(480) 555-0100",
  landingPage: { headline: "Showroom shine", sub: "Mobile detailing", ctaText: "Get My Free Quote" }, mediaLibrary: [] };
for (const layout of ["split", "centered", "overlay", "capture"]) {
  const page = (mode, extra = {}) => renderLandingPage({ ...base, ...extra, contactWays: mode, landingPage: { ...base.landingPage, layout } });
  const both = page("both"), phone = page("phone"), form = page("form");
  ok(`${layout}: both keeps the form and the number`, /<form id="lf"/.test(both) && /href="tel:4805550199"/.test(both));
  ok(`🔴 ${layout}: phone only has no form, and no button leads to one`, !/<form id="lf"/.test(phone) && !/href="#lead-form"/.test(phone) && /href="tel:4805550199"/.test(phone));
  ok(`${layout}: phone only shows one call button, not two side by side`, (phone.match(/>Call \(480\) 555-0199</g) || []).length === 1);
  ok(`🔴 ${layout}: phone only rings the TRACKING number, so the call is counted`, !/4805550100/.test(phone));
  ok(`🔴 ${layout}: form only never shows or dials a number`, !/href="tel:/.test(form) && !/555-0199|555-0100/.test(form.replace(/<script[\s\S]*?<\/script>/g, "")) && /<form id="lf"/.test(form));
  const noTrack = page("phone", { callTrackingNumber: "" });
  ok(`${layout}: phone only with no tracking number calls their own number`, /href="tel:4805550100"/.test(noTrack) && !/<form id="lf"/.test(noTrack));
}
const shop = renderLandingPage({ ...base, contactWays: "phone", storeUrl: "https://shop.example" });
ok("a shop's page is left alone", /data-store="1"/.test(shop));

// 3. Websites, every design.
const T = readFileSync(new URL("./verify-site-builder.mjs", import.meta.url), "utf8");
const FULL = eval("(" + T.match(/const FULL = (\{[\s\S]*?\n\});/)[1] + ")");
for (const th of ["cinematic", "aurora", "editorial"]) {
  const site = (mode) => ["home", "contact", "services"].map((p) => renderSite({ ...FULL, businessPhone: "(480) 555-0100", contactWays: mode, website: { ...(FULL.website || {}), theme: th } }, p, { base: "https://boldlinemedia.netlify.app/site/x", theme: th })).join("\n");
  const both = site("both"), phone = site("phone"), form = site("form");
  ok(`${th}: both keeps the contact form and the number`, /<form id="sf"/.test(both) && /href="tel:/.test(both));
  ok(`🔴 ${th}: phone only has no contact form and its buttons call`, !/<form id="sf"/.test(phone) && /href="tel:/.test(phone));
  ok(`🔴 ${th}: form only never shows a number`, !/href="tel:/.test(form) && /<form id="sf"/.test(form) && !/"telephone"/.test(form));
}

// 4. Landing page colours: their own published branding, after anything set by hand.
const col = (o) => landingTheme({ name: "x", landingPage: { brandColor: "#111111" }, ...o }).brand;
ok("🔴 the colour read off their own website beats the generator's guess", col({ siteBrand: { primary: "#0F766E" } }) === "#0f766e");
ok("the colour saved in their brand kit or portal beats their website's", col({ siteBrand: { primary: "#0F766E" }, brand: { color: "#F59E0B" } }) === "#f59e0b"
  && col({ siteBrand: { primary: "#0F766E" }, brandKit: { primary: "#2563EB" } }) === "#2563eb" && col({ siteBrand: { primary: "#0F766E" }, brandColor: "#DC2626" }) === "#dc2626");
ok("nothing of theirs: the page's own colour", col({}) === "#111111");
const withLogo = renderLandingPage({ ...base, siteBrand: { primary: "#0F766E", logo: "https://theirsite.example/logo.png" } });
ok("their website's logo is used when nothing else is set", /https:\/\/theirsite\.example\/logo\.png/.test(withLogo));

// 5. The daily read.
const now = Date.parse("2026-12-01T13:17:00Z");
const rows = [
  { id: "a", data: { name: "A", websiteUrl: "https://a-site.example" } },
  { id: "b", data: { name: "B", websiteUrl: "https://b-site.example", siteBrand: { at: "2026-11-20T00:00:00Z" } } },
  { id: "c", data: { name: "C", websiteUrl: "https://facebook.com/c" } },
  { id: "d", data: { name: "D", websiteUrl: "https://d-site.example", siteBrandTried: "2026-11-25T00:00:00Z" } },
  { id: "e", data: { name: "E", brand: { website: "https://e-site.example" }, siteBrand: { at: "2026-09-01T00:00:00Z" } } },
];
const due = W.dueForRead(rows, now).map((r) => r.id);
ok("🔴 reads clients with their own site, once, then every 30 days (never a social page)", due.includes("a") && due.includes("e") && !due.includes("b") && !due.includes("c") && !due.includes("d"), due.join(","));
const saved = [], writes = [];
const db = { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { data: { name: "A" } } }) }) }), update: (v) => ({ eq: async () => { writes.push(v.data); return {}; } }) }) };
const res = await W.runSiteBrandWatch(db, rows, { now: new Date(now), read: async (u) => (/a-site/.test(u) ? { primary: "#0F766E", at: "x" } : null), save: async (_d, id, b) => { saved.push([id, b.primary]); return true; } });
ok("saves what it finds; remembers an empty read so it isn't refetched daily", res.saved === 1 && saved[0][0] === "a" && writes.some((w) => w.siteBrandTried));
ok("it runs every morning, wired so a failure alerts", /\[functions\."site-brand-watch"\]\n  schedule = "17 13 \* \* \*"/.test(readFileSync(new URL("../netlify.toml", import.meta.url), "utf8")));
ok("the OS can never save over what the server read", /const SERVER_OWNED_KEYS=\[[^\]]*"siteBrand"[^\]]*"siteBrandTried"/.test(S));

// 6. The switch in the OS.
ok("the switch is on the landing page card and the website's booking card", (S.match(/<ContactWaysRow client=\{client\} onUpdate=\{onUpdate\}\/>/g) || []).length === 2);

if (fails.length) { console.log(`✕ ${fails.length} failed, ${pass} passed`); fails.forEach((f) => console.log("  ✕ " + f)); process.exit(1); }
console.log(`✓ verify-contact-ways: ${pass} checks passed`);
