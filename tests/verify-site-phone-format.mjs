// 🔴 GOOD ON A PHONE, NOT JUST A COMPUTER (Bryson, 2026-12-20, a screenshot of Springbok's Editorial site on his phone: "Make
// sure for all website related things landing pages included not only is it good on pc but also for mobile and everything
// is properly formatted"). Found on phones and tablets and fixed: inner pages opened on a mostly empty header (it kept its
// desktop height), sections sat 160px apart, "Step 1" floated far above its title, service cards and story photos ran
// taller than the screen, the Services page photos stacked one per row in tall frames, a gallery spent a whole screen per
// photo, "Meet who you'll be working with" printed twice, and the Editorial call link was too small to tap.
// Driven in a real browser on every website design (every page) and every landing page layout, at phone (390), tablet
// (768), laptop (1280) and desktop (1600) widths, with a Springbok-sized client (7 services, long names, 5 gallery photos).
// A mutation drops the phone rules (PHONE_CSS) and the checks must notice.
// Run: node tests/verify-site-phone-format.mjs   KB phone-format.
import { createRequire } from "node:module";
let pass = 0; const fails = [];
const ok = (what, cond, detail = "") => { if (cond) pass++; else fails.push(`${what}${detail ? " — " + detail : ""}`); };
const { chromium } = createRequire(import.meta.url)("playwright");
const { renderSite, pagesFor, PHONE_CSS } = await import("../netlify/lib/site-render.mjs");
const { renderLandingPage } = await import("../netlify/functions/landing.mjs");
const { DEMO } = await import("../scripts/site-showcase-demo.mjs");

// A made-up business shaped like Springbok: long service names, prices in a description, portrait and landscape photos.
const U = "https://abc.supabase.co/storage/v1/object/public/media/pf/";
const dims = [[4032, 3024, "place"], [3024, 4032, "place"], [4032, 3024, "results"], [3024, 4032, "team"], [1600, 1200, "place"], [1080, 1350, "results"], [4032, 3024, "place"]];
const lib = dims.map(([w, h, s], i) => ({ path: `pf/p${i}.jpg`, url: `${U}p${i}.jpg?w=${w}&h=${h}`, category: "photo", subject: s, w, h, label: `Photo ${i}` }));
const svc = [["Table massage", "Relaxing full body massage on the table.", "With our licensed massage therapists. 50 minutes $65, 60 minutes $80, 90 minutes $110."],
  ["Chiropractic adjustments", "Gentle adjustments to ease back and neck pain.", "A full exam on your first visit, then adjustments that fit your body."],
  ["Cupping therapy", "Loosens tight muscles and helps recovery.", "Silicone and glass cupping to bring blood flow to sore areas."],
  ["Sports and injury recovery", "Get back to training sooner.", "Soft tissue work, stretching and a simple plan for at home."],
  ["Prenatal massage", "Comfortable care for moms to be.", "Side lying positions and extra pillows in any trimester."],
  ["Posture and ergonomic coaching", "Small changes for long days at a desk.", "We look at how you sit, stand and sleep."],
  ["Kinesiology taping", "Support that moves with you.", "Taping for knees, shoulders and backs."]].map(([name, blurb, detail]) => ({ name, blurb, detail }));
const site = (theme) => ({ ...DEMO, id: "pf-check", name: "Ridgeview Wellness", niche: "Massage and Chiropractic", businessPhone: "(480) 555-0199",
  businessAddress: "1234 E Main St, Mesa, AZ 85203", campaignSetup: { serviceArea: "Mesa, Gilbert, Chandler, Tempe" }, contactWays: "phone", intake: { how: "call" }, mediaLibrary: lib,
  website: { ...DEMO.website, theme, brandName: "Ridgeview Wellness", brandColor: "#B8902E", publicEmail: "", stock: [], galleryTitle: "Step Inside Ridgeview Wellness",
    reviews: [{ name: "Jess L.", text: "Best massage I have had in years. I walked out feeling like a new person and booked again.", stars: 5 }, { name: "Mark D.", text: "Fixed my lower back after two sessions.", stars: 5 }, { name: "Andrea P.", text: "Calm, clean, and they actually listen to what is going on with your body.", stars: 5 }],
    content: { ...DEMO.website.content, services: svc, hero: { ...DEMO.website.content.hero, headline: "Feel better, move better.", lineA: "Feel better,", lineB: "move better." },
      about: { headline: "Care that starts with listening", story: ["We started with a simple idea: people heal faster when someone takes the time to understand them.", "Every visit starts with a conversation, then a plan that fits your body."] } } } });
