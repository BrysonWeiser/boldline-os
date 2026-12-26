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
  ok("extras are kept apart, not made into packages", r.addons.length === 1 && /Pet hair/.test(r.addons[0]));
  ok("junk answer gives nothing, never throws", P.parsePackages("sorry").packages.length === 0);
  const many = { packages: Array.from({ length: 30 }, (_, i) => ({ name: "P" + i, price: "$" + i })) };
  ok("capped so the booking page stays usable", P.parsePackages(JSON.stringify(many)).packages.length === P.MAX_FOUND);
  ok("prompt never invents and bans dashes", /Never invent a price/.test(P.PACKAGE_READ_PROMPT) && /dash/.test(P.PACKAGE_READ_PROMPT) && !/[\u2013\u2014]/.test(P.PACKAGE_READ_PROMPT));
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
  ok("🔴 nothing is added until he presses Add (then Save)", /onClick=\{\(\)=>add\(false\)\}/.test(ui) && /Replace every package you have now/.test(ui));
  ok("🔴 dashboard steps say send right away, not on a timer", /SEND RIGHT AWAY, NOT ON A TIMER/.test(ui) && !/or every few minutes\)/.test(ui));
  ok("a ready note to make an existing dashboard send right away", /const bsSendNowNote/.test(ui) && /Copy: make my dashboard send right away/.test(ui));
  ok("the status says website bookings already go instantly", /Website bookings go to your dashboard the moment someone books/.test(ui));
}

console.log(`${fail ? "✕" : "✓"} verify-price-list-import: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
