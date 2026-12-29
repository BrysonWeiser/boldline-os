// Every photo and review added in Assets reaches the website, and both can be edited from the Website tab.
// Bryson, 2026-12-14: "make sure any images or reviews that are added to assets are put into the website and I want a way
// to edit them like how i do for the landing pages except in the website tab for websites".
// Run: node tests/verify-website-media-editor.mjs   KB site-editor.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { reviewsOf, reviewKey } from "../netlify/lib/review-format.mjs";
import { renderSite, HOME_SECTIONS } from "../netlify/lib/site-render.mjs";
const { LANDING_DEMOS } = await import("../scripts/site-showcase-demo.mjs");

let pass = 0, fail = 0;
const ok = (n, c, x = "") => { if (c) pass++; else { fail++; console.log("  FAIL ", n, x); } };
const UI = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const MOD = readFileSync(new URL("../netlify/lib/review-format.mjs", import.meta.url), "utf8");
const block = (s) => { const a = s.indexOf("// REVIEW-FORMAT-MIRROR-START"), b = s.indexOf("// REVIEW-FORMAT-MIRROR-END"); return a < 0 || b < 0 ? "" : s.slice(a, b); };
ok("🔴 the OS reads reviews exactly the way the site does (same code, copied verbatim)", block(MOD).length > 500 && block(UI) === block(MOD));

// 1. Reviews.
const cl = { reviews: "Great care - Susie K.\nVery kind - Tom R.", website: { reviews: [{ text: "Helped my back", name: "Ann", stars: 5 }] } };
ok("untouched: the website shows every review from Assets and its own", reviewsOf(cl, 60, { site: true }).map((r) => r.name).join() === "Susie K.,Tom R.,Ann");
// He edits on the website: removes Tom, rewords Susie's, moves Ann first.
const edited = { ...cl, website: { reviews: [{ text: "Helped my back", name: "Ann", stars: 5 }, { text: "Great care, every visit", name: "Susie K.", stars: 5, from: reviewKey("Great care") }],
  reviewsHidden: [reviewKey("Very kind")] } };
const site = reviewsOf(edited, 60, { site: true });
ok("🔴 the website shows his list: his order, his wording, the one he removed gone", site.map((r) => r.text).join("|") === "Helped my back|Great care, every visit", JSON.stringify(site));
const later = { ...edited, reviews: edited.reviews + "\nThe best in town - Lee P." };
ok("🔴 a review added in Assets afterwards still joins the website by itself", reviewsOf(later, 60, { site: true }).some((r) => r.name === "Lee P."));
const land = reviewsOf(edited, 60);
ok("the landing page keeps its own list: the original line once, never the website's rewording as well", land.filter((r) => /Great care/.test(r.text)).length === 1 && land.some((r) => r.text === "Great care") && land.some((r) => r.name === "Tom R."));
const d = LANDING_DEMOS.find((x) => x.slug === "car-detailing").demo;
const many = { ...d, reviews: Array.from({ length: 20 }, (_, i) => `Review number ${i + 1} was great - Person ${i + 1}`).join("\n"), website: { ...d.website, reviews: [] } };
const rp = renderSite(many, "reviews", { base: "https://x/site/x", theme: "aurora" });
ok("🔴 the Reviews page shows every review, not just twelve", (rp.match(/class="card rev /g) || []).length === 20, String((rp.match(/class="card rev /g) || []).length));

