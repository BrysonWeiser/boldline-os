// Connecting a business's website booking to its OWN booking dashboard (Bryson, 2026-12-22: "connect that website
// booking system to my dashboard booking system that i already have made"). KB booking-sync. What has to stay true:
//  1. Every website booking (and cancel) is sent to the dashboard, signed so it can prove it came from us, and only to
//     an https address with a real key. A dashboard that is down never costs the booking (saved first) and the failure
//     is written on the booking so the OS can send it again. 4xx is not retried; 5xx and timeouts are, once.
//  2. The dashboard sends its own jobs back, signed the same way; the website never offers a time they hold (with the
//     same travel time), a replay or a wrong key is refused, and its echo of our own bookings is ignored.
//  3. The OS: the controls exist on the booking card, a cancel is passed on, the jobs are server-owned so an OS save
//     can't wipe them, and the setup steps handed to the dashboard's session never contain the key.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

process.env.ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY || "test";
const ROOT = join(fileURLToPath(new URL(".", import.meta.url)), "..");
const src = (f) => readFileSync(join(ROOT, f), "utf8");
const UI = src("index.html");
let pass = 0; const fails = [];
const ok = (what, cond, detail = "") => { if (cond) pass++; else fails.push(`${what}${detail ? " — " + detail : ""}`); };
const B = await import("../netlify/lib/booking.mjs");
const S = await import("../netlify/lib/booking-sync.mjs");

const KEY = "a".repeat(48);
const NOW = Date.parse("2026-10-08T04:00:00Z");   // Wednesday 9:00 PM Phoenix
const PKG = { id: "full", name: "Full Detail", price: "$199", minutes: 180 };
const base = (o = {}) => ({ id: "b", internal: true, owned: true, name: "Desert Gloss Detailing", leadToken: "TOKEN1", businessPhone: "(480) 555-0100",
  booking: { on: true, packages: [PKG] }, bookings: [], bookingSync: { url: "https://dash.example.com/api/bookings", secret: KEY }, ...o });
const slots = (cl, day) => (B.bookingDays(cl, "full", NOW).find((d) => d.date === day) || { slots: [] }).slots.map((s) => s.label);
const hdr = (h) => ({ get: (k) => h[Object.keys(h).find((x) => x.toLowerCase() === k.toLowerCase())] || null });

// ── 1. OUT ──
ok("an https address with a real key is a target", !!S.syncTarget(base()));
ok("🔴 an http address is never sent customer details", !S.syncTarget(base({ bookingSync: { url: "http://dash.example.com/x", secret: KEY } })));
ok("🔴 no key, or a short one, sends nothing (never unsigned)", !S.syncTarget(base({ bookingSync: { url: "https://dash.example.com/x" } })) && !S.syncTarget(base({ bookingSync: { url: "https://dash.example.com/x", secret: "short" } })));
ok("switched off sends nothing", !S.syncTarget(base({ bookingSync: { url: "https://dash.example.com/x", secret: KEY, on: false } })));

const made = B.makeBooking(base(), { packageId: "full", start: "2026-10-09T16:00:00.000Z", name: "Ana Ruiz", phone: "4805550199", email: "ana@example.com", address: "12 Main St" }, NOW, "bk1");
ok("a booking can be made to send", !!made.booking, made.error);
const p = S.syncPayload(base(), made.booking, "booking.created", NOW);
ok("the payload carries the booking id (their dedupe key), times, customer and package", p.booking.id === "bk1" && p.booking.start === "2026-10-09T16:00:00.000Z" && p.booking.name === "Ana Ruiz" && p.booking.packageName === "Full Detail" && p.booking.timezone === "America/Phoenix" && p.event === "booking.created");
ok("a cancel says cancelled", S.syncPayload(base(), made.booking, "booking.cancelled", NOW).booking.status === "cancelled");

