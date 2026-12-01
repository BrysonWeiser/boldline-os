// A page's words fit the business (Bryson, 2026-11-30, on a chiropractor's page saying "Get a fast, free quote": "make
// sure that what's said on the websites and landing pages makes sense for the business"). Run:
// node tests/verify-page-voice.mjs
import { readFileSync } from "node:fs";
let pass = 0; const fails = [];
const ok = (what, cond, detail = "") => { if (cond) pass++; else fails.push(`${what}${detail ? " — " + detail : ""}`); };
const { renderLandingPage } = await import("../netlify/functions/landing.mjs");
const words = (h) => h.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<style[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, "\n");
const page = (o) => words(renderLandingPage({ id: "c1", name: "Springbok Wellness", niche: "Chiropractor", leadToken: "lt", landingSlug: "sb", businessPhone: "(480) 555-0100", callTrackingNumber: "(480) 555-0199", ...o, landingPage: { headline: "Chiropractic care in Gilbert", ...(o.landingPage || {}) } }));

for (const ways of ["phone", "both", "form"]) {
  const w = page({ contactWays: ways });
  ok(`🔴 health practice (${ways}): never a quote or estimate`, !/\b(quote|estimate)s?\b/i.test(w), (w.match(/.*\b(quote|estimate).*/i) || [""])[0]);
  ok(`health practice (${ways}): the steps lead to a first visit`, /set up your visit|Pick a time online/.test(w) && /Get a plan made for you/.test(w));
}
ok("health practice with a form: the button asks for an appointment", /Request an Appointment/.test(page({ contactWays: "both" })));
const old = page({ contactWays: "both", landingPage: { steps: ["Request your free quote", "We reach out fast", "Get it done right"], ctaText: "Get My Free Quote", readyList: ["We'll reach out fast with your free quote."] } });
ok("🔴 quote wording already saved on a health practice's page is swapped out", !/quote/i.test(old));
const own = page({ contactWays: "both", landingPage: { steps: ["Call or book online", "Same week visits", "Feel at home here"], ctaText: "Book Your First Visit" } });
ok("wording that already fits is left exactly as written", /Same week visits/.test(own) && /Book Your First Visit/.test(own));
const ph = words(renderLandingPage({ id: "c2", name: "Desert Gloss", niche: "Auto Detailing", leadToken: "lt", landingSlug: "dg", callTrackingNumber: "(480) 555-0199", contactWays: "phone", landingPage: { headline: "Shine", steps: ["Fill out the form", "Get a quote", "We detail it"] } }));
ok("🔴 phone only: no step or line mentions a form or a request", !/\bform\b|request|send us/i.test(ph) && /Give us a call/.test(ph));
const trade = words(renderLandingPage({ id: "c3", name: "Desert Gloss", niche: "Auto Detailing", leadToken: "lt", landingSlug: "dg2", landingPage: { headline: "Shine" } }));
ok("a trade with a form keeps its quote wording, which fits it", /Get a fast, free quote/.test(trade) && /Get My Free Quote/.test(trade));

// The AI writer is told the same rules, and is told how the page is reached.
const G = readFileSync(new URL("../netlify/functions/generate-landing.mjs", import.meta.url), "utf8");
ok("🔴 the AI is told a health practice never quotes", /THIS IS A HEALTH PRACTICE[^`]*never use those words/.test(G) && /\$\{voiceRules\}/.test(G));
ok("the AI is told a phone-only page has no form", /THIS PAGE HAS NO FORM/.test(G));
const S = readFileSync(new URL("../index.html", import.meta.url), "utf8"), A = readFileSync(new URL("../netlify/functions/client-autobuild.mjs", import.meta.url), "utf8");
ok("every place that asks the AI for a page says how the page is reached", (S.match(/contactWays:\(typeof osContactWays==="function"\?osContactWays\(client\)\.mode:"both"\)/g) || []).length === 2 && /contactWays: contactWaysOf\(cl\)\.mode/.test(A));

if (fails.length) { console.log(`✕ ${fails.length} failed, ${pass} passed`); fails.forEach((f) => console.log("  ✕ " + f)); process.exit(1); }
console.log(`✓ verify-page-voice: ${pass} checks passed`);
