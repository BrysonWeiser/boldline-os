// Edit an AI-made landing page by hand: move or hide sections, pick the top photo, choose, swap and order the gallery,
// change the words; Save with Undo (Bryson, 2026-12-02: "Add the option to manually edit the landing pages that the ai
// makes. I want to easily be able to move things or change pictures to other pictures in the gallery").
// Run: node tests/verify-landing-editor.mjs
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
let pass = 0; const fails = [];
const ok = (what, cond, detail = "") => { if (cond) pass++; else fails.push(`${what}${detail ? " — " + detail : ""}`); };
const require = createRequire(import.meta.url);
const { renderLandingPage } = await import("../netlify/functions/landing.mjs");
const S = readFileSync(new URL("../index.html", import.meta.url), "utf8");

// 1. The page follows what was set by hand.
const U = "https://x.supabase.co/storage/v1/object/public/client-media/c1/";
const ml = ["a", "b", "c", "d"].map((n) => ({ path: "c1/" + n, url: U + n + ".jpg", category: "photo", label: n }));
const base = { id: "c1", name: "Desert Gloss", niche: "Auto Detailing", leadToken: "lt", landingSlug: "dg", mediaLibrary: ml, reviews: "Great work - Sam T.", landingPage: { headline: "x", bullets: ["A: a", "B: b"], faqs: [{ q: "Q?", a: "A." }] } };
const heads = (h) => (h.match(/<h2 class="sec-t">([^<]*)/g) || []).map((x) => x.replace('<h2 class="sec-t">', ""));
const e = renderLandingPage({ ...base, landingPage: { ...base.landingPage, sectionOrder: ["faq", "gallery", "benefits"], hiddenSections: ["steps"], galleryPaths: ["c1/d", "c1/b", "c1/gone"] } });
ok("🔴 sections appear in the order he set", heads(e).slice(0, 3).join("|") === "Common questions|See the results|Why choose Desert Gloss", heads(e).join("|"));
ok("🔴 a hidden section never shows", !heads(e).includes("Getting started is easy"));
ok("sections he has not placed keep showing after his", heads(e).includes("What clients say"));
const galHtml = e.slice(e.indexOf("See the results"));
ok("🔴 the gallery shows his photos in his order, and a deleted one drops out", /c1\/d\.jpg[\s\S]*c1\/b\.jpg/.test(galHtml) && !/c1\/gone/.test(e) && !/c1\/a\.jpg/.test(galHtml.slice(0, galHtml.indexOf("</section>"))));
ok("no hand edits: the page is exactly as before", JSON.stringify(heads(renderLandingPage(base))) === JSON.stringify(heads(renderLandingPage({ ...base, landingPage: { ...base.landingPage, sectionOrder: [], hiddenSections: [] } }))));

