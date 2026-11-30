// Google's health-policy flags are a review request, not a wall (Bryson, 2026-11-30, building Springbok's campaign:
// "createCampaign: A policy was violated ... trigger: chiropractic adjustment"). Run: node tests/verify-campaign-policy.mjs
//
// What has to stay true:
//  1. An EXEMPTIBLE keyword flag is resent with an exemption request, so the keyword runs after Google's review.
//  2. A keyword Google says can never run is dropped, unless it is its ad group's last one (then the error surfaces).
//  3. An exemptible AD finding is resent with ignorablePolicyTopics.
//  4. Anything that is not a policy flag still fails exactly as before: nothing is created half-way.
//  5. createCampaign retries, succeeds, and tells the OS what went to review; the OS says it in words.
import { readFileSync } from "node:fs";
let pass = 0; const fails = [];
const ok = (what, cond, detail = "") => { if (cond) pass++; else fails.push(`${what}${detail ? " — " + detail : ""}`); };
process.env.GOOGLE_ADS_DEVELOPER_TOKEN ||= "x"; process.env.GOOGLE_ADS_CLIENT_ID ||= "x"; process.env.GOOGLE_ADS_CLIENT_SECRET ||= "x"; process.env.GOOGLE_ADS_REFRESH_TOKEN ||= "x";
const GA = await import("../netlify/functions/google-ads.mjs");

const kw = (g, text, extra = {}) => ({ adGroupCriterionOperation: { create: { adGroup: g, status: "ENABLED", keyword: { text, matchType: "PHRASE" }, ...extra } } });
const ops = [
  { campaignBudgetOperation: { create: {} } }, { campaignOperation: { create: {} } },
  { adGroupOperation: { create: { resourceName: "customers/1/adGroups/-3" } } },
  { adGroupAdOperation: { create: { adGroup: "customers/1/adGroups/-3", ad: {} } } },
  kw("customers/1/adGroups/-3", "chiropractor gilbert"), kw("customers/1/adGroups/-3", "chiropractic adjustment"), kw("customers/1/adGroups/-3", "spinal decompression drug"),
  { adGroupOperation: { create: { resourceName: "customers/1/adGroups/-4" } } },
  kw("customers/1/adGroups/-4", "only keyword"),
];
// Google's real REST error shape for a mutate rejected on policy.
const gErr = (items) => ({ error: { code: 400, message: "Request contains an invalid argument.", details: [{ "@type": "type.googleapis.com/google.ads.googleads.v21.errors.GoogleAdsFailure", errors: items }] } });
const pv = (i, text, exemptible) => ({ errorCode: { policyViolationError: "POLICY_ERROR" }, message: "A policy was violated. See PolicyViolationDetails for more detail.",
  trigger: { stringValue: text }, location: { fieldPathElements: [{ fieldName: "mutate_operations", index: i }, { fieldName: "ad_group_criterion_operation" }, { fieldName: "create" }, { fieldName: "keyword" }, { fieldName: "text" }] },
  details: { policyViolationDetails: { externalPolicyName: "Healthcare and medicines", key: { policyName: "health_in_personalized_ads", violatingText: text }, isExemptible: exemptible } } });

const p1 = GA.policyRetryPlan(ops, gErr([pv(5, "chiropractic adjustment", true)]));
ok("🔴 an exemptible keyword flag is resent asking for review", p1 && p1.ops.length === ops.length && p1.ops[5].adGroupCriterionOperation.exemptPolicyViolationKeys[0].violatingText === "chiropractic adjustment" && p1.notes.review[0] === "chiropractic adjustment");
ok("the original operations are not changed in place", !ops[5].adGroupCriterionOperation.exemptPolicyViolationKeys);
const p2 = GA.policyRetryPlan(ops, gErr([pv(5, "chiropractic adjustment", true), pv(6, "spinal decompression drug", false)]));
ok("🔴 a keyword that can never run is dropped, the rest kept", p2 && p2.ops.length === ops.length - 1 && !p2.ops.some((o) => o.adGroupCriterionOperation && o.adGroupCriterionOperation.create.keyword.text === "spinal decompression drug") && p2.notes.dropped[0] === "spinal decompression drug");
ok("🔴 never drops an ad group's last keyword (that error surfaces instead)", GA.policyRetryPlan(ops, gErr([pv(8, "only keyword", false)])) === null);
const adFind = { errorCode: { policyFindingError: "POLICY_FINDING" }, location: { fieldPathElements: [{ fieldName: "mutate_operations", index: 3 }] },
  details: { policyFindingDetails: { policyTopicEntries: [{ topic: "HEALTHCARE_AND_MEDICINES", type: "LIMITED" }] } } };
