// Ads and landing pages go live without the client's approval; the client gets a copy. Money still needs their yes.
// Run: node tests/verify-live-copies.mjs
//
// Bryson, 2026-12-13: *"instead of sending ads and landing pages for approval we just send them copies because
// sending for approval makes no sense it just makes more work for the client when they are paying us to do that
// work they also don't know what they are looking at"*, then: *"just update it so all contracts new and renewals
// from now on have the new wording"*.
//
// Three things have to stay true together, and this suite pins all three:
//   1. 🔴 A SIGNED AGREEMENT NEVER CHANGES. Every client who signed before terms v10 was promised that nothing goes
//      live without their OK. They keep that, in the document AND in how the OS behaves, until they renew.
//   2. 🔴 MONEY STILL WAITS FOR THEM. The hard rule is that the client pays for every penny, so the client decides.
//      On v10 an ad goes live without asking only when it fits inside the monthly budget they signed (or a bigger
//      one they approved later). Past that, it waits, exactly as before.
//   3. The copy they get is written for a client: no emoji, no dashes, never asks them to "approve" or "review".
// KB live-copies.

import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const CS = require("../netlify/lib/contract-shared.cjs");
const { renderClientEmail } = await import("../netlify/lib/client-emails-shared.mjs");
const { EDIT_CARD_JS } = await import("../netlify/lib/edit-requests.mjs");
const os = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const portalSrc = readFileSync(new URL("../netlify/functions/portal.mjs", import.meta.url), "utf8");
const editSrc = readFileSync(new URL("../netlify/lib/edit-requests.mjs", import.meta.url), "utf8");

let pass = 0; const fails = [];
const ok = (l, c, d) => c ? pass++ : fails.push(l + (d ? ` — ${d}` : ""));

const decl = (start, end) => {
  const i = os.indexOf(start);
  if (i < 0) throw new Error(`could not find ${start} in index.html`);
  return os.slice(i, os.indexOf(end, i) + end.length);
};

