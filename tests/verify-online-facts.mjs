// What's already online, filled in for him (Bryson, 2026-12-07: "for the website clients ... I want everything we can
// take from what's already online such as hours reviews etc to be taken already with an easy ability for me to be able
// to edit them"). What has to stay true:
//  1. Google's hours become one short line a person would write, with no dashes.
//  2. Only real 4 and 5 star reviews with words, credited by first name and initial.
//  3. It finds THEIR listing (phone, then website, then a clear name match) and never guesses.
//  4. It only fills gaps: nothing he or the client typed is ever overwritten, reviews are added, never replaced.
//  5. The server only looks up; the OS applies it to its own copy, once per client on its own, and he can edit it in place.
// Run: node tests/verify-online-facts.mjs
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

process.env.ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY || "test";
const ROOT = join(fileURLToPath(new URL(".", import.meta.url)), "..");
const src = (f) => readFileSync(join(ROOT, f), "utf8");
const UI = src("index.html");
let pass = 0; const fails = [];
const ok = (what, cond, detail = "") => { if (cond) pass++; else fails.push(`${what}${detail ? " — " + detail : ""}`); };
const F = await import("../netlify/lib/online-facts.mjs");
const DASH = /[‒–—―]/;

// 1. Hours
const SPRING = ["Monday: 9:00 AM – 12:00 PM, 3:00 – 6:00 PM", "Tuesday: 11:00 AM – 6:00 PM", "Wednesday: 9:00 AM – 12:00 PM, 3:00 – 6:00 PM", "Thursday: 11:00 AM – 6:00 PM", "Friday: 9:00 AM – 12:00 PM", "Saturday: Closed", "Sunday: Closed"];
const h1 = F.hoursText(SPRING);
ok("🔴 split days read like a person wrote them", h1 === "Mon, Wed 9am to 12pm and 3pm to 6pm; Tue, Thu 11am to 6pm; Fri 9am to 12pm; Sat, Sun closed", h1);
ok("🔴 no dashes in the hours (Google writes them with dashes)", !DASH.test(h1));
const h2 = F.hoursText(["Monday: 8:00 AM – 5:30 PM", "Tuesday: 8:00 AM – 5:30 PM", "Wednesday: 8:00 AM – 5:30 PM", "Thursday: 8:00 AM – 5:30 PM", "Friday: 8:00 AM – 5:30 PM", "Saturday: Open 24 hours", "Sunday: Closed"]);
ok("a working week becomes Mon to Fri, half hours kept", h2 === "Mon to Fri 8am to 5:30pm; Sat open 24 hours; Sun closed", h2);
ok("no hours from Google means no hours, not an empty line", F.hoursText([]) === "" && F.hoursText(undefined) === "");
ok("the website shows hours up to 300 characters (split days run long)", /cl\.websiteIntake\.hours\), 300\)/.test(src("netlify/lib/site-render.mjs")));

// 2. Reviews
const RAW = [
  { rating: 5, text: { text: "Dr. Gibb fixed my back in two visits — amazing care and super friendly staff." }, authorAttribution: { displayName: "Maria Lopez" } },
  { rating: 3, text: { text: "It was fine, a bit of a wait in the lobby though, honestly." }, authorAttribution: { displayName: "Tom Reed" } },
  { rating: 5, text: { text: "Great!" }, authorAttribution: { displayName: "Sam" } },
  { rating: 4, originalText: { text: "Really helpful with my neck pain.\nWould recommend to anyone." }, authorAttribution: { displayName: "jo ann smith" } },
];
const rv = F.reviewsFrom(RAW);
ok("🔴 only 4 and 5 star reviews with real words", rv.length === 2 && rv.every((r) => r.stars >= 4), JSON.stringify(rv));
ok("credited by first name and initial", rv[0].name === "Maria L." && rv[1].name === "Jo S.");
ok("🔴 no dashes, no line breaks, marked as from Google", rv.every((r) => !DASH.test(r.text) && !/\n/.test(r.text) && r.source === "Google"), JSON.stringify(rv.map((r) => r.text)));

// 3. Finding their listing
const P = (id, name, phone, site) => ({ id, displayName: { text: name }, nationalPhoneNumber: phone, websiteUri: site });
const CL = { name: "Springbok Wellness, LLC", businessPhone: "(480) 558-0474", brand: { website: "https://springbokwellness.com" } };
ok("🔴 the same phone wins over the first result", F.pickPlace([P("a", "Springbok Spa", "(602) 111-2222", ""), P("b", "Springbok Chiropractic", "(480) 558-0474", "")], CL).id === "b");
ok("then the same website", F.pickPlace([P("a", "Other", "", "https://x.com"), P("b", "Springbok", "", "https://www.springbokwellness.com/")], { ...CL, businessPhone: "" }).id === "b");
ok("then a clear name match", F.pickPlace([P("a", "Desert Spa", "", ""), P("b", "Springbok Wellness", "", "")], { name: "Springbok Wellness" }).id === "b");
ok("🔴 never a guess: an unrelated business is not them", F.pickPlace([P("a", "Desert Spa", "", ""), P("b", "Gilbert Chiropractic", "", "")], { name: "Springbok Wellness" }) === null);

