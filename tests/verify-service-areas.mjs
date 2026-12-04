// Every service area, every time (Bryson, 2026-12-04: "make sure when listing the service areas that all of them are
// always included. in this its missing apache junction"). Run: node tests/verify-service-areas.mjs
import { readFileSync } from "node:fs";
let pass = 0; const fails = [];
const ok = (what, cond, detail = "") => { if (cond) pass++; else fails.push(`${what}${detail ? " — " + detail : ""}`); };
const src = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const A = await import("../netlify/lib/service-areas.mjs");
const { renderLandingPage } = await import("../netlify/functions/landing.mjs");
const { renderSite } = await import("../netlify/lib/site-render.mjs");

const P = A.areaList("Gilbert, Mesa, Chandler, Tempe, Apache Junction AZ and surrounding areas");
ok("the list is read the way people type it", JSON.stringify(P) === JSON.stringify(["Gilbert", "Mesa", "Chandler", "Tempe", "Apache Junction"]), JSON.stringify(P));
ok("states, zips and 'Gilbert, AZ' pairs are not towns", JSON.stringify(A.areaList("Gilbert, AZ; Mesa, Arizona 85201 / Queen Creek")) === JSON.stringify(["Gilbert", "Mesa", "Queen Creek"]));
ok("🔴 the real line: Apache Junction is added", A.completeAreas("Serving Gilbert, Mesa, Chandler & Tempe", P) === "Serving Gilbert, Mesa, Chandler, Tempe & Apache Junction");
ok("a list written with 'and' gets 'and'", A.completeAreas("Proudly serving Mesa and Tempe since 2010", P) === "Proudly serving Gilbert, Mesa, Chandler, Tempe and Apache Junction since 2010");
ok("a full list is left alone", A.completeAreas("Gilbert, Mesa, Chandler, Tempe and Apache Junction", P) === "Gilbert, Mesa, Chandler, Tempe and Apache Junction");
ok("one town named is not a list, and is left alone", A.completeAreas("Based in Gilbert", P) === "Based in Gilbert");
ok("two towns that are not a list are left alone", A.completeAreas("From Mesa to Tempe, we come to you", P) === "From Mesa to Tempe, we come to you");

const cl = (o = {}) => ({ id: "c1", name: "Springbok Wellness", niche: "Chiropractor", leadToken: "lt", landingSlug: "sb", campaignSetup: { serviceArea: "Gilbert, Mesa, Chandler, Tempe, Apache Junction" },
  landingPage: { headline: "Feel better", subheadline: "Care in Mesa and Gilbert", layout: "split", bullets: ["Serving Gilbert, Mesa, Chandler & Tempe: close to home", "Gentle care"], faqs: [{ q: "Where are you?", a: "We see patients from Tempe, Mesa and Gilbert." }] },
  website: { content: { hero: { sub: "Care for Mesa and Tempe families." }, faqs: [{ q: "Where?", a: "Chandler and Gilbert." }] } }, ...o });
const words = (h) => h.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<style[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&");
const lp = words(renderLandingPage(cl()));
ok("🔴 landing page: the benefit, the subheadline and the FAQ all name every town", /Serving Gilbert, Mesa, Chandler, Tempe & Apache Junction/.test(lp) && /Care in Gilbert, Mesa, Chandler, Tempe and Apache Junction/.test(lp) && /from Gilbert, Mesa, Chandler, Tempe and Apache Junction\./.test(lp));
const site = words(renderSite(cl(), "home", { base: "https://x/site/x", theme: "aurora" })) + words(renderSite(cl(), "contact", { base: "https://x/site/x", theme: "aurora" }));
ok("🔴 website: AI lines name every town, and the service area is never cut off mid-list", /Care for Gilbert, Mesa, Chandler, Tempe and Apache Junction families/.test(site) && !/Mesa, Chandler, Tempe(?!,| and| &)/.test(site.replace(/Gilbert, Mesa, Chandler, Tempe(,| and| &) Apache Junction/g, "")));
const long = cl({ campaignSetup: { serviceArea: Array.from({ length: 14 }, (_, i) => `Townname${i}`).join(", ") } });
ok("a long list is no longer chopped at 120 letters", /Townname13/.test(words(renderSite(long, "contact", { base: "https://x/site/x", theme: "aurora" }))));
ok("🔴 both AI writers are told to name every place or none", /\$\{AREA_RULE\}/.test(src("netlify/functions/generate-landing.mjs")) && /\$\{AREA_RULE\}/.test(src("netlify/functions/site-build-background.mjs")) && !/[—–]/.test(A.AREA_RULE));

if (fails.length) { console.log(`✕ ${fails.length} failed, ${pass} passed`); fails.forEach((f) => console.log("  ✕ " + f)); process.exit(1); }
console.log(`✓ verify-service-areas: ${pass} checks passed`);
