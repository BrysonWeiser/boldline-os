// The landing page style library, mixed per business (Bryson, 2026-12-01: "what if we have a collection of a bunch of
// different landing page styles that are automatically mixed and matched that way no landing is ever really the same and
// is high quality"). Run: node tests/verify-landing-mix.mjs
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
let pass = 0; const fails = [];
const ok = (what, cond, detail = "") => { if (cond) pass++; else fails.push(`${what}${detail ? " — " + detail : ""}`); };
const X = await import("../netlify/lib/landing-mix.mjs");
const { renderLandingPage } = await import("../netlify/functions/landing.mjs");
const src = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const U = "https://x.supabase.co/storage/v1/object/public/client-media/c1/";
const ph = (n, extra = {}) => ({ path: `c1/photo/${n}`, url: `${U}${n}.jpg`, category: "photo", label: n, w: 1600, h: 1200, ...extra });
const REVIEWS = "They came out the same day and the car looks new. - Maria B.\nBest detail I have had in years. - Sam T.\nOn time, careful, fair price. - Jo K.";
const base = (o = {}) => ({ id: "c1", name: "Desert Gloss", niche: "Auto Detailing", leadToken: "lt", landingSlug: "desert-gloss", callTrackingNumber: "(480) 555-0199",
  mediaLibrary: [ph("a"), ph("b"), ph("c"), ph("d"), ph("e")], reviews: REVIEWS, googleRating: undefined,
  landingPage: { headline: "Showroom shine at your door", subheadline: "Mobile detailing", ctaText: "Get My Free Quote", bullets: ["We come to you: water and power on board", "Gentle on paint: clean towels for every car", "Coatings that last: years of shine"], mix: true, ...(o.landingPage || {}) }, ...o, ...(o.landingPage ? { landingPage: { headline: "Showroom shine at your door", subheadline: "Mobile detailing", ctaText: "Get My Free Quote", bullets: ["We come to you: water and power on board", "Gentle on paint: clean towels for every car", "Coatings that last: years of shine"], mix: true, ...o.landingPage } } : {}) });
const words = (h) => h.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<style[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, " ");

// 1. Off unless switched on, and the classic page is untouched.
const classic = renderLandingPage(base({ landingPage: { mix: false } }));
ok("🔴 without the switch the page is exactly the classic one", !/\bmix look-/.test(classic) && !/class="mx-/.test(classic) && !/\.mx-proof\{/.test(classic));
ok("with the switch it is the new design", /class="[^"]*\bmix look-(crisp|soft|bold)\b/.test(renderLandingPage(base())));

// 2. Every version of every slot is reachable, and only when it suits.
const seen = {}; const seeds = Array.from({ length: 160 }, (_, i) => String(i));
for (const sd of seeds) { const m = X.pickMix(base({ landingPage: { mixSeed: sd } }), { photos: 5, heroPhoto: true, overlaySuits: true, galleryCount: 5, reviews: 4, rating: true, form: true });
  for (const [k, v] of Object.entries(m)) (seen[k] = seen[k] || new Set()).add(v); }
ok("🔴 every hero, proof, benefits, gallery, steps and look version comes up", ["overlay", "split", "capture"].every((v) => seen.hero.has(v)) && ["quote", "band"].every((v) => seen.proof.has(v))
  && ["photorows", "bento", "statement"].every((v) => seen.benefits.has(v)) && ["grid", "mosaic"].every((v) => seen.gallery.has(v)) && !seen.gallery.has("strip")
  && ["timeline", "bignum", "cards"].every((v) => seen.steps.has(v)) && ["crisp", "soft", "bold"].every((v) => seen.look.has(v)), JSON.stringify(Object.fromEntries(Object.entries(seen).map(([k, v]) => [k, [...v]]))));