const fakeFetch = (calls) => async (url, init) => { calls.push({ url, init });
  if (/searchText/.test(url)) return { ok: true, json: async () => ({ places: [P("p1", "Unrelated Spa", "(602) 000-0000", ""), P("p2", "Springbok Wellness", "(480) 558-0474", "")] }) };
  return { ok: true, json: async () => ({ id: "p2", displayName: { text: "Springbok Wellness" }, formattedAddress: "123 Main St, Gilbert, AZ 85234", nationalPhoneNumber: "(480) 558-0474",
    regularOpeningHours: { weekdayDescriptions: SPRING }, rating: 4.9, userRatingCount: 37, reviews: RAW, googleMapsUri: "https://maps.google.com/?cid=1" }) }; };
{
  const calls = [];
  const g = await F.googleListing(CL, { fetchImpl: fakeFetch(calls), key: "k" });
  ok("🔴 their Google listing: hours, rating, reviews, phone, address, both links", g.ok && g.hours === h1 && g.place.rating === 4.9 && g.place.count === 37 && g.reviews.length === 2
    && g.place.address.includes("Gilbert") && g.place.mapsUrl.startsWith("https://") && g.place.writeUrl === "https://search.google.com/local/writereview?placeid=p2", JSON.stringify(g));
  ok("it reads the matching listing's details, not the first result's", /places\/p2/.test(calls[1].url) && calls[1].init.headers["X-Goog-FieldMask"].includes("regularOpeningHours"));
  const off = await F.googleListing(CL, { fetchImpl: fakeFetch([]), key: "" });
  ok("no Places key: says so plainly, nothing breaks", !off.ok && /switched on/.test(off.why));
}

