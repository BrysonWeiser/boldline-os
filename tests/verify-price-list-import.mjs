// Price list file into booking packages (Bryson, 2026-12-25: "for the prices/packages section i want to be able to
// upload a file with everything in it") and the dashboard "send right away" note. KB website-booking-intake, booking-sync.
import { readFileSync } from "node:fs";
let pass = 0, fail = 0;
const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("  ✗ " + name + (info !== undefined ? "  " + JSON.stringify(info) : "")); } };
const P = await import("../netlify/lib/package-read.mjs");

// ── Reading the AI's answer ──
{
  const r = P.parsePackages('Here you go:\n{"packages":[{"name":"Full Detail","price":"$199","minutes":175,"desc":"Inside and out — hand wash, wax 🚗"},'
    + '{"name":"full detail","price":"$1","minutes":0,"desc":""},{"name":"","price":"$5"},{"name":"Interior Only","price":"From $129","minutes":"2 hours","desc":"Sedan $129 - SUV $149"}],'
    + '"addons":["Pet hair removal $30",""]}');
  ok("finds the real packages, drops repeats and blanks", r.packages.length === 2 && r.packages[0].name === "Full Detail" && r.packages[1].name === "Interior Only", r.packages);
  ok("🔴 no em dash or emoji reaches a customer", !/[\u2013\u2014]/.test(JSON.stringify(r)) && !/\p{Extended_Pictographic}/u.test(JSON.stringify(r)), r.packages[0].desc);
  ok("a spaced hyphen goes too", !/ - /.test(r.packages[1].desc), r.packages[1].desc);
  ok("minutes snap to the choices the OS offers", r.packages[0].minutes === 180, r.packages[0].minutes);
  ok("unknown time stays 0 (the OS fills a default)", r.packages[1].minutes === 0);
  ok("extras are kept apart, not made into packages", r.addons.length === 1 && /Pet hair/.test(r.addons[0].name));
  ok("junk answer gives nothing, never throws", P.parsePackages("sorry").packages.length === 0);
  const many = { packages: Array.from({ length: 30 }, (_, i) => ({ name: "P" + i, price: "$" + i })) };
  ok("capped so the booking page stays usable", P.parsePackages(JSON.stringify(many)).packages.length === P.MAX_FOUND);
  ok("prompt never invents and bans dashes", /Never invent a price/.test(P.PACKAGE_READ_PROMPT) && /dash/.test(P.PACKAGE_READ_PROMPT) && !/[\u2013\u2014]/.test(P.PACKAGE_READ_PROMPT));
}

// ── Add-ons and groups sorted the way the file sorts them (Bryson, 2026-12-26) ──
{
  const r = P.parsePackages(JSON.stringify({ packages: [{ name: "Full Detail", price: "$199", group: "Exterior" }, { name: "Monthly Wash Club", price: "$49/mo", plan: true, group: "Memberships" }, { name: "Pet Hair Removal", price: "$30" }],
    addons: [{ name: "Pet Hair Removal", price: "$30", minutes: 25, for: ["Full Detail"] }, "Engine bay $40"], notes: ["50% deposit to hold your spot"] }));
  ok("🔴 an add-on is never also a package", !r.packages.some((p) => /Pet Hair/.test(p.name)) && r.addons.some((a) => /Pet Hair/.test(a.name)), r);
  ok("the file's groups are kept", r.packages[0].group === "Exterior" && r.packages[1].group === "Memberships");
  ok("a membership is marked as one", r.packages[1].plan === true && r.packages[0].plan === false);
  ok("add-on time snaps to 15 minutes, limits kept", r.addons[0].minutes === 30 && r.addons[0].for[0] === "Full Detail");
  ok("a plain text add-on still counts", r.addons[1].name === "Engine bay $40");
  ok("other things in the file are kept as notes, not booked", r.notes.length === 1 && /deposit/.test(r.notes[0]));
  ok("the prompt says add-ons are never packages", /Never put an add-on in packages/.test(P.PACKAGE_READ_PROMPT) && /group/.test(P.PACKAGE_READ_PROMPT));
}