let seen = [];
const fakeFetch = (statuses) => async (url, init) => { seen.push({ url, init }); const st = statuses.shift(); if (st === "throw") throw new Error("down"); return { ok: st >= 200 && st < 300, status: st }; };
seen = [];
let r = await S.sendBookingEvent(base(), made.booking, "booking.created", { fetchImpl: fakeFetch([200]), nowMs: NOW });
ok("a good send arrives once", r && r.ok && seen.length === 1 && seen[0].url === "https://dash.example.com/api/bookings");
const h = seen[0].init.headers, body = seen[0].init.body;
ok("🔴 signed: HMAC over timestamp.body, with the timestamp header", h["X-BoldLine-Signature"] === `sha256=${await S.hmacHex(`${h["X-BoldLine-Timestamp"]}.${body}`, KEY)}` && h["X-BoldLine-Event"] === "booking.created");
ok("and the dashboard's own check accepts it", (await S.verifySync(hdr(h), body, KEY, NOW)) === "");
seen = []; r = await S.sendBookingEvent(base(), made.booking, "booking.created", { fetchImpl: fakeFetch([503, 200]), nowMs: NOW });
ok("a 5xx gets one retry", r.ok && seen.length === 2);
seen = []; r = await S.sendBookingEvent(base(), made.booking, "booking.created", { fetchImpl: fakeFetch([401, 200]), nowMs: NOW });
ok("🔴 a 401 is not retried (it would only fail again) and says the key is wrong", !r.ok && seen.length === 1 && /key/.test(r.error));
seen = []; r = await S.sendBookingEvent(base(), made.booking, "booking.created", { fetchImpl: fakeFetch(["throw", "throw"]), nowMs: NOW });
ok("a dashboard that is down is a recorded failure, never a throw", r && !r.ok && seen.length === 2 && /reach/.test(r.error));
ok("nothing configured: nothing attempted", (await S.sendBookingEvent(base({ bookingSync: {} }), made.booking, "booking.created", { fetchImpl: fakeFetch([200]) })) === null);

const BOOK = src("netlify/functions/book.mjs");
ok("🔴 the booking is saved BEFORE it is sent on", BOOK.indexOf('from("clients").update({ data: next') < BOOK.indexOf('sendBookingEvent(next, made.booking, "booking.created")'));
ok("and the result is written on the booking after a fresh read", /const again = await load\(db, token\);/.test(BOOK) && /\{ \.\.\.b, sync \}/.test(BOOK));

// ── 2. IN ──
const inBody = JSON.stringify({ action: "replace", busy: [{ id: "job1", start: "2026-10-09T15:00:00Z", end: "2026-10-09T18:00:00Z" }] });
const inH = await S.signSync(inBody, KEY, NOW);
ok("a correctly signed request from the dashboard passes", (await S.verifySync(hdr(inH), inBody, KEY, NOW)) === "");
ok("🔴 a wrong key is refused", (await S.verifySync(hdr(await S.signSync(inBody, "b".repeat(48), NOW)), inBody, KEY, NOW)) !== "");
ok("🔴 a changed body is refused", (await S.verifySync(hdr(inH), inBody.replace("job1", "job2"), KEY, NOW)) !== "");
ok("🔴 a replay ten minutes later is refused", (await S.verifySync(hdr(inH), inBody, KEY, NOW + 600e3)) !== "");
ok("no key on the business: refused", (await S.verifySync(hdr(inH), inBody, "", NOW)) !== "");

