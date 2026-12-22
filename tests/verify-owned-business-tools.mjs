// Tools for Bryson's own businesses, 2026-12-22 ("i need a way to choose if i only want a website or to run ads with a
// landing page etc.", "set which images are what", "send pictrues or video examples of what i want for the booking
// system on the webistes"). KB owned-business-runs, booking-examples. What has to stay true:
//  1. Each business picks website only / ads + landing page / both; tabs and steps that don't apply step aside; an
//     existing website is never hidden; ads-only still gets "How customers book" (on the Assets tab).
//  2. Each booking package can carry one of the business's own photos on its card, https only, on every page.
//  3. Booking examples (pictures and videos) go to the business's private store; the AI describes pictures only.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
process.env.ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY || "test";
const ROOT = join(fileURLToPath(new URL(".", import.meta.url)), "..");
const src = (f) => readFileSync(join(ROOT, f), "utf8");
const UI = src("index.html");
let pass = 0; const fails = [];
const ok = (what, cond, detail = "") => { if (cond) pass++; else fails.push(`${what}${detail ? " — " + detail : ""}`); };

// ── 1. What it runs ── (the OS helpers, run for real)
const grab = (start, end) => { const i = UI.indexOf(start); const j = UI.indexOf(end, i); if (i < 0 || j < 0) throw new Error("missing " + start); return UI.slice(i, j); };
const helpers = new Function(`${grab("const isOwned = (c) =>", "\n", 0)}\n${grab("const BIZ_RUNS =", "\n")}\n${grab("const bizRuns =", "\n")}\nreturn { isOwned, bizRuns, BIZ_RUNS };`)();
const own = (o = {}) => ({ internal: true, owned: true, name: "Covet Detailing", ...o });
ok("a business with nothing set runs both (how every business worked before)", helpers.bizRuns(own()) === "both");
ok("website only and ads only are read", helpers.bizRuns(own({ runs: "website" })) === "website" && helpers.bizRuns(own({ runs: "ads" })) === "ads");
ok("🔴 a client is never affected", helpers.bizRuns({ runs: "website" }) === "both");
ok("three choices with plain names", helpers.BIZ_RUNS.map((x) => x[1]).join("|") === "Website + ads|Website only|Ads + landing page");
ok("website only drops the ads tabs", /bizRuns\(client\)==="website"&&\["campaign","package","research","reports"\]\.includes\(k\)/.test(UI));
ok("🔴 ads only drops the Website tab ONLY when no website was built there", /bizRuns\(client\)==="ads"&&k==="website"&&!\(client\.website&&typeof client\.website==="object"&&client\.website\.content\)/.test(UI));
ok("🔴 ads only still gets How customers book, on the Assets tab", /tab==="portal"&&bizRuns\(client\)==="ads"&&!TABS\.some\(\(\[k\]\)=>k==="website"\)&&<BookingCard/.test(UI));
ok("the progress steps follow it", /\.filter\(s => bizRuns\(b\)==="website" \? s\.k==="site" : bizRuns\(b\)==="ads" \? s\.k!=="site" : true\)/.test(UI));
ok("the choice is on the Overview and when adding a business", /isOwned\(client\)&&<BizRunsCard/.test(UI) && /<Label>What it runs<\/Label>\s*<BizRunsTiles value=\{form\.runs\}/.test(UI));
ok("a new business keeps the choice", /runs: \["website","ads"\]\.includes\(f\.runs\) \? f\.runs : "both"/.test(UI));

// ── 2. A photo on each package ──
const B = await import("../netlify/lib/booking.mjs");
const W = await import("../netlify/lib/booking-widget.mjs");
const PH = "https://x.supabase.co/storage/v1/object/public/media/a/full.jpg";
const cl = (photo) => ({ name: "Covet", leadToken: "T", booking: { on: true, packages: [{ id: "a", name: "Full Detail", price: "$199", minutes: 180, photo }] } });
ok("an https photo is kept", B.bookingConfig(cl(PH)).packages[0].photo === PH);
ok("🔴 anything else is dropped (no relative or scripted address reaches the page)", B.bookingConfig(cl("javascript:alert(1)")).packages[0].photo === "" && B.bookingConfig(cl("/img/a.jpg")).packages[0].photo === "");
ok("the card shows it", W.bookingWidgetHTML(cl(PH)).includes(`<img class="bk-pi" src="${PH}"`) && /bk-p bk-hasp/.test(W.bookingWidgetHTML(cl(PH))));
ok("no photo: the card is exactly as before", !W.bookingWidgetHTML(cl("")).includes("bk-pi") && !W.bookingWidgetHTML(cl("")).includes("bk-hasp"));
ok("the photo is sized for any number of cards (cover, fixed ratio), text pinned to the top", /\.bk-pi\{[^}]*aspect-ratio:16\/10[^}]*object-fit:cover/.test(W.BOOKING_WIDGET_CSS) && /\.bk-p\{align-content:start\}/.test(W.BOOKING_WIDGET_CSS));
ok("the OS picks it from the business's own photos and saves it", /const bkPhotos = \(client\.mediaLibrary\|\|\[\]\)\.filter\(m=>leIsPhoto\(m\)&&bkHttps\(m\.url\)\)/.test(UI) && /photo:bkHttps\(p\.photo\)\?String\(p\.photo\)\.trim\(\):""/.test(UI));

// ── 3. Booking examples ──
const OF = src("netlify/functions/owner-files.mjs");
const { ownPath, BOOKING_STUDY_PROMPT } = await import("../netlify/functions/owner-files.mjs");
ok("the private store takes a booking folder", /body\.folder === "booking" \? "booking"/.test(OF) && ownPath("abc", "abc/booking/1-a.png"));
ok("🔴 never another business's files", !ownPath("abc", "xyz/booking/1-a.png") && !ownPath("abc", "abc/booking/../../xyz/files/a"));
ok("the AI reads pictures only, and says so for videos", /study-booking/.test(OF) && /The AI can read pictures, not videos/.test(OF));
ok("🔴 the prompt carries no dashes (a model mirrors its prompt) and the answer is cleaned of them", !/[\u2014\u2013]/.test(BOOKING_STUDY_PROMPT) && /replace\(\/\[\\u2014\\u2013\]\/g, ","\)/.test(OF));
ok("the OS card is on the booking setup, for his own businesses", /isOwned\(client\)&&<BookingExamples/.test(UI) && /Examples of what you want/.test(UI));
ok("pictures and videos both upload", /accept="image\/\*,video\/\*"/.test(UI) && /ofUpload\(cur\.current,g,"booking"\)/.test(UI));
ok("Copy for Claude hands over the whole brief", /Copy for Claude/.test(UI) && /Booking page examples for \$\{client\.name\}/.test(UI));

if (fails.length) { console.log(`✕ ${fails.length} failed, ${pass} passed`); for (const f of fails) console.log("  ✕ " + f); process.exit(1); }
console.log(`✓ verify-owned-business-tools: ${pass} checks passed`);
