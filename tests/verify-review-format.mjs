// Every review card on a website or landing page is words, then the customer's name on its own line, no long dashes
// (Bryson, 2026-11-30: "make sure for reviews for websites and landing pages it's always a clean format like the Susie
// one and not the other one"). Run: node tests/verify-review-format.mjs
let pass = 0; const fails = [];
const ok = (what, cond, detail = "") => { if (cond) pass++; else fails.push(`${what}${detail ? " — " + detail : ""}`); };
const { tidyReview, looksLikeName } = await import("../netlify/lib/review-format.mjs");
const { renderLandingPage } = await import("../netlify/functions/landing.mjs");
const { renderSite } = await import("../netlify/lib/site-render.mjs");

const ANTHONY = "I’ve been seeing Dr. Gibb for TMJ issues. The staff is friendly and caring—highly recommend Dr. Gibb if you’re looking for a chiropractor who truly understands healing.-Anthony N.";
const a = tidyReview(ANTHONY, "");
ok("🔴 the real bad card: the glued-on name comes off the words and onto its own line", a.name === "Anthony N." && /understands healing\.$/.test(a.text), JSON.stringify(a));
ok("🔴 no long dash survives in the words", !/[—–]/.test(a.text) && /caring, highly recommend/.test(a.text));
ok("a clean review is left exactly as it was", JSON.stringify(tidyReview("Walking better with less pain.", "Susan M.")) === JSON.stringify({ text: "Walking better with less pain.", name: "Susan M." }));
ok("a spaced dash and a name still split", tidyReview("Great job - Mary-Jo K.", "").name === "Mary-Jo K." && tidyReview("“Loved it” — Dave", "").text === "Loved it");
ok("🔴 the end of a sentence is never mistaken for a name", tidyReview("They came out same day - and the price was fair", "").name === "" && tidyReview("Top-notch work. - Highly recommend", "").text === "Top-notch work. Highly recommend");
ok("a name stored separately is not repeated inside the words", tidyReview("Pain free now. -Anthony N.", "Anthony N.").text === "Pain free now.");
ok("ranges read naturally", tidyReview("Took 3–4 visits.", "A").text === "Took 3 to 4 visits.");
ok("name check", looksLikeName("Anthony N.") && looksLikeName("The Garcia Family") && !looksLikeName("highly recommend") && !looksLikeName("Highly recommend"));

// Landing page: every card has the name line.
const lp = renderLandingPage({ id: "c1", name: "Springbok Chiropractic", niche: "Chiropractor", leadToken: "lt", landingSlug: "sb", landingPage: { headline: "Feel better", layout: "split" },
  reviews: ["Complete body make over. Walking better with less pain. — Susan M.", ANTHONY].join("\n") });
const cards = lp.match(/<div class="rev reveal"[\s\S]*?<\/div><\/div>|<div class="rev reveal"[\s\S]*?(?=<div class="rev reveal"|<\/div><\/div><\/section>)/g) || [];
const revSec = (lp.match(/<div class="revs[^"]*">[\s\S]*?<\/section>/) || [""])[0];
ok("🔴 landing page: both reviews get the name on its own line", /<div class="who">Susan M\.<\/div>/.test(revSec) && /<div class="who">Anthony N\.<\/div>/.test(revSec), String(cards.length));
ok("🔴 landing page: no name or long dash left inside the words", !/healing\.-Anthony/.test(revSec) && !/[—–]/.test(revSec.replace(/<[^>]+>/g, "")));

// Website: the same.
const site = renderSite({ id: "c1", name: "Springbok Chiropractic", website: { theme: "aurora", reviews: [{ text: ANTHONY, name: "" }, { text: "Great care.", name: "Susan M." }] } }, "reviews", { base: "https://boldlinemedia.netlify.app/site/x", theme: "aurora" });
const words = site.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<style[\s\S]*?<\/style>/g, "");
ok("🔴 website: the glued-on name becomes the name, and the review now shows instead of being dropped", /Anthony N\./.test(words) && !/healing\.-Anthony/.test(words) && /understands healing\./.test(words));
ok("website: no long dash in a review", !/caring—highly/.test(words));

if (fails.length) { console.log(`✕ ${fails.length} failed, ${pass} passed`); fails.forEach((f) => console.log("  ✕ " + f)); process.exit(1); }
console.log(`✓ verify-review-format: ${pass} checks passed`);
