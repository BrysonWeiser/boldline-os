// "Request an edit" in the client portal (Bryson, 2026-12-07: "a section where they can tell me what edit they want with
// the options for basic ones like changing hours or photos etc to being able to press other and describe what they want
// and then they press request edit and I get a notification"). What has to stay true:
//  1. Every client has it, with only the kinds their plan has (no website changes for an ads-only client).
//  2. Hours and contact details start from what the site says now; only what actually changed is sent.
//  3. Photos must be theirs (in their library) to travel with a request.
//  4. The server checks it, caps it, saves it, THEN alerts Bryson, with the kind in the alert.
//  5. In the OS he sees the kind, the photos, and can apply new hours or contact details in one tap; marking done goes
//     through the server and the list is server-owned, so an open OS screen can never erase a new request.
//  6. In a real browser at phone and laptop widths: pick Hours, send, and the right thing is posted; no sideways scroll.
// Run: node tests/verify-edit-requests.mjs
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

process.env.ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY || "test";
const ROOT = join(fileURLToPath(new URL(".", import.meta.url)), "..");
const src = (f) => readFileSync(join(ROOT, f), "utf8");
const UI = src("index.html");
let pass = 0; const fails = [];
const ok = (what, cond, detail = "") => { if (cond) pass++; else fails.push(`${what}${detail ? " — " + detail : ""}`); };
const E = await import("../netlify/lib/edit-requests.mjs");
const { editHas } = await import("../netlify/lib/portal-website.mjs");
const DASH = /[‒–—―]/, EMOJI = /\p{Extended_Pictographic}/u;

// 1. Kinds
const ids = (has) => E.kindsFor(has).map((k) => k.id).join();
ok("🔴 a website client gets hours, photos, services, contact, reviews, wording and something else", ids({ website: true }) === "hours,photos,services,contact,reviews,wording,other");
ok("🔴 an ads-only client gets landing page and ads, and no website changes", ids({ landing: true, ads: true }) === "hours,photos,contact,landing,ads,other");
ok("an ads client buying a website gets all of them", ids({ website: true, landing: true, ads: true }) === E.EDIT_KINDS.map((k) => k.id).join());
ok("the website-only package has no ads or landing page kinds", !editHas({ packageId: "w-site" }).ads && !editHas({ packageId: "w-site" }).landing && editHas({ packageId: "g-launch" }).ads);
ok("🔴 every word the client reads: no dashes, no emojis", E.EDIT_KINDS.every((k) => !DASH.test(k.label + k.title + k.ask) && !EMOJI.test(k.label + k.title + k.ask)));

// 2 and 3. The request
const CL = { name: "Springbok", businessPhone: "(480) 558-0474", businessAddress: "1 Main St", email: "a@b.co", website: { hours: "Mon to Fri 9am to 5pm", publicEmail: "hi@springbok.com" },
  mediaLibrary: [{ path: "c1/photo/1.jpg", url: "https://s.example/1.jpg", category: "photo" }] };