// 2. Photos.
ok("the home page has a photo gallery section he can move or hide", HOME_SECTIONS.some((x) => x[0] === "gallery") && /\["gallery","Photos"\]/.test(UI));
const own = (n) => Array.from({ length: n }, (_, i) => ({ category: "photo", url: `https://x.supabase.co/storage/v1/object/public/m/c/own${i}.jpg`, path: `c/own${i}.jpg`, label: "" }));
const withOwn = (n, extra = {}) => ({ ...d, mediaLibrary: own(n), website: { ...d.website, theme: "aurora", stock: [{ url: "https://images.pexels.com/photos/1/s.jpeg", alt: "s" }], ...extra } });
const GAL = /<div class="wg wg\d">[\s\S]*?<\/section>/;
const galOf = (h) => ((h.match(GAL) || [""])[0].match(/own\d+\.jpg/g) || []);
const h10 = renderSite(withOwn(10), "home", { base: "https://x/site/x", theme: "aurora" });
const shownOwn = new Set((h10.replace(/<head>[\s\S]*?<\/head>/, "").match(/own\d+\.jpg/g) || []));
ok("🔴 every one of their 10 photos is somewhere on the home page", shownOwn.size === 10, String(shownOwn.size));
ok("the gallery never repeats a photo already on the page", galOf(h10).every((p) => (h10.replace(/<head>[\s\S]*?<\/head>/, "").replace(GAL, "").match(new RegExp(p.replace(".", "\\."), "g")) || []).length === 0));
ok("the gallery never shows a stock photo", !/<div class="wg[^"]*">[^]*?pexels[^]*?<\/section>/.test(h10.match(/<div class="wg[\s\S]*?<\/section>/)?.[0] || ""));
const picked = renderSite(withOwn(10, { galleryPick: [own(10)[7].url, own(10)[2].url, "https://evil.example/x.jpg"], galleryTitle: "Inside the clinic" }), "home", { base: "https://x/site/x", theme: "aurora" });
ok("🔴 his picks show in his order, and only photos that are theirs", galOf(picked).join() === "own7.jpg,own2.jpg" && !/evil\.example/.test(picked), galOf(picked).join());
ok("his gallery heading is used", /Inside the clinic/.test(picked));
ok("no photos of their own: no empty gallery", !/class="wg /.test(renderSite(withOwn(0), "home", { base: "https://x/site/x", theme: "aurora" })));
const hidden = renderSite(withOwn(10, { layout: { home: [{ key: "hero" }, { key: "gallery", hidden: true }] } }), "home", { base: "https://x/site/x", theme: "aurora" });
ok("hiding the section takes it off the page", !/class="wg /.test(hidden));

// 3. The Website tab.
ok("🔴 the website editor has a Reviews tab", /tab\("reviews","Reviews"\)/.test(UI) && /\+ Add a review/.test(UI));
ok("🔴 and a photo gallery picker (pick, order, remove, back to automatic)", /Photo gallery on the home page/.test(UI) && /Pick them myself/.test(UI) && /Show all of them automatically again/.test(UI));
ok("saving writes the gallery and (only when changed) the reviews", /galleryPick:draft\.galleryPick,galleryTitle:/.test(UI) && /\.\.\.revPatch\(\),(\.\.\.\(draft\.design\?\{design:draft\.design\}:\{\}\),)?history:/.test(UI) && /if\(JSON\.stringify\(draft\.reviews\)===JSON\.stringify\(base\)\) return \{\};/.test(UI));
ok("undo puts the gallery, reviews and hidden photos back too", /"reviews" in h\?\{reviews:h\.reviews,reviewsHidden:h\.reviewsHidden\|\|\[\]\}/.test(UI) && /"photoOff" in h\?\{photoOff:h\.photoOff\}/.test(UI));
ok("🔴 an AI edit never wipes the gallery or reviews from the draft", /setDraft\(d=>\(\{\.\.\.d,\.\.\.job\.draft\}\)\)/.test(UI));

// 4. In a browser: the gallery rows sit centred for any count, at every width, and never scroll sideways.
let chromium = null; try { ({ chromium } = createRequire(import.meta.url)("/opt/node22/lib/node_modules/playwright")); } catch {}
if (chromium) {
  const b = await chromium.launch(); const p = await b.newPage();
  await p.route(/^https:\/\//, (r) => r.fulfill({ contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1200"/>' }));
  const bad = [];
  for (const n of [1, 2, 3, 4, 5, 7]) {
    const pk = own(n).map((m) => m.url);
    await p.setContent(renderSite(withOwn(n, { galleryPick: pk, theme: "editorial" }), "home", { base: "https://x/site/x", theme: "editorial" }), { waitUntil: "load" });
    for (const w of [390, 768, 1280]) { await p.setViewportSize({ width: w, height: 900 });
      const r = await p.evaluate(() => { const g = document.querySelector(".wg"); if (!g) return ["no gallery"]; const gr = g.getBoundingClientRect(), out = [], rows = {};
        for (const k of g.children) { const kr = k.getBoundingClientRect(); (rows[Math.round(kr.top / 6)] = rows[Math.round(kr.top / 6)] || []).push(kr); }
        for (const row of Object.values(rows)) { const l = Math.min(...row.map((x) => x.left)) - gr.left, rr = gr.right - Math.max(...row.map((x) => x.right)); if (Math.abs(l - rr) > 4) out.push(`row of ${row.length}: ${Math.round(l)}/${Math.round(rr)}`); }
        if (document.documentElement.scrollWidth > innerWidth + 1) out.push("sideways scroll"); return out; });
      r.forEach((x) => bad.push(`${n} photos @${w}: ${x}`)); }
  }
  await b.close();
  ok("🔴 the gallery sits centred with 1 to 7 photos at phone, tablet and laptop width", !bad.length, bad.slice(0, 5).join(" | "));
}

console.log(fail ? `✗ verify-website-media-editor: ${pass} passed, ${fail} FAILED` : `✓ verify-website-media-editor: ${pass} checks passed`);
process.exit(fail ? 1 : 0);