const landing = (design, mix) => ({ id: "pf-check", name: "Ridgeview Wellness", niche: "Massage and Chiropractic", leadToken: "lt", landingSlug: "pf-check", businessPhone: "(480) 555-0199", contactWays: "phone",
  campaignSetup: { serviceArea: "Mesa, Gilbert, Chandler, Tempe" }, mediaLibrary: lib, reviews: "Best massage I have had in years. - Jess L.\nFixed my lower back after two sessions. - Mark D.\nCalm, clean, and they listen. - Andrea P.",
  landingPage: { headline: "Feel better, move better, starting this week", subheadline: "Massage and chiropractic care in one calm space.", bullets: ["Licensed massage therapists: 50 minutes $65", "Gentle chiropractic adjustments", "Prenatal massage", "Cupping and sports recovery"],
    steps: ["Call us", "Pick a time", "Feel better"], faqs: [{ q: "Do you take walk-ins?", a: "Call first." }], people: [{ photoPath: "pf/p3.jpg", name: "", role: "Our chiropractor", bio: "Fifteen years helping people move." }],
    galleryPaths: ["pf/p0.jpg", "pf/p1.jpg", "pf/p2.jpg", "pf/p4.jpg", "pf/p6.jpg"], design, ...(mix ? { mix: true, mixSeed: String(mix) } : {}) } });