const W = { website: true };
{
  const r = E.cleanRequest({ kind: "hours", hours: "Mon to Thu 9am to 5pm; Fri 9am to 1pm", text: "Starting next week" }, CL, W);
  ok("🔴 new hours travel with the request", r.item && r.item.hours === "Mon to Thu 9am to 5pm; Fri 9am to 1pm" && r.item.kindLabel === "Change my hours" && r.item.status === "open");
  ok("the same hours with nothing else is not a request", !!E.cleanRequest({ kind: "hours", hours: "Mon to Fri 9am to 5pm" }, CL, W).error);
  const c = E.cleanRequest({ kind: "contact", contact: { phone: "(480) 558-0474", email: "new@springbok.com", address: "1 Main St" } }, CL, W);
  ok("🔴 contact: only what actually changed is sent", JSON.stringify(c.item.contact) === JSON.stringify({ email: "new@springbok.com" }));
  ok("a bad email is caught before it reaches Bryson", /email doesn't look right/.test(E.cleanRequest({ kind: "contact", contact: { email: "nope" } }, CL, W).error));
  ok("🔴 photos must be in their library", E.cleanRequest({ kind: "photos", photos: ["c1/photo/1.jpg"], text: "Swap the hero" }, CL, W).item.photos[0].url === "https://s.example/1.jpg"
    && !!E.cleanRequest({ kind: "photos", photos: ["someone-else/photo/9.jpg"] }, CL, W).error);
  ok("🔴 an ads-only client can't send a website change", !!E.cleanRequest({ kind: "wording", text: "x" }, CL, { ads: true, landing: true }).error);
  ok("something else needs words", !!E.cleanRequest({ kind: "other", text: "  " }, CL, W).error && E.cleanRequest({ kind: "other", text: "Add a holiday banner" }, CL, W).item.kind === "other");
  ok("long text is capped", E.cleanRequest({ kind: "other", text: "x".repeat(5000) }, CL, W).item.text.length === 1000);
  ok("the summary says what it is in plain words", /^Change my hours: new hours: Mon to Thu/.test(r.summary) && !DASH.test(r.summary));
  const done = E.requestDone({ websiteRequests: [r.item] }, r.item.id, "New hours applied", new Date("2026-12-07T22:00:00Z"));
  ok("marking done records when and what was applied", done.websiteRequests[0].status === "done" && done.websiteRequests[0].applied === "New hours applied" && !!E.requestDone({ websiteRequests: [] }, "x").error);
}

// 4. The server
const PS = src("netlify/functions/portal.mjs");
const req = PS.slice(PS.indexOf("if (body.websiteRequest"), PS.indexOf("// Approval decision from the portal"));
ok("🔴 checked by the same rules, capped at 10 open, saved before Bryson is alerted", /cleanRequest\(body\.websiteRequest, cur, editHas\(cur\)\)/.test(req) && />= 10\)/.test(req)
  && req.indexOf(".update({ data: next") < req.indexOf("dispatchAlert(") && /if \(ue\) return/.test(req));
