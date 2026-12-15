// No photo shows twice on a website page, and the builder fetches enough different stock photos to fill a site.
// Bryson, 2026-12-14: "if and when we have to use stock images lets try to use all different images that way it doesnt
// repeat". Run: node tests/verify-photo-no-repeat.mjs   KB website-builder.
import { renderSite, SITE_PAGES } from "../netlify/lib/site-render.mjs";
import { stockPhotos } from "../netlify/functions/site-build-background.mjs";
import { readFileSync } from "node:fs";
const { LANDING_DEMOS } = await import("../scripts/site-showcase-demo.mjs");

let pass = 0, fail = 0;
const ok = (n, c, x = "") => { if (c) pass++; else { fail++; console.log("  FAIL ", n, x); } };
const d = LANDING_DEMOS.find((x) => x.slug === "car-detailing").demo;
const stock = (n) => Array.from({ length: n }, (_, i) => ({ url: `https://images.pexels.com/photos/${100 + i}/p.jpeg`, alt: `p${i}` }));
const shown = (html) => { const out = [];
  // A cinematic scene draws its photo twice on purpose: in the big frame, and again in the phone-sized figure
  // (cn-ph) that replaces the frame on small screens. One scene, one photo, so the phone copy is not counted.
  html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<head>[\s\S]*?<\/head>/, "").replace(/<figure class="cn-ph"[^>]*><img[^>]*>/g, "").replace(/<img[^>]*\ssrc="([^"]+)"/g, (m, u) => { if (/pexels|stock-x/.test(u)) out.push(u); return m; });
  return out; };
const services = Array.from({ length: 6 }, (_, i) => ({ name: `Service ${i + 1}`, blurb: "b", detail: "d" }));
// Twelve (what the builder now fetches): never a repeat. With only a few, a spot the design is built around (a hero, a
// services tile) may reuse one rather than sit empty, but extras like a gallery are left out instead.
for (const n of [12]) for (const theme of ["showcase", "cinematic", "editorial", "aurora"]) for (const pg of SITE_PAGES) {
  const cl = { ...d, mediaLibrary: [], website: { ...d.website, theme, stock: stock(n), content: { ...(d.website.content || {}), services } } };
  const imgs = shown(renderSite(cl, pg.id, { base: "https://x/site/x", theme }));
  const dup = imgs.find((u, i) => imgs.indexOf(u) !== i);
  ok(`🔴 ${n} stock photos, ${theme}/${pg.id}: no photo shows twice on the page`, !dup, dup || "");
}
for (const theme of ["showcase", "cinematic", "editorial", "aurora"]) {
  const cl = { ...d, mediaLibrary: [], website: { ...d.website, theme, stock: stock(4), content: { ...(d.website.content || {}), services } } };
  const h = renderSite(cl, "services", { base: "https://x/site/x", theme });
  const gal = (h.match(/<div class="wrap grid gal[^"]*">([\s\S]*?)<\/div><\/section>/) || ["", ""])[1].match(/src="([^"]+)"/g) || [];
  const elsewhere = shown(h.replace(/<div class="wrap grid gal[\s\S]*?<\/div><\/section>/, ""));
  ok(`4 photos, ${theme}/services: the photo row never repeats a photo shown elsewhere on the page`, gal.every((x) => !elsewhere.includes(x.slice(5, -1))));
}
// With 12 there are enough that the home page's spots are filled, not left bare.
{ const cl = { ...d, mediaLibrary: [], website: { ...d.website, theme: "showcase", stock: stock(12), content: { ...(d.website.content || {}), services } } };
  ok("with 12 photos the home page still shows plenty of them", shown(renderSite(cl, "home", { base: "https://x/site/x", theme: "showcase" })).length >= 5); }
// The same photo added twice (stock and their own library) counts once.
{ const cl = { ...d, mediaLibrary: [], website: { ...d.website, theme: "aurora", stock: [...stock(4), ...stock(4)] } };
  const imgs = shown(renderSite(cl, "home", { base: "https://x/site/x", theme: "aurora" }));
  ok("a photo listed twice is still shown once", imgs.length === new Set(imgs).size); }

// The builder asks for more and keeps twelve different ones.
const fake = async () => new Response(JSON.stringify({ photos: [...Array.from({ length: 20 }, (_, i) => ({ id: i, alt: "a", photographer: "x", src: { large2x: `https://images.pexels.com/photos/${i}/a.jpeg` } })), { id: 3, src: { large2x: "https://images.pexels.com/photos/3/a.jpeg" } }] }), { status: 200 });
const got = await stockPhotos("chiropractor", "k", fake);
ok("🔴 the builder keeps twelve stock photos, not four", got.length === 12, String(got.length));
ok("and every one is different", new Set(got.map((g) => g.url)).size === got.length);
const UI = readFileSync(new URL("../index.html", import.meta.url), "utf8");
ok("a rebuild adds the new different photos to the ones a site already had", /stock:\(\(a,b\)=>\{ const seen=new Set\(\)/.test(UI));

console.log(fail ? `✗ verify-photo-no-repeat: ${pass} passed, ${fail} FAILED` : `✓ verify-photo-no-repeat: ${pass} checks passed`);
process.exit(fail ? 1 : 0);
