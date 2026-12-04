// The weekly AI review judges the landing page too, and tells Bryson when the page is why clicks aren't turning into leads
// (Bryson, 2026-12-04: "when the ai bots for the ai evaluate everything i not only want them to look at the copy but also
// the landing page and if they deem it that the landing page is the reason we arent converting then I need to know").
// Run: node tests/verify-landing-review.mjs
import { readFileSync } from "node:fs";
let pass = 0; const fails = [];
const ok = (what, cond, detail = "") => { if (cond) pass++; else fails.push(`${what}${detail ? " — " + detail : ""}`); };
const src = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const R = await import("../netlify/lib/landing-review.mjs");
const { buildDataBlock, buildOwnerPrompt, buildClientPrompt, landingLook } = await import("../netlify/lib/report-shared.mjs");

const perf = (clicks, impressions, conversions = 0) => ({ adPerf: { syncedAt: "2026-12-01T00:00:00Z", totals: { clicks, impressions, conversions, spend30d: 600 } } });
// 1. What the numbers say.
ok("🔴 people click but don't ask: the page", R.landingNumbers(perf(200, 8000), 2).hint === "page");
ok("few people click at all: the ads, not the page", R.landingNumbers(perf(15, 5000), 2).hint === "ads");
ok("a page turning 8% of clicks into leads is fine", R.landingNumbers(perf(200, 8000), 16).hint === "fine");
ok("🔴 too few clicks is never blamed on the page", R.landingNumbers(perf(30, 1000), 0).hint === "too-early");
ok("🔴 leads the ad platform counted (calls) count too, so a phone page is not called broken", R.landingNumbers(perf(200, 8000, 14), 1).hint === "fine");

// 2. The page as a visitor gets it, rendered for real.
const cl = { id: "c1", name: "Desert Gloss", niche: "Auto Detailing", leadToken: "lt", landingSlug: "dg", contractStatus: "active", callTrackingNumber: "(480) 555-0199",
  campaignSetup: { mainOffer: "Free ceramic quote" }, reviews: "Great work. - Ana\nCame same day. - Bo", leadsLog: [], ...perf(200, 8000),
  landingPage: { published: true, headline: "Showroom shine at your door", ctaText: "Get My Free Quote", layout: "split", bullets: ["Comes to you: water on board"] } };
const look = await landingLook(cl);
ok("🔴 the review reads the live page: headline, phone, form, reviews", look && look.facts.headline === "Showroom shine at your door" && look.facts.phone && look.facts.form && look.facts.reviews === 2 && look.facts.fields >= 2, JSON.stringify(look && { ...look.facts, excerpt: undefined }));
ok("…and the words a visitor reads", look && /Showroom shine at your door/.test(look.facts.excerpt) && !/<|\{/.test(look.facts.excerpt.slice(0, 200)));
ok("the block it hands the model says what the numbers point to, plainly", look && /Clicks that became a lead: 0\.0% \(0 leads from 200 clicks\)/.test(look.block) && /the PAGE is the likely problem/.test(look.block) && /Free ceramic quote/.test(look.block));
ok("BoldLine's own account and a client with no page get no page review", (await landingLook({ ...cl, internal: true })) === null && (await landingLook({ ...cl, landingPage: {} })) === null);
ok("an unpublished page is said to be unpublished, never judged", /not published yet/.test(R.landingBlock(R.landingNumbers(cl), { published: false })));

// 3. The briefing.
const PKG = { name: "Growth System", platform: "Google", optimizationFreq: "weekly" };
const data = buildDataBlock(cl, PKG);
const plain = buildOwnerPrompt(cl, "weekly", data).system;
const withPage = buildOwnerPrompt(cl, "weekly", { ...data, landing: look.block }).system;
ok("🔴 the owner briefing gets the page and writes a Landing Page section with a verdict", /\*\*Landing Page\*\*/.test(withPage) && /Verdict: PAGE/.test(withPage) && withPage.includes(look.block) && withPage.indexOf("**Landing Page**") < withPage.indexOf("**What's Next**"));
ok("without a page, the briefing is exactly as it was", !/Landing Page/.test(plain));
ok("🔴 the CLIENT's report never says their page is the problem", !/Landing Page|Verdict/.test(buildClientPrompt(cl, "weekly", { ...data, landing: look.block }).system));
ok("no long dashes in what the model is shown about the page", !/[—–]/.test(R.LANDING_SECTION) && !/[—–]/.test(look.block.replace(look.facts.excerpt, "")));

// 4. Reading the verdict back.
const brief = "**Account Snapshot**\nActive.\n\n**Landing Page**\nVerdict: PAGE\nThe headline talks about shine but the ads sell a ceramic quote.\n- Lead with the ceramic quote.\n\n**What's Next**\nKeep going.";
ok("🔴 the verdict is read back", R.verdictOf(brief) === "page" && R.verdictOf("Verdict: **TOO EARLY**") === "too-early" && R.verdictOf("Verdict: BOTH") === "both");
ok("if the model leaves the line out, the numbers decide", R.verdictOf("**Landing Page**\nLooks ok.", "page") === "page");
ok("just the Landing Page section is lifted out for the alert", /ceramic quote/.test(R.landingSection(brief)) && !/Keep going|Active\./.test(R.landingSection(brief)));
ok("only PAGE or BOTH raise the alarm", R.pageIsTheProblem("page") && R.pageIsTheProblem("both") && !R.pageIsTheProblem("ads") && !R.pageIsTheProblem("fine") && !R.pageIsTheProblem("too-early"));

// 5. The send and the OS.
const S = src("netlify/lib/report-shared.mjs");
ok("🔴 Bryson is alerted only when the page is judged the problem, and it says nothing changed on its own", /if \(pageIsTheProblem\(verdict\)\) \{[\s\S]{0,300}dispatchAlert\(\{[\s\S]{0,900}Nothing was changed automatically/.test(S));
ok("the verdict is saved on the client for the OS", /nextData\.landingReview = \{ at: now, verdict, note, clicks: n\.clicks, leads: n\.leads, ctr: n\.ctr, rate: n\.rate \}/.test(S));
ok("a test run never alerts or saves", S.indexOf("if (testMode) return { id: row.id, test: true") < S.indexOf("nextData.landingReview ="));
const H = src("index.html");
ok("🔴 the OS shows it at the top of the client's Landing Page tab, only while it needs him", /function LandingReviewNote\(\{client\}\)\{[\s\S]{0,200}r\.verdict==="page"\|\|r\.verdict==="both"[\s\S]{0,120}21\*864e5/.test(H) && /<Label>Landing Page<\/Label>[\s\S]{0,400}<LandingReviewNote client=\{client\}\/>/.test(H));

if (fails.length) { console.log(`✕ ${fails.length} failed, ${pass} passed`); fails.forEach((f) => console.log("  ✕ " + f)); process.exit(1); }
console.log(`✓ verify-landing-review: ${pass} checks passed`);
