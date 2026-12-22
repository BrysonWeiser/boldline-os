// What a client is CONTRACTED to pay, not what their package lists.
//
// Bryson, 2026-09-09, looking at Sebastian's Overview: *"make sure the actual revenue tracker
// for each client is accurate based on the contract not just the package"*. The card read
// **$400/mo min · $750 setup**. Sebastian is a founding client: setup WAIVED, NO monthly
// minimum, $50 a qualified lead. All three numbers were the price list, not the agreement.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const S = readFileSync(join(ROOT, "index.html"), "utf8");
const UI = S.split("\n").filter((l) => !/^\s*(\/\/|\*|\/\*|\{\/\*)/.test(l)).join("\n");

let pass = 0, fail = 0;
const ok = (name, cond, why = "") => { if (cond) pass++; else { fail++; console.log(`  FAIL  ${name}${why ? "\n        " + why : ""}`); } };

// Extracted and RUN. The value of this helper is entirely in the numbers it returns.
const m = /const contractTerms = \(client, pkg\) => \{[\s\S]*?\n\};/.exec(S);
if (!m) { console.log("  FAIL  contractTerms could not be extracted"); process.exit(1); }
// 🔴 Since v9 (KB complete-plan) the minimum depends on WHICH TERMS the client signed, so the real version helpers
// are lifted beside it (the same span the contract harnesses lift), never stubbed.
const span = (() => { const i = S.indexOf("const TERMS_V2_FROM"); return S.slice(i, S.indexOf("&& off.indexOf(fid) < 0);\n}", i) + 30); })();
const contractTerms = new Function("PER_LEAD", "PKG_FEATURES", span + "\nreturn " + m[0].replace(/^const contractTerms = /, "").replace(/;$/, ""))(
  { Roofing: 75, "Med Spa": 35, "Auto Detailing": 15 }, {});
// Every fixture below describes an agreement WITH a monthly minimum, which since v9 means one signed on v8 or before.
const V8 = { contractTermsVersion: 8 };

const PKG = { price: 400, setup: 750 };

// ── Sebastian's actual record ────────────────────────────────────────────────
{
  const t = contractTerms({ ...V8, billingMonthly: 0, billingSetup: 0, billingPerLead: 50, niche: "Screen printing" }, PKG);
  ok("🔴 a waived setup reads as zero, not the package's $750",
    t.setup === 0,
    "this is the number that was on his screen, and it is money the client was told he would not pay");
  ok("🔴 no monthly minimum reads as zero, not $400", t.monthly === 0);
  ok("his agreed per-lead rate is used", t.perLead === 50);
  ok("and the deal is recognised as results-only", t.resultsOnly === true);
  ok("both waivers are flagged, so a founding deal is not 'corrected' later",
    t.setupWaived === true && t.monthlyWaived === true,
    "\"waived\" and \"this package has no setup fee\" read the same on screen and mean different things to a client");
}

// ── 🔴 THE BUG CLASS: zero is falsy ─────────────────────────────────────────
ok("🔴 a waived fee is not silently replaced by the package price",
  contractTerms({ ...V8, billingSetup: 0 }, PKG).setup === 0
  && contractTerms({ ...V8, billingMonthly: 0 }, PKG).monthly === 0,
  "`client.billingSetup || pkg.setup` reinstates the fee he waived, because the discount is stored as 0 and 0 is falsy");
ok("and an empty string is treated as 'not set' rather than zero",
  contractTerms({ ...V8, billingSetup: "" }, PKG).setup === 750,
  "a cleared field means fall back to the package, not charge nothing");

// ── A normal client still gets the package ──────────────────────────────────
{
  const t = contractTerms({ ...V8, niche: "Roofing" }, PKG);
  ok("no overrides falls back to the package price", t.monthly === 400 && t.setup === 750);
  ok("and to the niche's standard per-lead rate", t.perLead === 75);
  ok("a normal client is not marked as waived or results-only",
    !t.setupWaived && !t.monthlyWaived && !t.resultsOnly);
}
{
  const t = contractTerms({ ...V8, billingMonthly: 600, billingSetup: 900 }, PKG);
  ok("an override ABOVE the package is honoured too", t.monthly === 600 && t.setup === 900);
  ok("and a package with no setup fee is not called 'waived'",
    contractTerms({ ...V8, billingSetup: 0 }, { price: 400, setup: 0 }).setupWaived === false,
    "there is nothing to waive, and saying so would be a claim to the client that is not true");
}
ok("nothing at all is safe input",
  contractTerms(null, null).monthly === 0 && contractTerms({ ...V8 }, {}).setup === 0);

// ── Every surface uses it ───────────────────────────────────────────────────
{
  ok("🔴 the Overview revenue card reads the contract",
    /const t = contractTerms\(client, pkg\);/.test(UI)
    && !/\$\{pkg\.price\.toLocaleString\(\)\}<span[^>]*>\/mo min/.test(UI),
    "this is the card in the screenshot");
  // The word is now the client's own, lead or sale (KB `billing-for-sales`), so the rate line is
  // pinned by its shape rather than by the literal it used to contain.
  ok("a results-only client leads with the rate, not a minimum he does not pay",
    /\/qualified \{client\.billingResultKind==="sale"\?"sale":"lead"\}/.test(UI)
    && /t\.resultsOnly \?/.test(UI));
  ok("a waived setup says so rather than showing a fee",
    /t\.setupWaived \? \(setupFreeTerms\(client\)&&!isOneTime\(pkg\) \? setupLabel\(pkg,client\) : "Setup waived"\)/.test(UI));
  ok("and founding terms are named next to the list price they replace",
    /Founding terms\. The package lists/.test(UI),
    "a deal that reads like a mistake gets 'corrected' by somebody six months from now");
  ok("the Monthly minimum tile agrees with the card beside it",
    /"Monthly minimum",v:pkg\?\(planOf\(client\)==="complete"\?`\$\$\{planFeeNowOf\(client\)\}\/mo \+ lead fees`:contractTerms\(client,pkg\)\.monthly>0/.test(UI));
  ok("🔴 the dashboard total counts contracted floors and Complete fees, not list prices",
    /clients\.reduce\(\(s,c\)=>\{ const t=contractTerms\(c,findPkg\(c\.packageId\)\); return s\+t\.monthly\+\(t\.planMonthly\|\|0\); \},0\)/.test(UI),
    "summing package prices reports money that will never be invoiced");
  ok("and the revenue screen's rows use it for setup as well as monthly",
    /const t=contractTerms\(cl,pkg\); return \{cl,pkg,floor:t\.monthly\+\(t\.planMonthly\|\|0\),setup:t\.setup\}/.test(UI));
  ok("nothing on a client screen still quotes the raw package price as what they pay",
    !/\{l:"Monthly minimum",v:pkg\?`\$\$\{pkg\.price\}\/mo`/.test(UI));
}

// ── v9: the new pricing (KB complete-plan) ──────────────────────────────────
{
  const t = contractTerms({ niche: "Roofing" }, PKG);
  ok("🔴 a new client (v9) has no monthly minimum, whatever the package lists", t.monthly === 0 && t.planMonthly === 0);
  ok("and is results-only on its per-lead rate", t.resultsOnly === true && t.perLead === 75);
  ok("and is NOT flagged 'waived': there is nothing to waive on the new terms", t.monthlyWaived === false);
  const stale = contractTerms({ niche: "Roofing", billingMonthly: 700 }, PKG);
  ok("🔴 a leftover minimum typed on a v9 draft is ignored (the agreement prints none)", stale.monthly === 0);
  const c = contractTerms({ niche: "Roofing", plan: "complete" }, PKG);
  ok("Complete: $500 a month, separate from the (zero) minimum", c.planMonthly === 500 && c.monthly === 0 && c.resultsOnly === false);
  ok("Complete at the client's own price", contractTerms({ plan: "complete", billingPlanMonthly: 450 }, PKG).planMonthly === 450);
}

console.log(`verify-contract-terms: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
