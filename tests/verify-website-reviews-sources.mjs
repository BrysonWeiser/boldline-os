// Every review and every Assets photo really reaches the website, and the website editor says where each one is.
// Bryson, 2026-12-15 (Springbok's Reviews page empty): "the reviews still arent showing and none of the pictures that are
// in assets are added to the website and you still didnt make a way for me to add the pictures i want to the website".
// KB website-site-check.
import { readFileSync } from "node:fs";
const { reviewsOf, pastedReviews, reviewKey } = await import("../netlify/lib/review-format.mjs");
const { renderSite, siteCheck } = await import("../netlify/lib/site-render.mjs");
const { LANDING_DEMOS } = await import("../scripts/site-showcase-demo.mjs");
let pass = 0, fail = 0;
const ok = (n, c, why = "") => { if (c) pass++; else { fail++; console.log("  FAIL ", n, why ? `(${why})` : ""); } };
const UI = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const FN = readFileSync(new URL("../netlify/functions/site.mjs", import.meta.url), "utf8");

// 1. The reviews the client pasted into "Your reviews" on the website checklist.
const paste = "Dr. Brendon fixed my back in two visits. Highly recommend!\n- Sarah K.\nBest chiropractor in Gilbert, super friendly staff - Mike T.\nhttps://g.page/springbok/review\n★★★★★";
const P = pastedReviews(paste);
ok("🔴 pasted reviews are read: a name on its own line belongs to the review above", P.length === 2 && P[0].name === "Sarah K." && P[1].name === "Mike T.", JSON.stringify(P));
ok("links and star ratings are never turned into reviews", !P.some((r) => /http|★/.test(r.text)));
const P2 = pastedReviews("Amazing care and he really listens.\nJamie L.\n\nHere is our google reviews link https://x.com/a\n\nMy TMJ pain is gone after a month\nRob");
ok("blank-line blocks are one review each, the note about the Google link is skipped", P2.length === 2 && P2[0].name === "Jamie L." && P2[1].name === "Rob", JSON.stringify(P2));
ok("nothing pasted: nothing", pastedReviews("").length === 0 && pastedReviews("https://g.page/x").length === 0);

const d = LANDING_DEMOS.find((x) => x.slug === "car-detailing").demo;
const sb = { ...d, reviews: "", websiteIntake: { reviews: paste }, website: { ...d.website, reviews: [] } };
const rp = renderSite(sb, "reviews", { base: "https://x/site/x", theme: "editorial" });
ok("🔴 the website's Reviews page shows the pasted reviews (it used to say \"We'd love to hear about your experience\")", /Sarah K\./.test(rp) && /Mike T\./.test(rp) && !/love to hear about your experience/.test(rp));
ok("the landing page gets them too", reviewsOf(sb, 6).length === 2);

