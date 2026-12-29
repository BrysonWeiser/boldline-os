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

// 🔴 Covet's footer, 2026-12-29: towns typed one per line read "Gilbert, Arizona Chandler, Arizona ...", and the towns sat
// in the business address box, so they were printed under Contact (and mapped on the Contact page).
{
  const towns = "Gilbert, Arizona\nChandler, Arizona\nTempe, Arizona\nMesa, Arizona\nApache Junction, Arizona\nQueen Creek, Arizona";
  ok("one town per line stays one town per line", A.areaList(towns).join("|") === "Gilbert|Chandler|Tempe|Mesa|Apache Junction|Queen Creek", A.areaList(towns));
  ok("...even squashed onto one line", A.areaList(towns.replace(/\n/g, " ")).join("|") === "Gilbert|Chandler|Tempe|Mesa|Apache Junction|Queen Creek");
  ok("real names that start with a state stay whole", A.areaList("Kansas City, Overland Park").join("|") === "Kansas City|Overland Park" && A.areaList("Virginia Beach, Norfolk, Virginia").join("|") === "Virginia Beach|Norfolk");
  const cov = { id: "c", name: "Covet Detailing", niche: "Auto Detailing", leadToken: "T", landingSlug: "covet", businessAddress: towns, campaignSetup: { serviceArea: towns }, website: { published: true, content: { hero: { headline: "Covet" } } } };
  for (const pg of ["home", "contact"]) {
    const h = renderSite(cov, pg, { base: "https://x/site/x", theme: "editorial" }), ft = h.slice(h.indexOf('<footer class="ft"'));
    ok(`${pg}: the towns read properly ("Serving Gilbert, Chandler ...")`, /Serving Gilbert, Chandler, Tempe, Mesa, Apache Junction and Queen Creek/.test(ft) && !/Arizona Chandler/.test(h));
    ok(`🔴 ${pg}: a list of towns is never shown as the address under Contact`, !/<h4>Contact<\/h4>[^]*?Gilbert/.test(ft.split("</div>").slice(0, 4).join("</div>")) && !h.includes('"address":'));
  }
  ok("🔴 the Contact page doesn't map a list of towns", !/class="map/.test(renderSite(cov, "contact", { base: "https://x/site/x", theme: "editorial" })));
  ok("a real street address still shows and maps", /class="map/.test(renderSite({ ...cov, businessAddress: "1234 Main St, Mesa, AZ 85201" }, "contact", { base: "https://x/site/x", theme: "editorial" })) && A.streetAddressOf({ businessAddress: "1234 Main St\nMesa, AZ" }) === "1234 Main St, Mesa, AZ");
  const hb = renderSite({ ...cov, booking: { on: true, packages: [{ id: "a", name: "Full detail", price: "$200", minutes: 120 }] } }, "home", { base: "https://x/site/x", theme: "editorial" });
  ok("with nothing to call or email, Contact offers booking online", /<h4>Contact<\/h4><a href="https:\/\/x\/site\/x\/book\/" data-page="book">Book online<\/a>/.test(hb));
}

if (fails.length) { console.log(`✕ ${fails.length} failed, ${pass} passed`); fails.forEach((f) => console.log("  ✕ " + f)); process.exit(1); }
console.log(`✓ verify-service-areas: ${pass} checks passed`);