const bare = seeds.map((sd) => X.pickMix(base({ landingPage: { mixSeed: sd } }), { photos: 0, heroPhoto: false, galleryCount: 0, reviews: 0, rating: false, form: true, phoneOnly: true }));
ok("🔴 no photos: never a photo design; no reviews: no quote; phone only: never the form up top", bare.every((m) => !["photorows", "bento"].includes(m.benefits) && m.gallery === "grid" && m.proof === "none" && m.hero !== "capture" && m.hero !== "overlay"));
const distinct = new Set(seeds.map((sd) => JSON.stringify(X.pickMix(base({ landingSlug: "biz-" + sd }), { photos: 5, heroPhoto: true, overlaySuits: true, galleryCount: 5, reviews: 3, rating: true, form: true })))).size;
ok("different businesses get different mixes", distinct >= 60, `${distinct} distinct of ${seeds.length}`);
ok("a page keeps its mix between visits, and Shuffle changes it", JSON.stringify(X.pickMix(base(), { photos: 5 })) === JSON.stringify(X.pickMix(base(), { photos: 5 }))
  && seeds.some((sd) => JSON.stringify(X.pickMix(base({ landingPage: { mixSeed: sd } }), { photos: 5, galleryCount: 5, reviews: 3 })) !== JSON.stringify(X.pickMix(base(), { photos: 5, galleryCount: 5, reviews: 3 }))));

// 3. Every combination renders and keeps every standing rule.
let checked = 0;
for (const sd of seeds.slice(0, 60)) for (const ways of ["both", "phone"]) {
  const cl = base({ contactWays: ways, landingPage: { mixSeed: sd } });
  const h = renderLandingPage(cl); const w = words(h); checked++;
  if (/[—–]/.test(w)) { ok(`no long dashes (seed ${sd})`, false, (w.match(/.{30}[—–].{30}/) || [""])[0]); break; }
  if (/[\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}]/u.test(w.replace(/★|&#9733;/g, ""))) { ok(`no emojis (seed ${sd})`, false); break; }
  if (/href="(?!https?:|tel:|mailto:|#)/.test(h) || /boldline/i.test((h.match(/href="[^"]*"/g) || []).join(" "))) { ok(`no relative or BoldLine links (seed ${sd})`, false); break; }
  if (ways === "phone" && /<form id="lf"/.test(h)) { ok(`phone only never has a form (seed ${sd})`, false); break; }
  if (ways === "both" && !/<form id="lf"/.test(h)) { ok(`the form is always there when wanted (seed ${sd})`, false); break; }
  const q = "They came out the same day and the car looks new.";
  if ((w.split(q).length - 1) > 1) { ok(`🔴 a review is never shown twice (seed ${sd})`, false); break; }
}
ok("120 combinations render with no dashes, emojis, stray links, and the right form", checked === 120 && !fails.some((f) => /seed/.test(f)));
const band = seeds.map((sd) => base({ gbpStats: { average: 4.9, total: 87 }, landingPage: { mixSeed: sd } })).map((c) => renderLandingPage(c)).find((h) => /class="mx-band"/.test(h));
ok("🔴 with a real Google rating the band comes up, and the rating is shown once, never in the hero AND the band", !!band && (band.match(/from 87 /g) || []).length === 1);

// 🔴 A page with no benefit lines never crashes, on any mix (the bento version did, 2026-12-07), and has no empty "Why choose".
{ let crashed = ""; for (const sd of seeds.slice(0, 80)) { try { const h = renderLandingPage(base({ landingPage: { mixSeed: sd, bullets: [] } })); if (/Why choose/.test(h)) { crashed = `empty Why choose (seed ${sd})`; break; } } catch (e) { crashed = `seed ${sd}: ${e.message}`; break; } }
  ok("🔴 no benefit lines: every mix renders, with no empty Why choose section", !crashed, crashed); }

// 4. The live page only changes when he puts the design live.
const lp = { headline: "x", mix: true, mixSeed: "abc" };
ok("🔴 trying or shuffling never changes the live page", X.liveLanding({ landingPage: lp }).landingPage.mix === false
  && X.liveLanding({ landingPage: { ...lp, mixLive: true, liveMixSeed: "old" } }).landingPage.mixSeed === "old");
