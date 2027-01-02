// The AI website editor adds whole pages, and "Websites you like" takes screen recordings (Bryson, 2026-12-26: "upload
// example websites and videos of websites that i like and ... talk to the ai to be able to build my own custom website
// from there and add whatever pages I want", clients too). KB site-editor, owner-files.
import { readFileSync } from "node:fs";
let pass = 0, fail = 0;
const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("  ✗ " + name + (info !== undefined ? "  " + JSON.stringify(info) : "")); } };
const A = await import("../netlify/lib/site-ai.mjs");
const R = await import("../netlify/lib/site-render.mjs");
const L = await import("../netlify/lib/site-likes.mjs");

const page = (h = "Fleet washing done right") => ({ headline: h, intro: "We keep your trucks looking sharp — every week.", sections: [{ heading: "Any size fleet", text: "Vans, trucks and trailers." }, { heading: "On your schedule", text: "Early mornings or weekends 🚚." }, { heading: "", text: "dropped" }] });

// ── Adding, changing and removing pages ──
{
  const d0 = { content: { hero: { headline: "x" } }, blocks: [], photoPick: {}, extraPages: [{ slug: "gift-cards", title: "Gift Cards", content: page("Give a clean car") }] };
  const r = A.applySiteOps(d0, [{ op: "add_page", title: "Fleet Services", page: page() }, { op: "add_page", title: "About", page: page() }, { op: "add_page", title: "Fleet Services", page: page() }], { layout: [{ key: "hero" }] });
  const slugs = r.draft.extraPages.map((p) => p.slug);
  ok("a new page is added with its own link", slugs.includes("fleet-services"), slugs);
  ok("🔴 a page never takes a main page's address", slugs.includes("about-2") && !slugs.includes("about"), slugs);
  ok("a second page with the same name gets its own address", slugs.includes("fleet-services-2"), slugs);
  const fp = r.draft.extraPages.find((p) => p.slug === "fleet-services");
  ok("🔴 no dashes or emojis on a new page", !/[\u2013\u2014]/.test(JSON.stringify(fp)) && !/\p{Extended_Pictographic}/u.test(JSON.stringify(fp)), fp.content);
  ok("empty sections are dropped", fp.content.sections.length === 2);
  ok("he's told what was added", r.done.some((x) => /Added a new page: Fleet Services/.test(x)));
  ok("🔴 the draft he had is never changed", d0.extraPages.length === 1);
  const thin = A.applySiteOps(d0, [{ op: "add_page", title: "Empty", page: { headline: "Hi", sections: [{ heading: "a", text: "b" }] } }], {});
  ok("a page with almost nothing in it is refused", thin.draft.extraPages.length === 1 && /nothing in it/.test(thin.skipped[0]));
  const up = A.applySiteOps(d0, [{ op: "update_page", slug: "gift-cards", title: "Gift Certificates", page: page("Give the gift of clean") }, { op: "update_page", slug: "nope", page: page() }], {});
  ok("a page can be rewritten and renamed", up.draft.extraPages[0].title === "Gift Certificates" && up.draft.extraPages[0].content.headline === "Give the gift of clean");
  ok("a page that isn't there is said plainly", up.skipped.some((x) => /Couldn't find the page nope/.test(x)));
  const rm = A.applySiteOps(d0, [{ op: "remove_page", slug: "gift-cards" }], {});
  ok("a page can be removed", rm.draft.extraPages.length === 0 && /Removed the Gift Cards page/.test(rm.done[0]));
  const many = A.applySiteOps({ extraPages: Array.from({ length: 12 }, (_, i) => ({ slug: "p" + i, title: "P" + i, content: page() })) }, [{ op: "add_page", title: "One more", page: page() }], {});
  ok("capped so the menu stays usable", many.draft.extraPages.length === 12 && /most extra pages/.test(many.skipped[0]));
  ok("the tool offers the page moves", A.SITE_AI_TOOL.input_schema.properties.changes.items.properties.op.enum.includes("add_page"));
  // It renders exactly like an Extra pages card page, in every design.
  const cl = { id: "c1", name: "Covet Detailing", niche: "Auto Detailing", leadToken: "T", landingSlug: "covet", businessPhone: "(480) 555-0100", website: { published: true, content: { hero: { headline: "Covet" } }, extraPages: r.draft.extraPages } };
  for (const theme of ["aurora", "cinematic", "editorial", "showcase"]) {
    const html = R.renderSite(cl, "x-fleet-services", { base: "https://covet.example", theme });
    ok(`the new page renders in ${theme}, with its link in the menu`, /Vans, trucks and trailers/.test(html) && /<title>Fleet Services/.test(html) && /href="https:\/\/covet\.example\/fleet-services\/"/.test(html));
  }
}

// ── The AI is told about pages and, for a client, about what's paid ──
{
  const P = A.siteAISystem({ name: "Covet", website: {} }, { draft: { content: {}, extraPages: [{ slug: "gift-cards", title: "Gift Cards", content: page() }] }, layout: [], photos: [], pageRule: "This is a client's website. Their agreement includes 3 extra pages" });
  ok("it knows it can add whole pages", /whole new pages \(add_page, update_page, remove_page\)/.test(P));
  ok("it sees the pages the site has", /"slug":"gift-cards"/.test(A.siteAIState({ draft: { content: {}, extraPages: [{ slug: "gift-cards", title: "Gift Cards", content: page() }] }, layout: [] })));
  ok("a client's allowance is in the brief", /agreement includes 3 extra pages/.test(P));
  ok("🔴 the brief itself has no dashes", !/[\u2013\u2014]/.test(P.replace(/"intro":"[^"]*"/g, "")));
  const bg = readFileSync(new URL("../netlify/functions/site-ai-background.mjs", import.meta.url), "utf8") + readFileSync(new URL("../netlify/lib/site-job.mjs", import.meta.url), "utf8");   // prep shared since 2027-01-02
  ok("🔴 a client past their pages gets a paid-page warning from the AI", /extraPageAllowance\(termsOf\(cl\)\)/.test(bg) && /paid extra page/.test(bg) && /Heads up: that's/.test(bg));
  ok("the house writing rules run over new pages", /out\.extraPages = out\.extraPages\.map\(\(p\) => \(\{ \.\.\.p, title: humanize\(p\.title\), content: humanizeDeep\(p\.content\)/.test(bg));
}

// ── The OS editor ──
{
  const ui = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  ok("the draft carries the pages", /const seDraftOf=\(w,cl\)=>\(\{[^\n]*\n\s*extraPages:/.test(ui));
  ok("save writes them, cleaned, and Undo brings the old ones back", /extraPages:xp,layout:draft\.layout/.test(ui) && /"extraPages" in h\?\{extraPages:h\.extraPages\}/.test(ui) && /const snap=\{extraPages:w\.extraPages/.test(ui));
  ok("🔴 saving a client's paid page asks first", /if\(isClient\)\{ const allow=wdExtraAllowance\(wdTerms\(client\)\)/.test(ui) && /Save it to the website anyway\?/.test(ui));
  ok("the preview can show each new page", /setPvPage\(id\)/.test(ui) && /\.\.\.\(draft\.extraPages\|\|\[\]\)\.map\(p=>\["x-"\+p\.slug,p\.title\]\)\]/.test(ui) && /page=\{pvShown\}/.test(ui));
}

// ── Screen recordings of sites he likes ──
{
  const e = L.cleanLike({ id: "a", videos: ["c1/likes/1.mov", "c1/likes/2.mp4", "c1/likes/3.mp4", "c2/likes/x.mp4"], frames: ["c1/likes/f1.jpg", "c1/likes/f2.jpg", "c1/likes/../f3.jpg", "c1/likes/f4.mov"] }, "c1");
  ok("up to two recordings are kept, only from this business's folder", e.videos.length === 2 && e.videos.every((p) => p.startsWith("c1/likes/")));
  ok("🔴 only real pictures from this business count as frames", e.frames.join() === "c1/likes/f1.jpg,c1/likes/f2.jpg", e.frames);
  const of = readFileSync(new URL("../netlify/functions/owner-files.mjs", import.meta.url), "utf8");
  ok("the AI studies the frames, told they're in order", /\.\.\.like\.frames\.slice\(0, FRAME_MAX\)/.test(of) && /stills taken in order from a screen recording/.test(of));
  const ui = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  ok("the card takes videos and takes stills from them", /Screen recordings \(optional, up to 2 videos\)/.test(ui) && /const ofVideoFrames = /.test(ui) && /await ofVideoFrames\(vids\[i\]/.test(ui));
  ok("removing an example deletes its videos and stills too", /const own = \[\.\.\.\(l\.shots\|\|\[\]\),\.\.\.\(l\.videos\|\|\[\]\),\.\.\.\(l\.frames\|\|\[\]\)\]/.test(ui));
  ok("a video the phone can't read says what to do", /couldn't take pictures from that video/.test(ui));
}

console.log(`${fail ? "✕" : "✓"} verify-ai-pages: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