// ── The agreement, both copies (server and the OS mirror) ────────────────────
const browserContract = new Function([
  'var LOGO="";',
  decl("const ALL_FEATURES = [", "\n];"), decl("const PKG_FEATURES = {", "\n};"), decl("const PER_LEAD ", "};"),
  decl("const monthsLabel", "\n};"), decl("const resultWords = (cl)", "\n};"),
  decl("const TERMS_V2_FROM", "&& off.indexOf(fid) < 0);\n}"), decl("const makeContractHTML=", "\n};"),
].join("\n") + "\nreturn { makeContractHTML, termsVersionOf };")();
const PKG = { id: "g-growth", name: "Growth", price: 1200, setup: 500 };
const NEW = /do not need Client(?:'|&rsquo;)s approval before they go live/;
const OLD = /subject to Client(?:'|&rsquo;)s approval rights over ad copy and landing-page content/;
const SEBASTIAN = { id: "c1", name: "Stencil & Thread", contactName: "Sebastian", packageId: "g-growth",
  contractSigned: true, contractSignedAt: "2026-08-30T12:00:00Z", billingMonthly: 1200, contractTermMonths: 3 };
for (const [side, make] of [["server", (c) => CS.makeContractHTML(c, PKG, "")], ["OS", (c) => browserContract.makeContractHTML(c, PKG)]]) {
  const fresh = make({ id: "n1", name: "New Co", packageId: "g-growth", adBudget: "$2,000" });
  ok(`${side}: a new agreement says ads and landing pages need no approval`, NEW.test(fresh));
  ok(`${side}: and promises a copy plus a change within two business days`, /send Client a copy of each new ad and landing page/.test(fresh) && /within two \(2\) business days/.test(fresh));
  ok(`${side}: 🔴 and still holds spend to the Client Ad Budget`, /No advertising spend will be initiated or increased beyond the Client Ad Budget/.test(fresh));
  ok(`${side}: and limits ads to the Business Facts the client gave in writing`, /the "Business Facts"/.test(fresh) || /the &quot;Business Facts&quot;/.test(fresh) || /Business Facts/.test(fresh));
  ok(`${side}: the old approval promise is gone from a new agreement`, !OLD.test(fresh));
  const signed = make(SEBASTIAN);
  ok(`${side}: 🔴 the client who signed before v10 keeps the approval promise`, OLD.test(signed) && !NEW.test(signed));
  ok(`${side}: and their responsibilities still say approvals`, /withheld approvals/.test(signed));
  ok(`${side}: a v9 stamp keeps the old wording`, OLD.test(make({ id: "n2", name: "N", packageId: "g-growth", contractTermsVersion: 9 })));
  ok(`${side}: an envelope sent before the cutover keeps the old wording`, OLD.test(make({ id: "n3", name: "N", packageId: "g-growth", docusignSentAt: "2026-12-10T18:00:00Z" })));
  ok(`${side}: one sent after it gets the new wording`, NEW.test(make({ id: "n4", name: "N", packageId: "g-growth", docusignSentAt: "2026-12-15T18:00:00Z" })));
}
ok("the OS renews onto v10 or later", Number((os.match(/const CONTRACT_TERMS_VERSION = (\d+);/) || [])[1]) >= 10);
ok("server and OS agree on the current terms (v10 or later)", CS.TERMS_CURRENT >= 10 && browserContract.termsVersionOf({}) === CS.TERMS_CURRENT);
for (const [s, f] of [["2026-12-13T20:00:00Z", 9], ["2026-12-14T03:00:00Z", 10]]) {
  ok(`server and OS agree a send on ${s} is v${f}`, CS.termsVersionOf({ docusignSentAt: s }) === f && browserContract.termsVersionOf({ docusignSentAt: s }) === f);
}

// ── The gate, with the real budget helpers ───────────────────────────────────
const helpers = os.slice(os.indexOf("const liveCopies = (cl, what) =>"), os.indexOf("const sendLiveCopy = async"));
const gateSrc = os.slice(os.indexOf("const clientApprovalFor = (cl, campaignId) =>"), os.indexOf("\n// Deleting a campaign has to take its paperwork with it."));
const G = new Function("termsVersionOf", `${helpers}\n${gateSrc}\nreturn { liveCopies, signedBudget, liveDailyNow, withinSignedBudget, launchGate, launchGateWords };`)(CS.termsVersionOf);

const enable = (daily, id = "77") => ({ id: "a1", exec: { platform: "google", campaignId: id, kind: "enable_campaign", dailyBudget: daily } });
const raise = (now, next, id = "77") => ({ id: "a2", exec: { platform: "google", campaignId: id, kind: "set_daily_budget", currentDailyBudget: now, newDailyBudgetDollars: next } });
const V10 = (over = {}) => ({ id: "c9", name: "Acme Roofing", contractTermsVersion: 10, adBudget: "$1,500 a month", ...over });
const live = (daily, ids = []) => ({ syncedAt: "2026-12-10T00:00:00Z", totals: { liveDailyBudget: daily }, google: { list: ids.map((id) => ({ id, live: true })) } });

ok("a range counts as its lower end", G.signedBudget({ adBudget: "$1,500 to $2,000" }) === 1500);
ok("no budget typed means nothing is signed off", G.signedBudget({}) === 0);
ok("a bigger budget they approved later raises the limit", G.signedBudget({ adBudget: "$1,500", approvals: [{ kind: "budget", status: "approved", monthly: 2400 }] }) === 2400);
ok("an approval still waiting does not", G.signedBudget({ adBudget: "$1,500", approvals: [{ kind: "budget", status: "pending", monthly: 2400 }] }) === 1500);

ok("🔴 v10, inside the budget: goes live without asking", G.launchGate(V10(), enable(40)) === null);
{
  const g = G.launchGate(V10({ adPerf: live(30, ["5"]) }), enable(25));
  ok("🔴 v10, past the budget: it waits", !!g, "30 + 25 a day is about $1,672 a month against $1,500");
  ok("and the words name the budget in their agreement", g && /past the monthly budget|\$1,500/.test(G.launchGateWords(V10(), g)), g && G.launchGateWords(V10(), g));
}
ok("v10, past the budget but they approved the bigger budget for this campaign: goes", G.launchGate(V10({ adPerf: live(30), approvals: [{ kind: "campaign", campaignId: "77", status: "approved", monthly: 1700 }] }), enable(25)) === null);
{
  const g = G.launchGate(V10({ adPerf: live(30), approvals: [{ id: "old", kind: "campaign", campaignId: "77", status: "pending" }] }), enable(25));
  ok("🔴 an old look-at-it ask does not hold a launch past budget hostage (the client can no longer see it)", g && g.state === "over-budget" && g.approval === null);
}
ok("🔴 v10 with no budget on record: it waits", !!G.launchGate(V10({ adBudget: "" }), enable(10)));
ok("a launch since the last sync counts against the budget",
  !!G.launchGate(V10({ adPerf: live(20), recentLaunches: [{ campaignId: "88", daily: 20, at: "2026-12-12T00:00:00Z" }] }), enable(10)),
  "20 live + 20 just launched + 10 is $1,520 a month");
ok("but not once the sync already counts it",
  G.launchGate(V10({ adPerf: live(20, ["88"]), recentLaunches: [{ campaignId: "88", daily: 20, at: "2026-12-12T00:00:00Z" }] }), enable(10)) === null);
ok("a raise inside the budget goes through", G.launchGate(V10({ adPerf: live(30) }), raise(30, 45)) === null);
{
  const g = G.launchGate(V10({ adPerf: live(30) }), raise(30, 60));
  ok("🔴 a raise past the budget waits", !!g && g.state === "over-budget");
  ok("and says more spend needs their yes", g && /needs their yes/.test(G.launchGateWords(V10(), g)));
}
ok("their yes in the portal clears that raise",
  G.launchGate(V10({ adPerf: live(30), approvals: [{ kind: "budget", campaignId: "77", daily: 60, status: "approved" }] }), raise(30, 60)) === null);
ok("but a yes to a smaller raise does not clear a bigger one",
  !!G.launchGate(V10({ adPerf: live(30), approvals: [{ kind: "budget", campaignId: "77", daily: 50, status: "approved" }] }), raise(30, 60)));
ok("a cut is always his call", G.launchGate(V10({ adPerf: live(30) }), raise(30, 10)) === null);

// Old terms: exactly as before.
// Bryson, 2026-12-14: "just make that live for everyone". A client signed on earlier terms gets copies too (the signed
// document itself is never edited); one who would rather keep approving is marked keepApprovals and keeps the old flow.
ok("🔴 a client signed before v10 now gets copies inside their budget too", G.launchGate({ ...SEBASTIAN, adBudget: "$5,000" }, enable(5)) === null);
ok("🔴 and is still held past their budget", !!G.launchGate({ ...SEBASTIAN, adBudget: "$100" }, raise(10, 90)));
ok("🔴 a client who asked to keep approving is still asked, even well inside their budget", !!G.launchGate({ ...SEBASTIAN, keepApprovals: true, adBudget: "$5,000" }, enable(5)));
ok("and their raises are not held by the budget rule", G.launchGate({ ...SEBASTIAN, keepApprovals: true, adBudget: "$100" }, raise(10, 90)) === null);
ok("the house account is never asked", G.launchGate({ internal: true, adBudget: "" }, enable(500)) === null);

// ── Where the OS builds and launches ─────────────────────────────────────────
const gCard = os.slice(os.indexOf('platform:"google",campaignId:gcid,title:"Approve a bigger ad budget"') - 1200, os.indexOf('platform:"google",campaignId:gcid,title:"Approve a bigger ad budget"') + 1600);
ok("the Google build skips the approval on v10 inside the budget", /liveCopies\(client,"ads"\)&&withinSignedBudget\(client,gDly\)/.test(gCard), gCard.slice(0, 400));
ok("the Meta build does too", /liveCopies\(client,"ads"\)&&withinSignedBudget\(client,mDly\)/.test(os));
ok("a past-the-budget ask records the monthly amount it asks for", (os.match(/,monthly:Math\.round\(\(liveDailyNow\(client\)\+[gm]Dly\)\*30\.4\)\}/g) || []).length === 2);
ok("launching on v10 emails the client the copy", /if\(copyIt\) sendLiveCopy\(cl,\{what:"ads"/.test(os) && /const copyIt=ex\.kind==="enable_campaign"&&liveCopies\(cl,"ads"\)/.test(os));
ok("the launch is counted before the next sync", /recentLaunches:\[grew,\.\.\.\(cl\.recentLaunches\|\|\[\]\)\]\.slice\(0,20\)/.test(os));
ok("he can ask for a bigger budget from the queue", /const askBudgetRaise = \(cl, action\) =>/.test(os) && /kind:"budget"/.test(os) && /onClick=\{\(\)=>askBudgetRaise\(cl,action\)\}/.test(os));
ok("the ask never tells the client their ads are doing well (it may be for any reason)", !/doing well enough that we'd like/.test(os));

// ── The landing page ─────────────────────────────────────────────────────────
ok("putting a v10 page live emails a copy", /if \(goingLive && liveCopies\(client, "landing"\)\)/.test(os) && /sendLiveCopy\(cl0, \{ what:"landing"/.test(os));
ok("once per version of the page, not every time it is switched on", /if \(auto && lp\.copyKey === key\) return cl0;/.test(os));
ok("v10 clients see no Send for approval button", /client\.landingPage&&client\.landingPage\.headline&&!client\.internal&&!liveCopies\(client,"landing"\)&&\(/.test(os));

// ── The email ────────────────────────────────────────────────────────────────
const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F000}-\u{1F2FF}]/u;
const cases = [
  { what: "ads", platform: "google", businessName: "Acme Roofing", contactName: "Sam Lee", dailyBudget: 40, portalUrl: "https://x.test/portal?token=t",
    ads: { groups: [{ name: "Roof repair", headlines: ["Roof Repair Today", "Free Quotes", "Licensed Crew"], description: "Fast fixes for leaks." }] } },
  { what: "ads", platform: "meta", businessName: "Acme", portalUrl: "https://x.test/portal?token=t", ads: { headline: "Book a roof check", primaryText: "We fix leaks fast." } },
  { what: "landing", businessName: "Acme", url: "https://acme.test/", portalUrl: "https://x.test/portal?token=t" },
  { what: "landing" },
];
for (const c of cases) {
  const r = renderClientEmail("live_copy", c);
  const text = r.html.replace(/<style[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, " ");
  const tag = `${c.what}/${c.platform || "-"}`;
  ok(`${tag}: no emoji`, !EMOJI.test(r.subject + text));
  ok(`${tag}: no dashes`, !/[–—]/.test(r.subject + text));
  ok(`${tag}: 🔴 never asks them to approve or review`, !/approv|review/i.test(r.subject + text), text.match(/.{30}(approv|review).{30}/i)?.[0]);
  ok(`${tag}: says what went live`, /is live|are live/.test(r.subject));
  ok(`${tag}: gives them a way to ask for a change`, c.portalUrl ? new RegExp(`#edit-${c.what === "ads" ? "ads" : "landing"}`).test(r.html) : /reply to this email/.test(text));
}
{
  const r = renderClientEmail("live_copy", cases[0]);
  ok("the Google copy shows their headlines", /Roof Repair Today/.test(r.html) && /Fast fixes for leaks/.test(r.html));
  ok("and the daily spend, inside their budget", /\$40 a day/.test(r.html));
  ok("Meta says Facebook and Instagram", /Facebook and Instagram/.test(renderClientEmail("live_copy", cases[1]).subject));
  ok("the ad text is escaped", !/<script>/.test(renderClientEmail("live_copy", { what: "ads", ads: { headline: "<script>x</script>" } }).html));
  ok("a non-https page link is dropped", !/javascript:/.test(renderClientEmail("live_copy", { what: "landing", url: "javascript:alert(1)" }).html));
}

// 🔴 Nothing else we send may still promise an approval step that no longer happens (Bryson 2026-12-14: "make sure that
// we didn't only change the contract wording but ... how our systems work in the os and client portals").
for (const t of ["welcome", "contract_signed"]) {
  const text = renderClientEmail(t, { contactName: "Sam", businessName: "Acme", portalUrl: "https://x.test/p" }).html.replace(/<[^>]+>/g, " ");
  ok(`${t} no longer promises they approve ads or pages first`, !/for your approval|approve everything|before anything goes live/i.test(text), text.match(/.{40}approv.{40}/i)?.[0]);
  ok(`${t} tells them they get a copy`, /copy/i.test(text));
}
{
  const how = readFileSync(new URL("../marketing-src/how.html", import.meta.url), "utf8");
  ok("the How it works page says they get a copy at launch", /we email you a copy of every ad and your page/.test(how));
  ok("the portal ties Your Information to what the ads say", /Your ads only say what\'s written here/.test(portalSrc));
}

// ── The portal ───────────────────────────────────────────────────────────────
ok("the portal uses the shared rule", /import \{ openAsks, reviewLine, reviewEmpty \} from "\.\.\/lib\/live-copies\.mjs"/.test(portalSrc) && /esc\(reviewLine\(cl\)\)/.test(portalSrc) && /esc\(reviewEmpty\(cl\)\)/.test(portalSrc) && /const approvals = openAsks\(cl\);/.test(portalSrc));
{
  const L = await import("../netlify/lib/live-copies.mjs");
  const OSL = new Function(`${helpers}\nreturn { liveCopies, isMoneyAsk, askRetired };`)();
  const asks = [{ kind: "campaign" }, { kind: "landing_page" }, { kind: "campaign", monthly: 900 }, { kind: "budget" }, { kind: "other" }, null];
  const people = [{}, { keepApprovals: true }, { internal: true }];
  let same = true;
  for (const p of people) for (const a of asks) if (L.askRetired(p, a) !== OSL.askRetired(p, a) || L.liveCopiesOf(p) !== OSL.liveCopies(p)) same = false;
  ok("🔴 the OS and the server agree on which asks are retired", same);
  ok("a look-at-your-ads ask is retired", L.askRetired({}, { kind: "campaign" }) && L.askRetired({}, { kind: "landing_page" }));
  ok("money is never retired", !L.askRetired({}, { kind: "budget" }) && !L.askRetired({}, { kind: "campaign", monthly: 900 }));
  ok("a hand-made ask is never retired", !L.askRetired({}, { kind: "other" }));
  ok("nothing is retired for a client who keeps approvals", !L.askRetired({ keepApprovals: true }, { kind: "campaign" }));
  ok("openAsks drops only retired ones", L.openAsks({ approvals: [{ id: 1, kind: "campaign" }, { id: 2, kind: "budget" }, { id: 3, kind: "other" }] }).map((a) => a.id).join() === "2,3");
}
{
  const aw = readFileSync(new URL("../netlify/functions/alerts-watch.mjs", import.meta.url), "utf8");
  ok("🔴 the watcher never nudges Bryson about a retired ask", /a && !askRetired\(cl, a\) && a\.status === "pending" && !a\.nudgedAt/.test(aw));
  ok("🔴 and never emails the client about one", /&& !askRetired\(cl, a\);/.test(aw));
  ok("the OS alerts skip retired asks", /a2&&a2\.status==="pending"&&!askRetired\(cl,a2\)/.test(os) && /filter\(ap=>!askRetired\(cl,ap\)\)/.test(os));
  ok("the OS approvals card hides them", /const approvals=\(client\.approvals\|\|\[\]\)\.filter\(a=>!askRetired\(client,a\)\);/.test(os));
  ok("every money ask records the monthly amount", /\}\), monthly: mo \}/.test(os) && /daily: next, monthly: mo \}/.test(os));
}
ok("the OS uses the same per-kind rule", /const liveCopies = \(cl, what\) => \{/.test(os) && /if \(what === "landing"\) return !cl\.approveLanding;/.test(os) && /if \(what === "ads"\) return !cl\.approveAds;/.test(os));
// ── The per-client switches (Bryson 2026-12-14: "Brendon wants to see the landing pages before they go live") ──
{
  const L = await import("../netlify/lib/live-copies.mjs");
  const OSL = new Function(`${helpers}\nreturn { liveCopies, askRetired };`)();
  const page = { kind: "landing_page" }, ad = { kind: "campaign" }, money = { kind: "campaign", monthly: 900 };
  const BREN = { approveLanding: true };
  ok("🔴 with the landing switch on, a page ask is NOT retired (the client sees it and is reminded)", !L.askRetired(BREN, page) && !OSL.askRetired(BREN, page));
  ok("but his ads still go out as copies", L.askRetired(BREN, ad) && OSL.askRetired(BREN, ad) && L.copiesFor(BREN, "ads"));
  ok("the ads switch alone does the opposite", !L.askRetired({ approveAds: true }, ad) && L.askRetired({ approveAds: true }, page));
  ok("the older both-at-once switch still means both", !L.askRetired({ keepApprovals: true }, page) && !L.askRetired({ keepApprovals: true }, ad));
  ok("money is never retired, whatever the switches", !L.askRetired({}, money) && !L.askRetired(BREN, money));
  let same = true;
  for (const p of [{}, BREN, { approveAds: true }, { approveLanding: true, approveAds: true }, { keepApprovals: true }, { internal: true }])
    for (const w of [undefined, "landing", "ads"]) if (L.copiesFor(p, w) !== OSL.liveCopies(p, w)) same = false;
  ok("🔴 the OS and the server agree for every switch combination", same);
  ok("the budget rule holds even when ads need approval", L.copiesFor({ approveAds: true }) === true);
  // The launch gate: ads switch on means the client approves the campaign itself, the old way.
  const g = G.launchGate({ ...V10(), approveAds: true }, enable(5));
  ok("🔴 with the ads switch on, a launch inside budget waits for the client", !!g && g.state === "never-asked");
  ok("with only the landing switch on, a launch inside budget does not", G.launchGate({ ...V10(), approveLanding: true }, enable(5)) === null);
  ok("a raise past budget is held even with the ads switch on", !!G.launchGate({ ...V10({ adPerf: live(30) }), approveAds: true }, raise(30, 60)));
  // What the client reads in their portal.
  ok("both on copies: only spend waits", /Anything that changes what you spend waits here/.test(L.reviewLine({})));
  ok("landing switch on: pages wait, ads are copies", /landing pages wait here for your OK/.test(L.reviewLine(BREN)) && /new ads we just send you a copy/i.test(L.reviewLine(BREN)));
  ok("ads switch on: ads wait, pages are copies", /new ads wait here for your OK/i.test(L.reviewLine({ approveAds: true })) && /landing pages we just send you a copy/.test(L.reviewLine({ approveAds: true })));
  ok("🔴 the old switch keeps \"Nothing goes live without your OK\"", /Nothing goes live without your OK\./.test(L.reviewLine({ keepApprovals: true })));
  for (const p of [{}, BREN, { approveAds: true }, { keepApprovals: true }]) ok(`review wording has no dashes (${JSON.stringify(p)})`, !/[–—]/.test(L.reviewLine(p) + L.reviewEmpty(p)));
  // The switch itself.
  ok("the switch exists, on the approvals card and the landing card", /function ApprovalSwitch\(\{client,onUpdate,what,compact\}\)/.test(os)
    && (os.match(/<ApprovalSwitch client=\{client\} onUpdate=\{onUpdate\} what="(landing|ads)"/g) || []).length === 3);
  ok("flipping it is logged", /now approves new \$\{thing\} before they go live/.test(os));
  ok("🔴 the approvals card no longer drops retired asks from the record when he adds or removes one",
    /approvals:\[item,\.\.\.\(client\.approvals\|\|\[\]\)\]/.test(os) && /approvals:\(client\.approvals\|\|\[\]\)\.filter\(a=>a&&a\.id!==id\)/.test(os));
}
ok("the edit card opens from #edit-<kind>", /function blEdHash\(\)/.test(editSrc) && /#edit-\(\[a-z\]\+\)/.test(editSrc));
// Run the deep link for real in a tiny fake page.
{
  const js = EDIT_CARD_JS;
  const mk = (k, tab) => ({ k, tab, cls: new Set(), attrs: { "data-k": k, "data-box": "", "data-ask": "ask " + k }, getAttribute(a) { return this.attrs[a] ?? null; }, classList: { toggle() {} }, scrollIntoView() { this.scrolled = true; } });
  const tabEl = { id: "t-status" };
  const chips = [mk("landing", tabEl), mk("ads", tabEl), mk("other", tabEl)];
  chips.forEach((c) => (c.parentNode = { parentNode: tabEl }));
  const nav = [{ getAttribute: () => "show('approvals',this)" }, { getAttribute: () => "show('status',this)" }];
  const els = { "er-ask": {}, "er-note-l": {}, "er-form": { style: {} }, "web-req-msg": {} };
  let shown = null;
  const document = {
    readyState: "complete",
    querySelector: (q) => { const m = /data-k="([a-z]+)"/.exec(q); return m ? chips.find((c) => c.k === m[1]) || null : null; },
    querySelectorAll: (q) => q === ".nb" ? nav : q === ".er-k" ? chips : [],
    getElementById: (id) => els[id] || null,
    addEventListener() {},
  };
  const run = (hash) => { shown = null; chips.forEach((c) => (c.scrolled = false)); new Function("document", "location", "show", "setTimeout", js + "\nblEdHash();")(document, { hash }, (n) => { shown = n; }, (f) => f()); };
  run("#edit-ads");
  ok("#edit-ads opens the tab holding the card", shown === "status");
  ok("and picks My ads", els["er-ask"].textContent === "ask ads" && chips[1].scrolled);
  run("#edit-nonsense");
  ok("an unknown kind falls back to Something else", els["er-ask"].textContent === "ask other");
  run("");
  ok("no hash does nothing", shown === null);
}

if (fails.length) { console.error(`verify-live-copies: ${pass} passed, ${fails.length} FAILED`); for (const f of fails) console.error("  ✗ " + f); process.exit(1); }
console.log(`verify-live-copies: ${pass} passed, 0 failed`);