ok("🔴 the alert names the client and the kind, with the photo links", /title: `\$\{who\} requested an edit: \$\{r\.item\.kindLabel\}`/.test(req) && /r\.item\.photos\.map\(\(p\) => p\.url\)/.test(req));
ok("and it goes in their activity log", /note: `Edit requested in the portal\. \$\{r\.summary/.test(req));

// 5. The OS
ok("🔴 the request list is server-owned (an OS save never erases a new one)", /SERVER_OWNED_KEYS=\[[^\]]*"websiteRequests"/.test(UI));
const RC = UI.slice(UI.indexOf("function WebsiteRequestsCard("), UI.indexOf("// The blog (add-on):"));
ok("🔴 marking done goes through the server", /osSiteCall\(\{action:"request-done",clientId:client\.id,requestId:r\.id,applied\}\)/.test(RC) && /requestDone\(row\.data/.test(src("netlify/functions/site.mjs")));
ok("🔴 Apply it puts new hours, phone, address and email on the site", /patch\.website=\{\.\.\.w,hours:r\.hours\}/.test(RC) && /patch\.businessPhone=c\.phone/.test(RC) && /patch\.businessAddress=c\.address/.test(RC) && /publicEmail:c\.email/.test(RC));
ok("it shows the kind, the photos and what the site says now", /r\.kindLabel\|\|"Change"/.test(RC) && /r\.photos\.map\(p=><a key=\{p\.path\}/.test(RC) && /site says:/.test(RC));
ok("🔴 ads-only clients' requests show on their Overview (they have no Website tab)", /\{!hasWebsiteOS\(client\)&&<WebsiteRequestsCard client=\{client\} onUpdate=\{onUpdate\}\/>\}/.test(UI));
ok("and website clients' requests show before the site is built too", (UI.match(/<WebsiteRequestsCard client=\{client\} onUpdate=\{onUpdate\}\/>/g) || []).length >= 3);

// 6. In a real browser
const { _internal } = await import("../netlify/functions/portal.mjs");
const T = { price: 1500, plan: "half", care: 99 };
const paid = { paidAt: "2026-10-01T00:00:00Z", amount: 750 };
const webCl = { id: "c1", name: "Springbok", packageId: "w-site", landingSlug: "sb", portalToken: "tok", email: "a@b.co", businessPhone: "(480) 558-0474", website: { content: {}, published: true, previewKey: "K", hours: "Mon to Fri 9am to 5pm" },
  websiteDeal: { agreement: { status: "completed", envelopeId: "e", terms: T }, invoices: { deposit: paid, final: paid }, launchedAt: "2026-10-02T00:00:00Z" } };
const adsCl = { id: "a1", name: "Ads Co", packageId: "g-launch", portalToken: "tok", email: "x@y.z" };
const webHTML = _internal.makePortalHTML(webCl, null, null, { siteUrl: "https://x.example/site/sb/", stats: null, posts: [] });
const adsHTML = _internal.makePortalHTML(adsCl, _internal.findPkg("g-launch"), null);
ok("there is exactly one Request an edit card on each kind of portal", (webHTML.match(/id="web-req-card"/g) || []).length === 1 && (adsHTML.match(/id="web-req-card"/g) || []).length === 1);
const { chromium } = createRequire(import.meta.url)("playwright");
const b = await chromium.launch();
for (const [tag, html, tab] of [["website client", webHTML, "website"], ["ads client", adsHTML, "status"]]) {
  for (const w of [390, 1280]) {
    const p = await b.newPage({ viewport: { width: w, height: 900 } });
    const errs = []; p.on("pageerror", (e) => errs.push(e.message));
    let posted = null;
    await p.route("https://portal.test/", (r) => r.fulfill({ contentType: "text/html", body: html }));
    await p.route(/\.netlify\/functions\/portal/, (r) => { if (r.request().method() === "POST") posted = JSON.parse(r.request().postData()); r.fulfill({ contentType: "application/json", body: '{"ok":true}' }); });
    await p.route(/^https:\/\/(?!portal\.test)/, (r) => r.fulfill({ status: 204, body: "" }));
    await p.goto("https://portal.test/");
    const inTab = await p.evaluate((t) => !!document.querySelector(`#t-${t} #web-req-card`), tab);
    ok(`🔴 ${tag} @${w}: the card is on their ${tab === "website" ? "Website" : "Status"} tab`, inTab);
    await p.evaluate((t) => { const b = [...document.querySelectorAll(".nb")].find((x) => (x.getAttribute("onclick") || "").includes(`'${t}'`)); if (b) b.click(); }, tab);
    await p.click('.er-k[data-k="hours"]');
    const pre = await p.inputValue("#er-hours");
    if (tag === "website client") ok(`🔴 ${tag} @${w}: Hours starts from what the site says now`, pre === "Mon to Fri 9am to 5pm", pre);
    await p.fill("#er-hours", "Mon to Thu 9am to 5pm");
    await p.fill("#web-req", "From January");
    await p.click("#er-send");
    await p.waitForFunction(() => /Got it/.test(document.getElementById("web-req-msg").textContent), null, { timeout: 5000 }).catch(() => {});
    ok(`🔴 ${tag} @${w}: Request edit posts the kind, the hours and the note`, posted && posted.websiteRequest && posted.websiteRequest.kind === "hours" && posted.websiteRequest.hours === "Mon to Thu 9am to 5pm" && posted.websiteRequest.text === "From January", JSON.stringify(posted));
    await p.click('.er-k[data-k="other"]');
    const visible = await p.evaluate(() => [...document.querySelectorAll(".er-box")].filter((x) => x.style.display !== "none").length);
    ok(`${tag} @${w}: Something else is just a description`, visible === 0);
    const side = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    const spill = await p.evaluate(() => { const c = document.getElementById("web-req-card").getBoundingClientRect(); return [...document.querySelectorAll(".er-k")].some((k) => { const r = k.getBoundingClientRect(); return r.right > c.right + 1 || r.height > 44; }); });
    ok(`${tag} @${w}: nothing scrolls sideways, every option fits on one line`, side <= 0 && !spill, `side ${side}`);
    ok(`${tag} @${w}: no script errors`, errs.length === 0, errs.join(" | "));
    await p.close();
  }
}
await b.close();

if (fails.length) { console.log(`✕ ${fails.length} failed, ${pass} passed`); fails.forEach((f) => console.log("  ✕ " + f)); process.exit(1); }
console.log(`✓ verify-edit-requests: ${pass} checks passed`);
