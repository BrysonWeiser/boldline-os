// What each photo shows: results, owner and team, customers, building and tools (Bryson, 2026-12-01: "I need a section
// for me and for clients in their client portal to add picture in categories such as owner/employee images, results,
// customers/clients, building/tools" and "For springbok wellness they added pictures of their clinic but it's being
// shown as results on the landing page"). Run: node tests/verify-photo-subjects.mjs
import { readFileSync } from "node:fs";
let pass = 0; const fails = [];
const ok = (what, cond, detail = "") => { if (cond) pass++; else fails.push(`${what}${detail ? " — " + detail : ""}`); };
const M = await import("../netlify/lib/media-roles.mjs");
const { renderLandingPage } = await import("../netlify/functions/landing.mjs");
const { renderSite, photoPicks } = await import("../netlify/lib/site-render.mjs");
const { _internal: I } = await import("../netlify/functions/portal.mjs");
const src = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const U = "https://x.supabase.co/storage/v1/object/public/client-media/c1/";
const ph = (n, subject) => ({ path: `c1/photo/${n}`, url: `${U}${n}.jpg`, category: "photo", label: n, ...(subject ? { subject } : {}) });

// 1. The rules.
ok("four types, and only those are kept", JSON.stringify(M.SUBJECT_KEYS) === JSON.stringify(["results", "team", "customers", "place"]) && M.subjectOf({ subject: "nonsense" }) === "");
const cl = { mediaLibrary: [ph("a")] };
ok("switching a photo's type keeps it a photo", M.applyImageUse(cl, "c1/photo/a", "photo", "place").mediaLibrary[0].subject === "place" && M.applyImageUse(cl, "c1/photo/a", "photo", "bogus").mediaLibrary[0].subject === undefined);
ok("a logo has no type", M.applyImageUse({ mediaLibrary: [ph("a", "team")] }, "c1/photo/a", "logo").mediaLibrary[0].subject === undefined);
ok("results gallery takes results and unsorted photos, never the building or team", M.isResultsPhoto(ph("a")) && M.isResultsPhoto(ph("a", "results")) && !M.isResultsPhoto(ph("a", "place")) && !M.isResultsPhoto(ph("a", "team")));
const MS = src("netlify/functions/media.mjs");
ok("uploads store the type, but only a real one and only on a photo", /category === "photo" && SUBJECT_KEYS\.includes\(String\(body\.subject \|\| ""\)\) \? \{ subject: String\(body\.subject\) \}/.test(MS));