const L = src("netlify/functions/landing.mjs");
ok("the public page renders the live design; the approval link and OS preview render the one being tried", /return html\(renderLandingPage\(previewing \? cl : liveLanding\(cl\)\)\);/.test(L));
ok("a saved copy is of what is live", /renderLandingPage\(liveLanding\(client\)\)/.test(src("netlify/functions/page-archive.mjs")));
const S = src("index.html");
ok("🔴 the OS has Try, Shuffle, Put live (with a confirm) and Back", /Try the new design/.test(S) && /Shuffle the look/.test(S) && /Put this design live/.test(S) && /window\.confirm\(`Put this design live on/.test(S) && /Back to the old design/.test(S)
  && /<LandingMixRow client=\{client\} onUpdate=\{onUpdate\}\/>/.test(S));
ok("no comments with names or dates in the shipped styles", !/\/\*/.test(X.mixCss({ brand: "#000", tint: "#000", bandGrad: "#000", band: "#000" })));

// 4b. Alive, not empty (Bryson, 2026-12-02: "the landing pages still feel kind of empty and dead and not very premium").
const alive = seeds.map((sd) => renderLandingPage(base({ website: { content: { services: [{ name: "Full detail" }, { name: "Paint correction" }, { name: "Ceramic coating" }] } }, landingPage: { mixSeed: sd } })));
const noPhotoHero = alive.find((h) => !/class="hero hero-ov/.test(h));
const photoHero = alive.find((h) => /class="hero hero-ov/.test(h));
ok("🔴 a hero without a full photo gets the moving backdrop, matched to the trade", !!noPhotoHero && /<canvas class="mx-gl" aria-hidden="true"><\/canvas>/.test(noPhotoHero) && /document\.querySelector\('\.mx-gl'\)/.test(noPhotoHero));
ok("a hero that is already a full photo does not", !!photoHero && !/<canvas class="mx-gl"/.test(photoHero) && !/querySelector\('\.mx-gl'\)/.test(photoHero));
ok("🔴 the backdrop stays off for reduce motion, Data Saver and low-memory phones", /prefers-reduced-motion: reduce\)'\)\.matches/.test(noPhotoHero) && /saveData/.test(noPhotoHero) && /deviceMemory<4/.test(noPhotoHero));
ok("a strip of their services runs under the hero, only when they have three or more", /<div class="mx-marq" aria-hidden="true">/.test(alive[0]) && !/<div class="mx-marq"/.test(renderLandingPage(base())));
ok("soft brand glows and a fine grain sit behind the page", /<div class="mx-amb" aria-hidden="true"><i><\/i><i><\/i><\/div>/.test(alive[0]) && /body\.mix::after\{[^}]*feTurbulence/.test(alive[0]));
ok("the light that follows the cursor is for a mouse only, never touch", /\(hover: hover\) and \(pointer: fine\)/.test(alive[0]));
ok("🔴 every moving piece stops for reduce motion", /@media\(prefers-reduced-motion:reduce\)\{\.mx-mt,\.mx-amb i\{animation:none\}\.mx-gl\{display:none\}\}/.test(alive[0]));
ok("none of it on the classic design", !/mx-amb|mx-marq|mx-gl/.test(classic));

// 5. Driven in a browser: no sideways scroll at any width, for a spread of mixes.
const { chromium } = createRequire(import.meta.url)("playwright");
const b = await chromium.launch();
let worst = 0;
for (const sd of ["0", "3", "6", "9", "14", "21"]) for (const w of [390, 768, 1280, 1600]) {
  const p = await b.newPage({ viewport: { width: w, height: 900 }, reducedMotion: "reduce" });
  await p.route("**/*.jpg*", (r) => r.fulfill({ contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1200"><rect width="100%" height="100%" fill="#89a"/></svg>' }));
  await p.setContent(renderLandingPage(base({ landingPage: { mixSeed: sd } })), { waitUntil: "load" });
  worst = Math.max(worst, await p.evaluate(() => document.documentElement.scrollWidth - innerWidth));
  await p.close();
}
await b.close();
ok("🔴 no sideways scrolling at 390, 768, 1280 or 1600 in any mix tried", worst <= 0, `${worst}px`);

if (fails.length) { console.log(`✕ ${fails.length} failed, ${pass} passed`); fails.forEach((f) => console.log("  ✕ " + f)); process.exit(1); }
console.log(`✓ verify-landing-mix: ${pass} checks passed`);