const before = slots(base(), "2026-10-09");
const applied = S.applySync(base(), JSON.parse(inBody), NOW);
const withJobs = base({ externalBusy: applied.externalBusy });
const after = slots(withJobs, "2026-10-09");
ok("8 to 11 is open before the dashboard sends its job", before.includes("8:00 AM") && before.includes("10:00 AM"));
ok("🔴 a dashboard job (8 to 11 Phoenix) takes that time off the website, plus travel time", !after.includes("8:00 AM") && !after.includes("10:00 AM") && !after.includes("11:00 AM") && after.includes("11:30 AM"), after.join(","));
ok("🔴 and the server refuses a booking into it", !!B.makeBooking(withJobs, { packageId: "full", start: "2026-10-09T15:00:00.000Z", name: "X", phone: "1" }, NOW).taken);
ok("add updates by id", S.applySync(withJobs, { action: "add", busy: [{ id: "job1", start: "2026-10-10T15:00:00Z", end: "2026-10-10T16:00:00Z" }] }, NOW).externalBusy.length === 1);
ok("remove drops it", S.applySync(withJobs, { action: "remove", ids: ["job1"] }, NOW).externalBusy.length === 0);
ok("past jobs are dropped", S.applySync(base(), { action: "replace", busy: [{ id: "old", start: "2026-10-01T15:00:00Z", end: "2026-10-01T16:00:00Z" }] }, NOW).externalBusy.length === 0);
const withOwn = base({ bookings: [made.booking] });
ok("🔴 the dashboard echoing our own booking back is ignored", S.applySync(withOwn, { action: "replace", busy: [{ id: "bk1", start: made.booking.start, end: made.booking.end }] }, NOW).externalBusy.length === 0);
const cancelledOwn = { ...withOwn, bookings: [{ ...made.booking, status: "cancelled" }], externalBusy: [{ id: "bk1", start: made.booking.start, end: made.booking.end }] };
ok("🔴 and an echo already stored never keeps a cancelled booking's time held", slots(cancelledOwn, "2026-10-09").includes("9:00 AM"));
ok("cancel from the dashboard names only live website bookings", JSON.stringify(S.applySync(withOwn, { action: "cancel", ids: ["bk1", "nope"] }, NOW).cancelled) === '["bk1"]');
ok("an unknown action is refused", !!S.applySync(base(), { action: "wipe" }, NOW).error);

const FN = src("netlify/functions/booking-sync.mjs");
ok("🔴 the dashboard's request is checked BEFORE anything is read from its body", FN.indexOf("verifySync(req.headers, bodyText") < FN.indexOf("JSON.parse(bodyText"));
ok("the OS side needs Bryson signed in", /db\.auth\.getUser\(jwt\)/.test(FN));
ok("🔴 the OS resend never writes the record (it could undo a cancel)", !/op === "send"[\s\S]*?from\("clients"\)\.update/.test(FN.slice(FN.indexOf('body.op === "send"'), FN.indexOf('Unknown request'))));
ok("reachable at /booking-sync", /from = "\/booking-sync"\s+to = "\/\.netlify\/functions\/booking-sync"/.test(src("netlify.toml")));

// ── 3. OS ──
ok("the booking card has the connection section", /<BookingSyncSection client=\{client\}/.test(UI) && /Connect your own booking dashboard/.test(UI));
ok("🔴 the dashboard's jobs are server-owned (an OS save can't wipe them)", /SERVER_OWNED_KEYS=\[[^\]]*"externalBusy"/.test(UI));
ok("a cancel in the OS is passed on", /onUpdate\(next\); pushToDashboard\(next,bk\.id,"booking\.cancelled"\)/.test(UI));
ok("a failed send shows and can be sent again", /Didn't reach your dashboard/.test(UI) && /Send to dashboard again/.test(UI));
const instr = UI.slice(UI.indexOf("const bsInstructions"), UI.indexOf("function BookingSyncSection"));
ok("🔴 the setup steps never include the key itself", !/secret|bookingSync\.secret|s0\.secret/.test(instr) && /BOLDLINE_BOOKING_KEY/.test(instr));
ok("the OS key is 48 random hex characters from the browser's secure random", /crypto\.getRandomValues\(new Uint8Array\(24\)\)/.test(UI));

if (fails.length) { console.log(`✕ ${fails.length} failed, ${pass} passed`); for (const f of fails) console.log("  ✕ " + f); process.exit(1); }
console.log(`✓ verify-booking-sync: ${pass} checks passed`);