const svgFor = (url) => { const u = new URL(url); const w = +u.searchParams.get("w") || 1600, h = +u.searchParams.get("h") || 1200; return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="#678"/></svg>`; };

// Everything measured in the page itself. Returns plain sentences for whatever is off.
const measure = ({ kind, inner }) => {
  const W = innerWidth, H = innerHeight, out = [];
  const vis = (e) => { for (let x = e; x && x !== document.documentElement; x = x.parentElement) { const s = getComputedStyle(x); if (s.display === "none" || s.visibility === "hidden" || +s.opacity < 0.05) return false; } return true; };
  const clipped = (e) => { for (let x = e.parentElement; x && x !== document.body; x = x.parentElement) if (/hidden|clip|auto|scroll/.test(getComputedStyle(x).overflowX)) return true; return false; };
  const nm = (e) => `${e.tagName.toLowerCase()}.${String(e.className || "").split(" ")[0]} "${(e.textContent || "").trim().slice(0, 30)}"`;
  if (document.documentElement.scrollWidth > W + 1) out.push(`the page scrolls sideways (${document.documentElement.scrollWidth}px wide)`);
  for (const e of document.querySelectorAll("h1,h2,h3,p,a,button,li,blockquote,img")) {
    if (!vis(e) || e.closest("[aria-hidden=true],.marq,.mq")) continue; const r = e.getBoundingClientRect(); if (!r.width || !r.height) continue;
    if ((r.right > W + 1 || r.left < -1) && !clipped(e)) out.push(`${nm(e)} runs off the side`);
    if (W <= 800 && e.tagName === "IMG" && r.height > H * 0.85 && !e.closest(".hero,.hx,.cnh,.cn-end,.cn-img,.cn-ph,[data-scene],.mx-hero,.hero-ov,.heroimg,header")) out.push(`a photo is taller than the screen (${Math.round(r.height)}px of ${H})`);
    if (W <= 420 && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 12) out.push(`${nm(e)} is too small to read`);
  }
  if (W <= 420) {
    for (const e of document.querySelectorAll(".btn,a[href^='tel:'],.mcta a,.edh-rt")) { if (!vis(e) || e.closest("p,footer,.ft,.mnav")) continue; const r = e.getBoundingClientRect(); if (r.width && r.height < 40) out.push(`${nm(e)} is too small to tap (${Math.round(r.height)}px tall)`); }
    for (const e of document.querySelectorAll(".eyebrow")) { const sec = e.closest("section"); const h = sec && sec.querySelector("h1,h2"); if (h && vis(e) && e.textContent.trim().toLowerCase() === h.textContent.trim().toLowerCase()) out.push(`"${h.textContent.trim()}" is printed twice`); }
    for (const st of document.querySelectorAll(".step")) { const n = st.querySelector(".num"), h = st.querySelector("h3"); if (n && h && vis(st) && h.getBoundingClientRect().top - n.getBoundingClientRect().bottom > 24) { out.push(`"${n.textContent.trim()}" sits far above its title`); break; } }
    for (const g of document.querySelectorAll(".wg")) { const k = [...g.children].filter(vis); if (k.length < 2) continue; const cw = g.getBoundingClientRect().width;
      k.forEach((c, i) => { if (!(i === 0 && k.length % 2) && c.getBoundingClientRect().width > cw * 0.6) out.push(`the photo gallery shows one photo per row on a phone`); }); }
  }
  if (W <= 420) for (const s of document.querySelectorAll("section.sec, .sec")) { if (!vis(s)) continue; const cs = getComputedStyle(s), pad = Math.max(parseFloat(cs.paddingTop), parseFloat(cs.paddingBottom));
    if (pad > (kind === "site" ? 64 : 52)) { out.push(`sections are ${Math.round(pad)}px apart on a phone`); break; } }
  if (W <= 420) for (const g of document.querySelectorAll(".gal")) { const k = [...g.children].filter(vis), cw = g.getBoundingClientRect().width;
    if (k.length >= 2 && k.some((c, i) => !(i === k.length - 1 && k.length % 2) && c.getBoundingClientRect().width > cw * 0.6)) out.push("the Services page photos stack one per row on a phone"); }
  if (inner && W <= 900) { const ph = document.querySelector(".page-hero"); if (ph && vis(ph) && ph.getBoundingClientRect().height > H * 0.5) out.push(`the page opens on a header ${Math.round(ph.getBoundingClientRect().height)}px tall, mostly empty`); }
  return [...new Set(out)];
};

const b = await chromium.launch();
const SIZES = [[390, 844], [768, 1024], [1280, 800], [1600, 900]];
const ctxs = await Promise.all(SIZES.map(async ([w, h]) => { const c = await b.newContext({ viewport: { width: w, height: h }, reducedMotion: "reduce", isMobile: w < 600, hasTouch: w < 600 });
  await c.route(/^https:.*/, (r) => /supabase|pexels|\.(jpe?g|png|webp)/.test(r.request().url()) ? r.fulfill({ contentType: "image/svg+xml", body: svgFor(r.request().url()) }) : r.abort()); return [w, await c.newPage()]; }));
const check = async (label, html, kind, inner) => {
  // A reviews button never counts (Bryson, 2026-12-20: "instead of saying a specific number of reviews just say read more reviews").
  const counted = (html.match(/<a\b[^>]*>[\s\S]*?<\/a>/gi) || []).map((x) => x.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()).find((t) => /\b\d+\s+reviews?\b/i.test(t));
  ok(`${label}: no reviews button names a number`, !counted, counted);
  await Promise.all(ctxs.map(async ([w, p]) => { await p.setContent(html, { waitUntil: "load" }); const bad = await p.evaluate(measure, { kind, inner });
    ok(`${label} @${w}`, bad.length === 0, bad.join("; ")); }));
};
for (const th of ["showcase", "cinematic", "editorial", "aurora"]) { const cl = site(th);
  for (const pg of pagesFor(cl).filter((x) => x.id !== "blog")) await check(`${th} ${pg.id}`, renderSite(cl, pg.id, { base: "https://x.example/site/pf", theme: th }), "site", pg.id !== "home"); }
for (const l of ["split", "centered", "overlay", "capture"]) await check(`landing ${l}`, renderLandingPage(landing({ layout: l })), "landing", false);
for (const m of [1, 2, 3]) await check(`landing new design ${m}`, renderLandingPage(landing({}, m)), "landing", false);

// About: once the doctor / owner is pictured, the rest of the story has no photo (Bryson, 2026-12-20: "the doctor and his
// description is enough and then below we can add the other stuff but without a picture"). Nobody pictured: it keeps one.
for (const th of ["showcase", "cinematic", "editorial", "aurora"]) {
  const after = (h) => { const i = h.indexOf('class="sec ppl"'); const rest = i < 0 ? "" : h.slice(h.indexOf("</section>", i)).replace(/<section class="cn-end"[\s\S]*?<\/section>/, ""); return (rest.slice(0, rest.search(/<footer|class="ft"/) > 0 ? rest.search(/<footer|class="ft"/) : rest.length).match(/<img\b/g) || []).length; };
  const withFace = renderSite(site(th), "about", { base: "https://x.example/site/pf", theme: th });
  ok(`${th} About: the doctor is pictured`, /class="sec ppl"[\s\S]*?<img\b/.test(withFace));
  ok(`🔴 ${th} About: nothing below the doctor carries a photo`, after(withFace) === 0, `${after(withFace)} photo(s) below`);
  ok(`${th} About: the rest of the story is still there`, withFace.includes("Every visit starts with a conversation"));
  const noFace = site(th); noFace.mediaLibrary = lib.filter((x) => x.subject !== "team");
  const h2 = renderSite(noFace, "about", { base: "https://x.example/site/pf", theme: th });
  ok(`${th} About with nobody pictured: the story keeps a photo`, !/class="sec ppl"/.test(h2) && /Every visit starts[\s\S]{0,40}|<img\b[^>]*>[\s\S]{0,1200}Every visit starts/.test(h2) && (h2.slice(0, h2.indexOf("Every visit starts")).match(/<img\b/g) || []).length >= 1);
}
// Mutation: without the phone rules, the checks must catch the empty headers and the tall photo stacks.
ok("the phone rules are in every website page", PHONE_CSS.length > 100 && renderSite(site("showcase"), "about", { base: "https://x.example/site/pf", theme: "showcase" }).includes(PHONE_CSS));
{ const [, phone] = ctxs[0], [, tab] = ctxs[1]; let caught = 0;
  for (const [p, pg, th] of [[phone, "about", "showcase"], [tab, "reviews", "aurora"], [phone, "services", "showcase"]]) {
    await p.setContent(renderSite(site(th), pg, { base: "https://x.example/site/pf", theme: th }).replace(PHONE_CSS, ""), { waitUntil: "load" });
    const bad = await p.evaluate(measure, { kind: "site", inner: true }); if (bad.length) caught++; else console.log("  not caught:", th, pg); }
  ok("taking the phone rules out is caught", caught === 3, `${caught} of 3`); }
await b.close();

if (fails.length) { console.log(`✗ ${fails.length} failed, ${pass} passed`); for (const f of fails) console.log("  - " + f); process.exit(1); }
console.log(`✓ site-phone-format: ${pass} checks passed`);