// 2. Hiding is only ever explicit.
const typed = { reviews: "Great care - Susie K.\nVery kind - Tom R.", website: { reviews: [], reviewsSeen: [reviewKey("Great care"), reviewKey("Very kind")] } };
ok("🔴 the old 'seen' list can no longer switch every review off", reviewsOf(typed, 60, { site: true }).length === 2);
ok("a review he removed in the editor stays off", reviewsOf({ ...typed, website: { reviews: [], reviewsHidden: [reviewKey("Very kind")] } }, 60, { site: true }).map((r) => r.name).join() === "Susie K.");
ok("🔴 the editor compares with the list it STARTED from, never the live record", /const revBase=useRef\(null\); if\(!dirty\|\|!revBase\.current\) revBase\.current=seReviewsOf\(client\);/.test(UI)
  && /reviewsHidden:\[\.\.\.new Set\(/.test(UI) && !/reviewsSeen:seLineKeys/.test(UI));
ok("the old Edit form no longer overwrites the reviews (it dropped any review without a name)", !/reviews:\(E\.reviews\|\|\[\]\)\.filter\(r=>r&&r\.name&&r\.text\)/.test(UI));
ok("the preview refreshes when reviews or people change", /client\.reviews,\(client\.websiteIntake\|\|\{\}\)\.reviews,\(\(client\.landingPage\|\|\{\}\)\.people\)\|\|\[\]/.test(UI));

// 3. Photos: hide one, and the check says where each one is.
const lib = ["team", "place", "", "customers"].map((s, i) => ({ path: `c/own${i}.jpg`, url: `https://x.supabase.co/storage/v1/object/public/m/c/own${i}.jpg`, category: "photo", ...(s ? { subject: s } : {}), label: `p${i}` }));
for (const th of ["showcase", "cinematic", "editorial", "aurora"]) {
  const cl = { ...d, mediaLibrary: lib, website: { ...d.website, theme: th, photoOff: [lib[1].url] } };
  const ck = siteCheck(cl);
  ok(`${th}: every photo he did not hide is on a page`, ck.photos.filter((p) => !p.off).every((p) => p.pages.length > 0), JSON.stringify(ck.photos.map((p) => p.pages)));
  ok(`${th}: the hidden one is on no page`, ck.photos.find((p) => p.path === "c/own1.jpg").off && ck.photos.find((p) => p.path === "c/own1.jpg").pages.length === 0
    && !["home", "about", "services", "reviews", "contact"].some((pg) => /own1\.jpg/.test(renderSite(cl, pg, { base: "https://x/site/x", theme: th }))));
}
const ck = siteCheck({ ...sb, mediaLibrary: lib });
ok("the check counts the reviews and names the people", ck.reviews === 2 && ck.people.count >= 1);

// 4. The website editor.
ok("🔴 photos can be uploaded right in the website editor", /Upload photos<input type="file" accept="image\/\*" multiple/.test(UI) && /bkUpload\(latest\.current,f,"photo",\{subject:upSub\}\)/.test(UI));
ok("🔴 each photo says where it is on the site, or why not, and can be hidden", /"On: "\+c\.pages\.join\(", "\)/.test(UI) && /This file won't open\. Upload it again as a JPG\./.test(UI) && /off\?"Show on website":"Hide"/.test(UI));
ok("🔴 the editor's top line says what is on the site now", /On the website now: /.test(UI) && /of \{allOwn\.length\} of their photos/.test(UI));
ok("saving keeps the hidden photos", /photoOff:draft\.photoOff\|\|\[\],\.\.\.revPatch\(\),(\.\.\.\(draft\.design\?\{design:draft\.design\}:\{\}\),)?history:/.test(UI));
ok("the check is owner-only and only ever fetches our own photo storage", /body\.action === "check"/.test(FN) && /supabase\\\.co\\\/storage\\\/v1\\\//.test(FN) && FN.indexOf('body.action === "check"') > FN.indexOf("Not authenticated"));

// 4b. A client whose website is still the PREVIEW TO PITCH (Springbok, 2026-12-16: "its not there").
const { pitchClientOf } = await import("../netlify/lib/demo-site.mjs");
const pcl = pitchClientOf({ id: "c1", data: { name: "Springbok", mediaLibrary: lib, reviews: "Great care - Susie K.", websiteIntake: { reviews: paste },
  website: { photoOff: [lib[3].url], reviews: [] }, landingPage: { people: [{ photoPath: "c/own0.jpg", name: "Dr. Brendon" }], peopleTitle: "Meet your doctor" } } }, { content: d.website.content, stock: [], theme: "editorial" });
ok("🔴 the pitch preview shows their Assets photos (minus the hidden one)", pcl.mediaLibrary.filter((m) => m.category === "photo").map((m) => m.path).join() === "c/own0.jpg,c/own1.jpg,c/own2.jpg");
ok("🔴 the pitch preview shows every review (typed and pasted)", reviewsOf(pcl, 60, { site: true }).length === 3);
ok("🔴 the pitch preview has Meet the doctor", /Dr\. Brendon/.test(renderSite(pcl, "about", { base: "https://x/site/x", theme: "editorial" })) && /Meet your doctor/.test(renderSite(pcl, "about", { base: "https://x/site/x", theme: "editorial" })));
ok("still nothing on it reaches a real lead path", pcl.leadToken === "demo" && pcl.landingSlug === "demo" && !pcl.email && !pcl.portalToken);
ok("🔴 the Website tab shows the editor under the pitch preview card", /client\.pitchSite&&client\.pitchSite\.status==="done"&&!client\.internal&&<div id="site-editor-card"><SiteEditorCard key="pitch" client=\{client\} onUpdate=\{onUpdate\} pitch\/><\/div>/.test(UI));
// 🔴 Phone only means no form on the PREVIEW too (Bryson, 2026-12-18, Springbok: "phone only is selected but there is still a
// form people can fill out"). The preview copied the phone, never the choice, so its contact page fell back to the form.
const callRow = (extra) => ({ id: "c2", data: { name: "Springbok", niche: "chiropractor", businessPhone: "(480) 555-0100", businessAddress: "1 Main St", ...extra } });
for (const th of ["showcase", "cinematic", "editorial", "aurora"]) {
  const ph = pitchClientOf(callRow({ contactWays: "phone" }), { content: d.website.content, theme: th });
  const html = renderSite(ph, "contact", { base: "https://x/site/x", theme: th });
  ok(`🔴 ${th}: phone only on the record gives the preview a contact page with no form, just the call button`, !/id="sf"/.test(html) && /href="tel:4805550100"/.test(html));
}
ok("a preview of a business that takes the form still shows it", /id="sf"/.test(renderSite(pitchClientOf(callRow({}), { content: d.website.content }), "contact", { base: "https://x/site/x", theme: "editorial" })));
ok("only the choice travels, never a booking link", JSON.stringify(pitchClientOf(callRow({ intake: { how: "link", link: "https://book.example.com" } }), {})).indexOf("book.example.com") < 0);
ok("the writer of the preview is told too", (await import("../netlify/lib/demo-site.mjs")).pitchWriterOf(callRow({ contactWays: "phone" }).data).contactWays === "phone");
const pitchSave = (UI.match(/if\(pitch\)\{ const lp0=[\s\S]*?return; \}/) || [""])[0];
ok("🔴 in that mode Save never writes words, sections or layout (they would turn the preview into an unfinished site); the photo picked for each spot is saved (2026-12-17)", /website:\{\.\.\.w,galleryPick:draft\.galleryPick/.test(pitchSave) && /photoOff:draft\.photoOff/.test(pitchSave)
  && !/content:|layout:|blocks:/.test(pitchSave) && /photoPick:draft\.photoPick/.test(pitchSave), pitchSave.slice(0, 80));

// 5. In a browser: 1 to 4 reviews on the Reviews page sit centred (2 of 3 columns used to hug the left), every design.
let chromium = null;
try { ({ chromium } = (await import("node:module")).createRequire(import.meta.url)("playwright")); } catch {}
if (chromium) {
  const b = await chromium.launch();
  for (const th of ["showcase", "cinematic", "editorial", "aurora"]) for (const n of [1, 2, 4]) for (const w of [390, 1280]) {
    const p = await b.newPage({ viewport: { width: w, height: 900 } });
    await p.route(/^https:.*/, (r) => r.abort());
    const cl = { ...d, reviews: Array.from({ length: n }, (_, i) => `Review ${i + 1} was really great work - Name ${i + 1}`).join("\n"), website: { ...d.website, theme: th, reviews: [] } };
    await p.setContent(renderSite(cl, "reviews", { base: "https://x/site/x", theme: th }), { waitUntil: "load" });
    const r = await p.evaluate(() => { const box = document.querySelector(".revs"); if (!box) return { none: true }; const bb = box.getBoundingClientRect();
      const rows = {}; [...box.children].forEach((k) => { const q = k.getBoundingClientRect(); (rows[Math.round(q.top)] = rows[Math.round(q.top)] || []).push(q); });
      return { off: Math.max(0, ...Object.values(rows).map((row) => Math.abs((Math.min(...row.map((q) => q.left)) - bb.left) - (bb.right - Math.max(...row.map((q) => q.right)))))), sideways: document.documentElement.scrollWidth - innerWidth }; });
    ok(`${th} ${n} review${n > 1 ? "s" : ""} @${w}: centred, no sideways scroll`, !r.none && r.off <= 4 && r.sideways <= 0, JSON.stringify(r));
    await p.close();
  }
  await b.close();
}

console.log(`verify-website-reviews-sources: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