// Services from their website
{
  const site = async (url) => ({ ok: true, status: 200, headers: { get: () => null }, text: async () => (/services/.test(url) ? "<h2>Adjustments $49</h2><p>Massage – 60 min</p>" : '<a href="/services">Our services</a><script>var x=1</script>') });
  let prompt = "";
  const ai = { messages: { create: async (o) => { prompt = o.messages[0].content; return { content: [{ type: "text", text: '{"services":[{"name":"Adjustment","price":"$49"},{"name":"Massage — 60 min","price":""}]}' }] }; } } };
  const sv = await F.websiteServices("springbokwellness.com", { fetchImpl: site, anthropic: ai });
  ok("🔴 services come off their website (and its services page), with prices where shown", sv.length === 2 && sv[0].price === "$49" && /SERVICES PAGE/.test(prompt) && !/var x=1/.test(prompt), JSON.stringify(sv));
  ok("no dashes in the services either", sv.every((x) => !DASH.test(x.name)) && F.servicesText(sv) === "Adjustment, $49\nMassage, 60 min");
  ok("the AI is told not to invent anything, and never to write a dash", /Don't invent anything/.test(F.SERVICES_PROMPT) && /Never use a dash/.test(F.SERVICES_PROMPT) && !DASH.test(F.SERVICES_PROMPT));
  ok("garbage back from the AI is an empty list, never a crash", F.parseServices("sorry").length === 0);
}

// 4. Only the gaps
{
  const g = await F.googleListing(CL, { fetchImpl: fakeFetch([]), key: "k" });
  const facts = { google: g, services: [{ name: "Adjustment", price: "$49" }], site: "https://springbokwellness.com" };
  const empty = { name: "Springbok", website: {} };
  const a = F.onlinePatch(empty, facts, "2026-12-07T21:00:00Z");
  ok("🔴 an empty record gets hours, reviews, both links, phone, address and services", a.patch.website.hours === h1 && a.patch.website.reviews.length === 2 && a.patch.website.googleListingUrl && a.patch.googleReviewUrl
    && a.patch.businessPhone === "(480) 558-0474" && a.patch.businessAddress && a.patch.services === "Adjustment, $49", JSON.stringify(a.patch));
  ok("and a record of what was taken from where", a.patch.onlineFacts.found && a.patch.onlineFacts.rating === 4.9 && a.patch.onlineFacts.filled.includes("hours") && a.patch.onlineFacts.filled.some((f) => /2 Google reviews/.test(f)));
  const typed = { name: "Springbok", businessPhone: "(480) 999-0000", businessAddress: "Their own words", services: "What they typed", googleReviewUrl: "https://g.page/r/own",
    website: { hours: "By appointment", googleListingUrl: "https://maps.google.com/own", reviews: [{ name: "Maria L.", text: rv[0].text, stars: 5 }, { name: "Kim", text: "Typed by Bryson", stars: 5 }] } };
  const b = F.onlinePatch(typed, facts);
  ok("🔴 nothing he or the client typed is overwritten", !("businessPhone" in b.patch) && !("businessAddress" in b.patch) && !("services" in b.patch) && !("googleReviewUrl" in b.patch)
    && !(b.patch.website && ("hours" in b.patch.website || "googleListingUrl" in b.patch.website)), JSON.stringify(b.patch));
  ok("🔴 reviews are added alongside his, never replacing them, never twice", b.patch.website.reviews.length === 3 && b.patch.website.reviews[1].text === "Typed by Bryson" && b.filled.some((f) => /1 Google review$/.test(f)));
  const full = { website: { reviews: Array.from({ length: 12 }, (_, k) => ({ name: "N" + k, text: "Lovely place to visit, great care " + k, stars: 5 })) } };
  ok("never more than 12 reviews", !(F.onlinePatch(full, facts).patch.website || {}).reviews);
  const miss = F.onlinePatch(empty, { google: { ok: false, why: "Couldn't find their Google listing by name, phone or website." }, services: [] });
  ok("not found: says why, takes nothing", !miss.patch.website && miss.patch.onlineFacts.found === false && /Couldn't find/.test(miss.patch.onlineFacts.why));
}

// 5. Who does what
const SITE = src("netlify/functions/site.mjs");
const blk = SITE.slice(SITE.indexOf('body.action === "online-facts"'), SITE.indexOf('body.action === "request-done"'));
ok("🔴 the server only looks up and hands back a patch (it never writes the record)", blk.length > 200 && /lookupOnline\(base\)/.test(blk) && /onlinePatch\(base, facts\)/.test(blk) && !/\.update\(/.test(blk));
ok("it is owner only (behind the same sign-in check as every OS action)", SITE.indexOf("if (!(await owner(req, supabase)))") < SITE.indexOf('body.action === "online-facts"'));
const card = UI.slice(UI.indexOf("function WebsiteNeedsCard("), UI.indexOf("function SiteDomainCard("));
ok("🔴 the OS fills each client once on its own, and he can check again", /wnOnlineTried\.add\(client\.id\); fill\(\);/.test(card) && /!client\.onlineFacts&&!wnOnlineTried\.has\(client\.id\)/.test(card) && /\{of\?"Check again":"Look now"\}/.test(card));
ok("🔴 the OS applies the patch to its own copy (website merged, never replaced)", /onUpdate&&onUpdate\(\{\.\.\.client,\.\.\.p,website:\{\.\.\.\(client\.website\|\|\{\}\),\.\.\.\(p\.website\|\|\{\}\)\}\}\)/.test(card));
ok("🔴 hours and services are editable right there; any review can be taken off", /hours:\{val:wv\.hours/.test(card) && /services:\{val:client\.services/.test(card) && /Take this review off the site/.test(card));
ok("🔴 every item he can type has + Add when empty and Edit when filled (services, different, area, hours, contact)", ["services:{val:client.services", "different:{val:bv0.differentiator", "area:{val:cs0.serviceArea", "hours:{val:wv.hours", "contact:{val:"].every((k) => card.includes(k)) && /\+ Add \{i\.id==="contact"\?"them":"it"\} yourself/.test(card));
ok("🔴 he can add a review by hand right there (name, words, stars), max 12", /\+ Add a review/.test(card) && /reviews:\[\.\.\.revs,\{name:nr\.name\.trim\(\),text:nr\.text\.trim\(\),stars:nr\.stars\}\]\.slice\(0,12\)/.test(card));
ok("🔴 the card's state is all declared before it can return early (no hook after the return)", card.indexOf("const [nr,setNr]=useState(null)") < card.indexOf("if(!shown) return null;"));
ok("it says plainly when services couldn't be read", /Their website doesn't list services clearly/.test(card) && /They have no website to read services from/.test(card));
ok("it says where it came from and the rating", /From what's online\./.test(card) && /stars<\/b> from \{of\.count\} reviews/.test(card));
ok("the card gets onUpdate on both Website tab layouts", (UI.match(/<WebsiteNeedsCard client=\{client\} onUpdate=\{onUpdate\}\/>/g) || []).length === 2);

if (fails.length) { console.log(`✕ ${fails.length} failed, ${pass} passed`); fails.forEach((f) => console.log("  ✕ " + f)); process.exit(1); }
console.log(`✓ verify-online-facts: ${pass} checks passed`);