// ── Add-ons on the booking itself ──
{
  const B = await import("../netlify/lib/booking.mjs");
  const W = await import("../netlify/lib/booking-widget.mjs");
  const S = await import("../netlify/lib/booking-sync.mjs");
  const now = Date.parse("2027-01-04T15:00:00Z");
  const cl = { name: "Covet", leadToken: "T", intake: { how: "book" }, booking: { on: true, leadHours: 0, buffer: 0, tz: "America/Phoenix", hours: [null, [480, 1020], [480, 1020], [480, 1020], [480, 1020], [480, 1020], null],
    packages: [{ id: "a", name: "Full Detail", price: "$199", minutes: 480, group: "Exterior" }, { id: "b", name: "Interior Only", price: "$129", minutes: 120, group: "Interior" }],
    addons: [{ id: "x", name: "Pet hair", price: "$30", minutes: 60, only: ["a"] }, { id: "y", name: "Engine bay", price: "$40", minutes: 0, only: [] }, { id: "z", name: "Ghost", only: ["gone"] }] } };
  const cfg = B.bookingConfig(cl);
  ok("add-ons are read, a limit to a deleted package is dropped", cfg.addons.length === 3 && cfg.addons[2].only.length === 0);
  ok("packages keep their group", cfg.packages[0].group === "Exterior");
  ok("only add-ons that work with the package are taken", B.pickAddons(cfg, cfg.packages[1], ["x", "y"]).map((a) => a.id).join() === "y");
  const fin = { ...cl, booking: { ...cl.booking, finishBy: true } };
  const plain = B.bookingDays(fin, "a", now)[1].slots.length, longer = B.bookingDays(fin, "a", now, "x")[1].slots.length;
  ok("🔴 with \"Jobs must be finished by then\", an add-on's time is added, so only long enough times show", plain === 3 && longer === 1, [plain, longer]);
  {
    const d = B.bookingDays(cl, "a", now)[1], ymd = d.date;
    const job = { id: "j", status: "booked", start: d.slots[d.slots.length - 1].start, end: new Date(Date.parse(d.slots[d.slots.length - 1].start) + 60 * 60000).toISOString() };
    const withJob = { ...cl, bookings: [job] };
    const p0 = B.bookingDays(withJob, "a", now)[1].slots.length, p1 = B.bookingDays(withJob, "a", now, "x")[1].slots.length;
    ok("🔴 by default (hours are start times) an add-on's time still keeps a job off the next booking", ymd && p1 < p0, [p0, p1]);
  }
  const day = B.bookingDays(cl, "b", now)[1];
  const m = B.makeBooking(cl, { packageId: "b", addons: ["y", "x"], start: day.slots[0].start, name: "Ana", phone: "4805550100", address: "1 Main" }, now, "id1");
  ok("the booking carries its add-ons", m.booking && m.booking.addons.length === 1 && m.booking.addons[0].name === "Engine bay", m.error);
  ok("the lead says which add-ons", /Add-ons: Engine bay \(\$40\)/.test(m.lead.message));
  ok("the confirmation email lists them", /Engine bay/.test(B.bookingConfirmEmail(cl, m.booking).html));
  ok("the dashboard gets them", S.syncPayload(cl, m.booking, "booking.created").booking.addons[0].name === "Engine bay");
  const html = W.bookingWidgetHTML(cl);
  ok("the booking page groups packages under their headings", /<h3 class="bk-g">Exterior<\/h3>/.test(html) && /<h3 class="bk-g">Interior<\/h3>/.test(html));
  ok("the booking page has an add-on section, not add-on packages", /id="bka"/.test(html) && (html.match(/class="bk-p[ "]/g) || []).length === 2);
  ok("the booking script is valid and sends add-ons", (() => { try { new Function(W.bookingWidgetJS(cl)); return true; } catch { return false; } })() && /addons:BS\.add/.test(W.bookingWidgetJS(cl)));
  ok("the shipped script carries no comments", !/(^|[^:'"])\/\/ /.test(W.bookingWidgetJS(cl)));
  const pub = B.publicBooking(cl);
  ok("the website may know the add-ons", pub.addons.length === 3);
}

// ── Reading a file (fake storage + fake AI) ──
{
  const db = { storage: { from: () => ({ getPublicUrl: (p) => ({ data: { publicUrl: "https://files.example/" + p } }) }) } };
  let sent = null;
  const anthropic = { messages: { create: async (req) => { sent = req; return { content: [{ type: "text", text: '{"packages":[{"name":"Basic Wash","price":"$59","minutes":60,"desc":"Outside only"}]}' }] }; } } };
  const r = await P.readPackagesFile(db, "c1", { path: "c1/price-list/1-menu.pdf", type: "application/pdf" }, { anthropic });
  ok("a PDF is read into packages", r.ok && r.packages[0].name === "Basic Wash", r);
  ok("the PDF goes to the AI as a document", sent && sent.messages[0].content[0].type === "document");
  const t = await P.readPackagesFile(db, "c1", { text: "Basic Wash $59" }, { anthropic });
  ok("a CSV or pasted text is read too", t.ok && sent.messages[0].content[0].type === "text" && /Basic Wash \$59/.test(sent.messages[0].content[0].text));
  ok("🔴 another business's file is refused", (await P.readPackagesFile(db, "c1", { path: "c2/price-list/x.pdf", type: "application/pdf" }, { anthropic })).status === 400);
  ok("🔴 a path outside the price-list folder is refused", (await P.readPackagesFile(db, "c1", { path: "c1/brand-file/../x.pdf", type: "application/pdf" }, { anthropic })).status === 400);
  ok("a Word file is turned away with how to fix it", /PDF or CSV/.test((await P.readPackagesFile(db, "c1", { path: "c1/price-list/x.docx", type: "application/msword" }, { anthropic })).error || ""));
  const none = { messages: { create: async () => ({ content: [{ type: "text", text: '{"packages":[]}' }] }) } };
  ok("nothing found says so plainly", /No packages/.test((await P.readPackagesFile(db, "c1", { text: "hello" }, { anthropic: none })).error || ""));
  const down = { messages: { create: async () => { throw new Error("down"); } } };
  ok("AI down says try again, never crashes", /Try again/.test((await P.readPackagesFile(db, "c1", { text: "x" }, { anthropic: down })).error || ""));
}

// ── Wiring ──
{
  const fn = readFileSync(new URL("../netlify/functions/biz-email.mjs", import.meta.url), "utf8");
  ok("the server reads price lists for any business (signed in)", /action === "read-packages"/.test(fn) && /body\.action !== "read-packages"/.test(fn));
  const ui = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  ok("the Packages section has the upload", /<PriceListImport client=\{client\}/.test(ui) && /Upload a price list/.test(ui));
  ok("🔴 nothing is added until he presses Add (then Save)", /onClick=\{\(\)=>add\(false\)\}/.test(ui) && /Replace every package and add-on you have now/.test(ui));
  ok("🔴 dashboard steps say send right away, not on a timer", /SEND RIGHT AWAY, NOT ON A TIMER/.test(ui) && !/or every few minutes\)/.test(ui));
  ok("a ready note to make an existing dashboard send right away", /const bsSendNowNote/.test(ui) && /Copy: make my dashboard send right away/.test(ui));
  ok("the status says website bookings already go instantly", /Website bookings go to your dashboard the moment someone books/.test(ui));
}

console.log(`${fail ? "✕" : "✓"} verify-price-list-import: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