// 2. Regenerate keeps what he set by hand and the design he put live.
ok("🔴 Regenerate keeps hand edits and the live design", /\["mix","mixSeed","mixLive","liveMixSeed","sectionOrder","hiddenSections","galleryPaths","heroPath","heroPicked","mode","people","peopleTitle"\]/.test(S)
  && /onUpdate\(\{\.\.\.client, landingPage:\{\.\.\.d\.landingPage,\.\.\.keep,published:/.test(S) && /k!=="heroPath"\|\|client\.landingPage\.heroPicked/.test(S));

// 2a. Meet who you'll be working with (Bryson, 2026-12-03: "I want to highlight him more then the images of the clinic
// because people dont care about the look of the clinic they care about whos going to be working on them").
const P0 = { id: "c1", name: "Springbok Wellness", niche: "Chiropractor", leadToken: "lt", landingSlug: "sb", reviews: "Great care - Sam T.",
  mediaLibrary: [{ path: "c1/doc", url: U + "doc.jpg", category: "photo", label: "doc", subject: "team" }, ...["a", "b", "c"].map((n) => ({ path: "c1/" + n, url: U + n + ".jpg", category: "photo", label: n }))], landingPage: { headline: "x", bullets: ["A: a"] } };
const H0 = renderLandingPage(P0);
ok("🔴 a photo marked as owner or team gets its own section, ahead of the building photos", heads(H0)[0] === "Meet who you'll be working with" && /class="sec ppl-sec"/.test(H0) && H0.indexOf("ppl-sec") < H0.indexOf("Take a look inside"));
ok("…and leaves the building gallery", !/client-media\/c1\/doc\.jpg/.test(H0.slice(H0.indexOf("Take a look inside"))));
const H1 = renderLandingPage({ ...P0, landingPage: { ...P0.landingPage, peopleTitle: "Meet your chiropractor", people: [{ photoPath: "c1/doc", name: "Dr. Brendon Gibb", role: "Owner and chiropractor", bio: "He listens first." }] } });
ok("🔴 one person is a feature: his title ABOVE the photo, then the name, role and words under it", /<h2 class="sec-t">Meet your chiropractor<\/h2><\/div><div class="ppl-one reveal"><div class="ppl-ph"><img[^>]*><\/div><div class="ppl-tx"><h3 class="ppl-name">Dr\. Brendon Gibb<\/h3><div class="ppl-role">Owner and chiropractor<\/div><p class="ppl-bio">He listens first\.<\/p>/.test(H1));
ok("a photo with no name or description is just the title and the photo, never the business name as a heading", /<h2 class="sec-t">Meet the owner<\/h2><\/div><div class="ppl-one reveal"><div class="ppl-ph"><img[^>]*><\/div><\/div>/.test(renderLandingPage({ ...P0, landingPage: { ...P0.landingPage, peopleTitle: "Meet the owner", people: [{ photoPath: "c1/doc" }] } })));
const H2 = renderLandingPage({ ...P0, landingPage: { ...P0.landingPage, people: [{ photoPath: "c1/doc", name: "A" }, { photoPath: "c1/a", name: "B" }, { photoPath: "c1/gone", name: "C" }] } });
ok("several people are cards, a missing photo still keeps the name", /class="ppl-grid n3"/.test(H2) && (H2.match(/class="ppl-card/g) || []).length === 3 && (H2.match(/class="ppl-ph"/g) || []).length === 2);
ok("he can move or hide it like any section", heads(renderLandingPage({ ...P0, landingPage: { ...P0.landingPage, hiddenSections: ["people"] } })).every((h) => !/Meet/.test(h)));
ok("Regenerate keeps the people and the title", /"mode","people","peopleTitle"\]/.test(S));

// 2b. Light or dark, by hand (Bryson, 2026-12-02: "I also want the option to be able to make the landing pages dark or light themed").
const { landingTheme } = await import("../netlify/functions/landing.mjs");
const { LANDING_DEMOS } = await import("../scripts/site-showcase-demo.mjs");
const darkSite = LANDING_DEMOS.find((x) => x.slug === "car-detailing").demo, lightSite = LANDING_DEMOS.find((x) => x.slug === "handyman").demo;
const modeOf = (d, m) => landingTheme({ ...d, landingPage: { ...d.landingPage, mode: m } });
ok("🔴 his choice wins over the website's look, both ways", modeOf(darkSite, "light").mode === "light" && modeOf(lightSite, "dark").mode === "dark");
ok("…keeping the website's brand colour and fonts", modeOf(darkSite, "light").brand.toLowerCase() === modeOf(darkSite).brand.toLowerCase() && !!modeOf(darkSite, "light").kit && !!modeOf(lightSite, "dark").kit);
ok("Automatic is exactly the old behaviour", modeOf(darkSite).mode === "dark" && modeOf(lightSite).mode === "light" && landingTheme({ name: "x", brandTheme: "dark", landingPage: {} }).mode === "dark");
ok("works with no website too", landingTheme({ name: "x", brandTheme: "dark", landingPage: { mode: "light" } }).mode === "light" && landingTheme({ name: "x", landingPage: { mode: "dark" } }).mode === "dark");
ok("the editor has the Light or dark tab, and Regenerate keeps the choice", /\["mode","Light or dark"\]/.test(S) && /\[\["","Automatic"\],\["light","Light"\],\["dark","Dark"\]\]/.test(S) && /"heroPicked","mode","people","peopleTitle"\]/.test(S));

// 3. Driven in a browser: every button does what it says.
const Babel = require("@babel/standalone");
const palette = S.slice(S.indexOf("const C = {"), S.indexOf("};", S.indexOf("const C = {")) + 2);
const thumbSrc = S.slice(S.indexOf("const osThumb = "), S.indexOf("const bkUpload = "));
const ed = S.slice(S.indexOf("const LANDING_KEEP_ON_REGEN"), S.indexOf("// ─── HOME SCREEN"));
const who = S.slice(S.indexOf("const SE_DOCTOR_RE="), S.indexOf("const seDraftOf="));
const app = `const {useState,useEffect}=React;${palette}${thumbSrc}${who}
function LandingPreview({overrideLanding}){ return <pre id="pv">{JSON.stringify(overrideLanding.sectionOrder||null)}</pre>; }
${ed}
function Harness(){ const [c,setC]=useState({id:"c1",name:"Springbok Wellness",niche:"Chiropractic",landingSlug:"springbok",
  mediaLibrary:["a","b","c","d","e"].map(n=>({path:"c1/"+n,url:"https://x.example/"+n+".jpg",category:"photo",label:n,...(n==="e"?{subject:"place"}:{})})),
  landingPage:{headline:"Chiropractic care in Gilbert",published:true,mix:true,mixLive:true,liveMixSeed:"z",bullets:["Same week visits: no long waits"],steps:["Call","Visit","Plan"],faqs:[{q:"Q?",a:"A."}]}});
  window.__client=c; return <LandingEditor client={c} onUpdate={setC}/>; }
ReactDOM.createRoot(document.getElementById("root")).render(<Harness/>);`;
const js = Babel.transform(app, { presets: ["react"] }).code;
const vend = (f) => readFileSync(new URL("./helpers/vendor/" + f, import.meta.url), "utf8");
const { chromium } = require("playwright");
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 900 } });
const errs = []; p.on("pageerror", (x) => errs.push(x.message));
let confirms = 0; p.on("dialog", (d) => { confirms++; d.accept(); });
await p.route("**/x.example/**", (r) => r.fulfill({ contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80"/>' }));
await p.setContent(`<html><body><div id="root"></div><script>${vend("react.production.min.js")}</script><script>${vend("react-dom.production.min.js")}</script><script>${js}</script></body></html>`);
const click = (t) => p.getByRole("button", { name: t, exact: true }).first().click();
await click("Edit this page");
await click("Move Why choose us up");
await p.getByRole("button", { name: "Hide" }).nth(0).click();
await click("Photos");
await p.getByRole("button", { name: /Use e as the top photo/ }).click();
await click("Pick them myself");
await p.getByRole("button", { name: "Swap" }).first().click();
await p.getByRole("button", { name: /^Use e$/ }).click();
await p.getByRole("button", { name: "Move later" }).first().click();
await click("Words");
await p.locator("input").first().fill("Chiropractic care in Gilbert — same week");
await click("People");
await click("Meet your doctor");
await click("Add a person");
await p.getByPlaceholder("Name, like Dr. Brendon Gibb").fill("Dr. Brendon Gibb — DC");
await p.getByPlaceholder("Role, like Owner and chiropractor").fill("Owner and chiropractor");
await p.getByPlaceholder(/Short description, shown under the photo/).fill("He listens first.");
await p.getByRole("button", { name: "Use c for Dr. Brendon Gibb — DC" }).click();
const before = await p.evaluate(() => window.__client.landingPage.headline);
ok("nothing changes until Save", before === "Chiropractic care in Gilbert");
await click("Save changes");
const c1 = await p.evaluate(() => window.__client);
const L1 = c1.landingPage;
ok("🔴 moving and hiding are saved", Array.isArray(L1.sectionOrder) && L1.sectionOrder.indexOf("benefits") < L1.sectionOrder.indexOf("beforeAfter") && JSON.stringify(L1.hiddenSections) === '["proof"]', JSON.stringify(L1.sectionOrder));
ok("🔴 the top photo and the gallery (swapped and reordered) are saved", L1.heroPath === "c1/e" && L1.heroPicked === true && JSON.stringify(L1.galleryPaths) === '["c1/b","c1/e","c1/c","c1/d"]', JSON.stringify(L1.galleryPaths));
ok("🔴 the person he added is saved with their photo, name, role and words, under his title", L1.peopleTitle === "Meet your doctor" && Array.isArray(L1.people) && L1.people.length === 1
  && L1.people[0].photoPath === "c1/c" && L1.people[0].name === "Dr. Brendon Gibb, DC" && L1.people[0].role === "Owner and chiropractor" && L1.people[0].bio === "He listens first.", JSON.stringify(L1.people));
ok("🔴 typed long dashes are removed (house rule)", L1.headline === "Chiropractic care in Gilbert, same week", L1.headline);
ok("saving keeps it live, keeps the design, asks first on a live page, and keeps an undo copy", L1.published === true && L1.mixLive === true && confirms === 1 && (c1.landingPageUndo || []).length === 1);
await click("Undo last edit");
const c2 = await p.evaluate(() => window.__client);
ok("🔴 Undo puts the page back", c2.landingPage.headline === "Chiropractic care in Gilbert" && !c2.landingPage.sectionOrder && (c2.landingPageUndo || []).length === 0);
ok("no errors in the editor", errs.length === 0, errs.join(" | "));
await b.close();

if (fails.length) { console.log(`✕ ${fails.length} failed, ${pass} passed`); fails.forEach((f) => console.log("  ✕ " + f)); process.exit(1); }
console.log(`✓ verify-landing-editor: ${pass} checks passed`);