// 2. The landing page (the Springbok bug).
const page = (ml, extra = {}) => renderLandingPage({ id: "c1", name: "Springbok Wellness", niche: "Chiropractor", leadToken: "lt", landingSlug: "sb", mediaLibrary: ml, landingPage: { headline: "x" }, ...extra });
const heads = (h) => (h.match(/<div class="sec-k">[^<]*<\/div><h2 class="sec-t">[^<]*/g) || []).map((x) => x.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim());
const clinic = page([ph("a", "place"), ph("b", "place"), ph("c", "place")]);
ok("🔴 clinic photos are never shown as results", !heads(clinic).some((x) => /Our work|results/i.test(x)) && heads(clinic).includes("About Springbok Wellness Take a look inside"), JSON.stringify(heads(clinic)));
ok("a trade's photos nobody has sorted still show as its work", heads(renderLandingPage({ id: "c2", name: "Desert Gloss", niche: "Auto Detailing", leadToken: "lt", landingSlug: "dg", landingPage: { headline: "x" }, mediaLibrary: [ph("a"), ph("b")] })).some((x) => /^Our work/.test(x)));
// 🔴 Bryson, 2026-12-02: "when a photo is listed it's of the building/work area don't put it as our work".
ok("🔴 a health practice's unsorted photos are the practice, never \"Our work\"", !heads(page([ph("a"), ph("b"), ph("c")])).some((x) => /Our work/.test(x)) && heads(page([ph("a"), ph("b"), ph("c")])).includes("About Springbok Wellness Take a look inside"));
ok("🔴 photos picked by hand are titled for what they show", heads(renderLandingPage({ id: "c2", name: "Desert Gloss", niche: "Auto Detailing", leadToken: "lt", landingSlug: "dg", landingPage: { headline: "x", galleryPaths: ["c1/photo/a", "c1/photo/b"] }, mediaLibrary: [ph("a", "place"), ph("b", "place")] })).includes("About Desert Gloss Take a look inside"));
ok("only real results are ever called Our work", heads(page([ph("a", "results"), ph("b", "results"), ph("c")])).includes("Our work A closer look"));
const trade = renderLandingPage({ id: "c2", name: "Desert Gloss", niche: "Auto Detailing", leadToken: "lt", landingSlug: "dg", landingPage: { headline: "x" }, mediaLibrary: [ph("a", "results"), ph("b", "results"), ph("t", "team")] });
// Team photos have their own people section since 2026-12-03 (KB landing-people), ahead of the gallery.
ok("results and the team each get their own section", heads(trade).includes("Our work See the results") && /class="sec ppl-sec"/.test(trade) && /<h2 class="sec-t">Meet who you'll be working with</.test(trade));
const resultsSec = trade.slice(trade.indexOf("See the results"), trade.indexOf("</section>", trade.indexOf("See the results")));
ok("…and the team photo is not in the results", !/t\.jpg/.test(resultsSec));
ok("people go to the people section and the building keeps its own", (() => { const h = page([ph("t", "team"), ph("p", "place")]); return /class="sec ppl-sec"/.test(h) && heads(h).includes("About Springbok Wellness Take a look inside"); })());
ok("customers get their own title", heads(page([ph("c", "customers")])).some((x) => /The people we work with/.test(x)));

// 3. The website: the About page leads with the team, then the building, unless one was picked by hand.
const photos = [{ url: U + "r.jpg", own: true, subject: "results" }, { url: U + "p.jpg", own: true, subject: "place" }, { url: U + "t.jpg", own: true, subject: "team" }];
ok("🔴 website About page leads with the team photo, the story with the building", photoPicks({}, photos).about.url === U + "t.jpg" && photoPicks({}, photos).story.url === U + "p.jpg");
ok("a photo picked by hand always wins", photoPicks({ website: { photoPick: { about: U + "r.jpg" } } }, photos).about.url === U + "r.jpg");

// 4. Where it is chosen.
const html = I.makePortalHTML({ id: "c1", name: "S", packageId: "g-growth", portalToken: "t", stage: "active", mediaLibrary: [ph("a"), ph("b", "place")] }, I.findPkg("g-growth"));
ok("🔴 the client picks what a photo shows when uploading", /<option value="photo:team">Photos of the owner or team<\/option>/.test(html) && /<option value="photo:place">Photos of your building, office or tools<\/option>/.test(html) && /subject:subject,label:up\.name/.test(html));
ok("🔴 and can change it on any photo, with unsorted ones asking for a type", /data-was="photo:"[\s\S]{0,400}Photo: pick a type/.test(html) && /data-was="photo:place"[\s\S]{0,700}<option value="photo:place" selected>Building or tools<\/option>/.test(html));
ok("a change sends the type", /use:'photo',subject:sel\.value\.slice\(6\)/.test(html));
const S = src("index.html");
ok("🔴 the OS has the same four types when uploading and on each photo", /Photos of: \{l\}/.test(S) && /\{ subject: upSubject \}/.test(S) && /handleMediaUse\(m,m\.both\?"both":"photo",e\.target\.value\)/.test(S)
  && /\["results","Results or their work"\],\["team","Owner and team"\],\["customers","Customers and clients"\],\["place","Building, office or tools"\]/.test(S));
ok("the AI page writer is told what each photo shows", /shows \$\{\(\{ results: "results of their work"/.test(src("netlify/functions/generate-landing.mjs")));
const words = html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ");
ok("no dashes or emojis in what the client reads", !/[—–]/.test(words.slice(words.indexOf("Your Photos"), words.indexOf("Your Photos") + 3000)));

// 5. Lined up (Bryson, 2026-12-01: "make sure images even for the preview are lined up and formatted").
const L = src("netlify/functions/landing.mjs");
ok("🔴 every gallery, including the team and building one, gets its shape up front", (clinic.match(/class="gal g\d" style="--galr:[\d.]+"/g) || []).length === 1 && /class="gal g\d" style="--galr:/.test(trade.slice(trade.indexOf("See the results"))));
ok("five photos on a wide screen: the last two sit centred under the three", /\.gal\.g5\{grid-template-columns:repeat\(6,1fr\)\}\.gal\.g5>\*,\.gal\.g5>:last-child\{grid-column:span 2\}\.gal\.g5>:nth-child\(4\)\{grid-column:2\/span 2\}/.test(L));

ok("🔴 a phone shows EVERY photo in two columns: an odd last one runs full width, never hidden, never alone in the middle (2026-12-09)", /\.gal\.g3>:last-child,\.gal\.g5>:last-child\{grid-column:1\/-1\}/.test(L) && !/\.gal\.g3>:last-child,\.gal\.g5>:last-child\{display:none\}/.test(L) && !/justify-self:center;width:calc\(50% - 6px\)/.test(L));
ok("🔴 a photo that won't load leaves the gallery and the rest re-pair", /var drop=function\(\)\{var t=i\.closest\('\.gitem'\)/.test(L) && /gal\.classList\.add\(n<=1\?'g1'/.test(L));

const { renderSite: RS } = await import("../netlify/lib/site-render.mjs");
const siteHome = RS({ id: "c1", name: "Desert Gloss", niche: "Auto Detailing", website: { theme: "showcase" }, mediaLibrary: [ph("p", "place"), ph("t", "team"), ph("r", "results")] }, "home", { base: "https://boldlinemedia.netlify.app/site/x", theme: "showcase" });
ok("🔴 on a website their work comes first, ahead of the building and the team", siteHome.indexOf("/r.jpg") > 0 && siteHome.indexOf("/r.jpg") < siteHome.indexOf("/p.jpg"));

// Never two sections of the same photos (Bryson, 2026-12-04: "Why are there two take a look inside sections").
{ const lib = [ph("t", "team"), ph("p1", "place"), ph("p2", "place"), ph("p3", "place")];
  const h = renderLandingPage({ id: "c1", name: "Springbok Wellness", niche: "Chiropractor", leadToken: "lt", landingSlug: "sb", mediaLibrary: lib, landingPage: { headline: "x", galleryPaths: [lib[1].path, lib[2].path] } });
  ok("🔴 building photos picked by hand for the gallery: one 'Take a look inside', never two", (h.match(/<h2 class="sec-t">Take a look inside</g) || []).length === 1 && !/p3\.jpg/.test(h)); }
if (fails.length) { console.log(`✕ ${fails.length} failed, ${pass} passed`); fails.forEach((f) => console.log("  ✕ " + f)); process.exit(1); }
console.log(`✓ verify-photo-subjects: ${pass} checks passed`);