const p3 = GA.policyRetryPlan(ops, gErr([adFind]));
ok("an exemptible ad finding is resent with that topic ignorable", p3 && p3.ops[3].adGroupAdOperation.policyValidationParameter.ignorablePolicyTopics[0] === "HEALTHCARE_AND_MEDICINES");
ok("🔴 a real error (not a policy flag) still fails as before", GA.policyRetryPlan(ops, gErr([{ errorCode: { fieldError: "REQUIRED" }, location: { fieldPathElements: [{ fieldName: "mutate_operations", index: 3 }] } }])) === null
  && GA.policyRetryPlan(ops, { error: { message: "boom" } }) === null);

// The whole build: first attempt rejected on policy, second accepted.
const calls = []; const f0 = globalThis.fetch;
globalThis.fetch = async (url, o = {}) => {
  const body = o.body ? JSON.parse(o.body) : {};
  if (/googleAds:mutate/.test(String(url))) {
    calls.push(body.mutateOperations);
    const ix = body.mutateOperations.findIndex((x) => x.adGroupCriterionOperation && x.adGroupCriterionOperation.create.keyword && x.adGroupCriterionOperation.create.keyword.text === "chiropractic adjustment");
    if (ix >= 0 && !body.mutateOperations[ix].adGroupCriterionOperation.exemptPolicyViolationKeys) return new Response(JSON.stringify(gErr([pv(ix, "chiropractic adjustment", true)])), { status: 400 });
    return new Response(JSON.stringify({ mutateOperationResponses: [{ campaignResult: { resourceName: "customers/1/campaigns/9" } }] }), { status: 200 });
  }
  if (/geoTargetConstants:suggest/.test(String(url))) { const term = ((body.locationNames || {}).names || [])[0] || "Gilbert";
    return new Response(JSON.stringify({ geoTargetConstantSuggestions: [{ searchTerm: term, geoTargetConstant: { resourceName: "geoTargetConstants/1", name: "Gilbert", targetType: "City", canonicalName: "Gilbert,Arizona,United States" } }] }), { status: 200 }); }
  return new Response("{}", { status: 200 });
};
let res, threw = "";
try {
  res = await GA.createCampaign("tok", { customerId: "1234567890", landingUrl: "https://springbok.example/lp", dailyBudgetDollars: 50, name: "Springbok", locations: ["Gilbert, AZ"],
    adGroups: [{ name: "Adjustments", headlines: ["Gentle chiropractic care", "Book a visit in Gilbert", "Same week appointments"], descriptions: ["Gentle chiropractic care for back and neck pain.", "Call today to book your first visit."],
      keywords: [{ text: "chiropractor gilbert", matchType: "PHRASE" }, { text: "chiropractic adjustment", matchType: "PHRASE" }] }] });
} catch (e) { threw = e.message; } finally { globalThis.fetch = f0; }
ok("🔴 the build retries and succeeds instead of throwing everything away", !threw && res && res.campaignResourceName === "customers/1/campaigns/9" && calls.length === 2, threw);
ok("and reports what went to Google's review", res && res.policy && res.policy.review.includes("chiropractic adjustment"));

const UI = readFileSync(new URL("../index.html", import.meta.url), "utf8");
ok("the OS says it in words after both kinds of build", /const gPolicyNote = \(r\) =>/.test(UI) && (UI.match(/\$\{typeof gPolicyNote==="function"\?gPolicyNote\((r|d)\):""\}/g) || []).length === 2);
const SRC = readFileSync(new URL("../netlify/functions/google-ads.mjs", import.meta.url), "utf8");
ok("at most two retries", /for \(let attempt = 0; attempt < 3; attempt\+\+\)/.test(SRC));

if (fails.length) { console.log(`✕ ${fails.length} failed, ${pass} passed`); fails.forEach((f) => console.log("  ✕ " + f)); process.exit(1); }
console.log(`✓ verify-campaign-policy: ${pass} checks passed`);
