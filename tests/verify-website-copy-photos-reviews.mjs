// Bryson, 2026-12-17: "for websites make sure the photos are used appropriately and I also want there to be an option to ai
// generate copy such as the meet the doctor thing and other things. also lets never put specific names like just generalize
// so as an example instead of melanie and josue it should just be our massage therapists. what would be cool is for the
// reviews areas if I had the option to show either specific ones the client wants shown or just the most recent ones and they
// continuously update to the most recent ones". KB no-staff-names, site-write, website-reviews-mode.
import { readFileSync } from "node:fs";
const R = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const { NO_NAMES_RULE } = await import("../netlify/lib/no-names.mjs");
const { buildPrompt } = await import("../netlify/functions/site-build-background.mjs");
const { siteAISystem } = await import("../netlify/lib/site-ai.mjs");
const { pitchWriterOf, pitchClientOf } = await import("../netlify/lib/demo-site.mjs");
const { writePrompt, writeRequest, cleanWritten, writeSpot } = await import("../netlify/lib/site-write.mjs");
const { renderSite, siteCheck } = await import("../netlify/lib/site-render.mjs");
const { reviewsOf } = await import("../netlify/lib/review-format.mjs");
const { mergeRecent, refreshRecent, fromProfile, RECENT_MAX } = await import("../netlify/lib/recent-reviews.mjs");
const { sitesInputs } = await import("../sites/deps.mjs");
const { LANDING_DEMOS } = await import("../scripts/site-showcase-demo.mjs");
let pass = 0, fail = 0;
const ok = (n, c, why = "") => { if (c) pass++; else { fail++; console.log("  FAIL ", n, why ? `(${why})` : ""); } };
const UI = R("index.html");
const d = LANDING_DEMOS.find((x) => x.slug === "car-detailing").demo;
const spa = { name: "Springbok Wellness", niche: "massage and chiropractic", notes: "Melanie and Josue are the massage therapists" };

// 1. No staff names, in every writer.
ok("🔴 the rule names the role, never the person (his own example)", /our massage therapists/.test(NO_NAMES_RULE) && /owner included/.test(NO_NAMES_RULE) && !/[—–]/.test(NO_NAMES_RULE));
ok("🔴 the website builder is told", buildPrompt(spa).includes(NO_NAMES_RULE));
ok("🔴 the pitch preview writer is told (it uses the same prompt)", buildPrompt(pitchWriterOf(spa)).includes(NO_NAMES_RULE));
ok("🔴 the AI website editor is told", siteAISystem({ name: "X" }, { draft: { content: {} }, photos: [], layout: [] }).includes(NO_NAMES_RULE));
ok("🔴 the landing page writer is told", /\$\{AREA_RULE\}\n\$\{NO_NAMES_RULE\}/.test(R("netlify/functions/generate-landing.mjs")));
ok("🔴 and 'Write it for me' is told", writePrompt(spa, writeRequest({ spot: "About page: their story" })).includes(NO_NAMES_RULE));

// 2. Write it for me.
const pr = writePrompt(spa, writeRequest({ spot: "Meet the doctor: a few lines", person: { name: "Dr. Brendon Gibb", role: "Chiropractor and owner" }, max: 420 }));
ok("a person's lines may use the ONE name he typed, nobody else's", /typed their name as "Dr\. Brendon Gibb"/.test(pr) && /No other person's name/.test(pr) && /Don't invent their years/.test(pr));
ok("without a typed name it uses none", /No name was given/.test(writePrompt(spa, writeRequest({ spot: "x", person: { name: "", role: "" } }))));
ok("the facts and every website rule come along (nothing invented, no dashes)", /DON'T INVENT ANYTHING/.test(pr) && /Never use an em dash/.test(pr));
ok("its answer is cleaned: no dashes, emojis or quotes", cleanWritten("\"We help you move — better. 😀\"", { max: 200 }) === "We help you move, better.");
ok("and fits the spot", cleanWritten("One. Two two two. Three three three three.", { max: 20 }).length <= 20);
ok("the About story keeps its paragraphs", cleanWritten("First one here.\n\nSecond one here.", { max: 400, paragraphs: true }) === "First one here.\n\nSecond one here.");
const fake = { messages: { create: async () => ({ content: [{ type: "text", text: "Hands on care — for real life." }] }) } };
ok("it returns words for the draft", (await writeSpot(spa, { spot: "Headline", max: 80 }, { anthropic: fake })) === "Hands on care, for real life.");
const TOOLS = R("netlify/functions/site-tools.mjs");
ok("🔴 owner only, and never writes reviews", TOOLS.indexOf("owner(req, supabase)") > 0 && TOOLS.indexOf("owner(req, supabase)") < TOOLS.indexOf('body.action === "write"') && /review\/i\.test\(String\(body\.spot/.test(TOOLS));
ok("🔴 the AI and the Google refresh never ship with the client websites", !sitesInputs().some((f) => /site-tools|site-write|recent-reviews|site-reviews-refresh|site-build-background|report-shared/.test(f)), sitesInputs().filter((f) => /site-tools|site-write|recent|build-bg|report/.test(f)).join());
ok("the editor has the buttons: Meet the doctor, every Words field, each service, the story, the gallery heading",
  /"Write what they do"/.test(UI) && /"Write a few lines about them"/.test(UI) && /"Write the rest for me"/.test(UI) && /wBtn\(path,/.test(UI) && /wBtn\("about\.story"/.test(UI) && /wBtn\("galleryTitle"/.test(UI));
ok("its words land in the draft (Save is still his)", /aiText\(\{spot:`Meet the \$\{word\}: two or three sentences[\s\S]{0,200}setDraft\(d=>\(\{\.\.\.d,people:/.test(UI));

// 3. Photos where they fit.
const lib = ["team", "place", "results"].map((s, i) => ({ path: `c/p${i}.jpg`, url: `https://abc.supabase.co/storage/v1/object/public/media/c/p${i}.jpg`, category: "photo", subject: s, label: s }));
for (const th of ["showcase", "cinematic", "editorial", "aurora"]) {
  const cl = { ...d, mediaLibrary: lib, businessAddress: "1 Main St", website: { ...d.website, theme: th } };
  const at = (sub) => (siteCheck(cl, { theme: th }).photos.find((p) => p.subject === sub) || { pages: [] }).pages;
  ok(`🔴 ${th}: the team photo is never a services tile`, !at("team").includes("Services"), at("team").join());
  ok(`${th}: the building is on the Contact page`, at("place").includes("Contact"), at("place").join());
  ok(`${th}: the team still leads the About page`, at("team").includes("About"), at("team").join());
}
ok("he can say what a photo shows right in the website editor", /setSubject\(m,e\.target\.value\)/.test(UI) && /action=use&token=/.test(UI.slice(UI.indexOf("const setSubject"), UI.indexOf("const setSubject") + 600)));

// 4. Reviews: the ones he picks, or the most recent.
const google = { list: [{ name: "Old O.", text: "An older review that was lovely to read", stars: 5, at: "2026-01-01T00:00:00Z" }, { name: "New N.", text: "The newest review, came in this week", stars: 5, at: "2026-12-10T00:00:00Z" }] };
const picked = { reviews: "Picked review that he chose by hand - Susie K.", website: { reviews: [] } };
ok("🔴 'the ones I pick' is unchanged", reviewsOf({ ...picked, googleReviews: google }, 60, { site: true }).map((r) => r.name).join() === "Susie K.");
const rec = reviewsOf({ ...picked, googleReviews: google, website: { reviewMode: "recent", reviews: [] } }, 60, { site: true });
ok("🔴 'the most recent' shows Google's newest first", rec.map((r) => r.name).join() === "New N.,Old O.", JSON.stringify(rec));
ok("🔴 until Google has sent any, the website keeps the ones he picked (never an empty Reviews page)", reviewsOf({ ...picked, website: { reviewMode: "recent", reviews: [] } }, 60, { site: true }).length === 1);
ok("the landing page is not changed by the website's choice", reviewsOf({ ...picked, googleReviews: google, website: { reviewMode: "recent" } }, 6).map((r) => r.name).join() === "Susie K.");
const html = renderSite({ ...d, ...picked, googleReviews: google, website: { ...d.website, reviewMode: "recent", reviews: [] } }, "reviews", { base: "https://x/site/x", theme: "editorial" });
ok("the Reviews page shows them", /The newest review, came in this week/.test(html) && !/Picked review that he chose/.test(html));
const merged = mergeRecent([{ name: "A", text: "A review from last month that was kept", stars: 5, at: "2026-11-01" }],
  [{ name: "B", text: "A brand new review from this morning", stars: 5, at: "2026-12-17" }, { name: "C", text: "Terrible and rude, would not go back", stars: 1, at: "2026-12-16" }, { name: "D", text: "Good", stars: 5, at: "2026-12-15" }]);
ok("🔴 only 4 and 5 stars with real words; new ones join the ones kept, newest first", merged.map((r) => r.name).join() === "B,A", JSON.stringify(merged));
ok("at most twelve", mergeRecent([], Array.from({ length: 20 }, (_, i) => ({ name: "N", text: `Review number ${i} was a really good visit`, stars: 5, at: `2026-12-${String(i + 1).padStart(2, "0")}` }))).length === RECENT_MAX);
ok("a profile review reads like the others", fromProfile([{ reviewer: "Jane Doe", comment: "Great\nvisit today with them", stars: 5, at: "2026-12-01" }])[0].name === "Jane D.");
const r1 = await refreshRecent({ gbp: { location: "l" } }, { profile: async () => [{ reviewer: "Jane Doe", comment: "Wonderful care from the whole team", stars: 5, at: "2026-12-01" }], listing: async () => { throw new Error("should not be asked"); } });
ok("their linked Google profile comes first", r1.googleReviews.source === "profile" && r1.googleReviews.list.length === 1);
const r2 = await refreshRecent({}, { profile: null, listing: async () => [{ name: "Ann B.", text: "Lovely place and lovely people", stars: 5, at: "2026-12-02" }] });
ok("otherwise their public Google listing", r2.googleReviews.source === "listing" && r2.googleReviews.list[0].name === "Ann B.");
const r3 = await refreshRecent({ googleReviews: google }, { profile: null, listing: async () => null });
ok("🔴 a failed read never empties the list", r3.why && r3.googleReviews === google);
ok("checked every morning at 8:51am Phoenix (15:51 UTC)", /\[functions\."site-reviews-refresh"\]\n  schedule = "51 15 \* \* \*"/.test(R("netlify.toml")));
ok("🔴 the list is server-owned, so an OS save never wipes it", /SERVER_OWNED_KEYS=\[[^\]]*"googleReviews"/.test(UI));
ok("the editor offers both choices and saves the choice (and in the pitch preview too)", />The ones I pick</.test(UI) && />The most recent, always up to date</.test(UI)
  && (UI.match(/reviewMode:draft\.reviewMode/g) || []).length >= 3);
const pc = pitchClientOf({ id: "c", data: { name: "S", googleReviews: google, website: { reviewMode: "recent" } } }, {});
ok("the pitch preview follows the choice", pc.website.reviewMode === "recent" && pc.googleReviews.list.length === 2);

console.log(`verify-website-copy-photos-reviews: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
