// Shared service-agreement renderer (CommonJS — required by portal.js).
// This is the SAME document the OS Contract tab renders (makeContractHTML in
// index.html). If you change the agreement there, re-sync this copy — the
// client portal serves its contract from here. LOGO is a parameter because the
// portal uses /logo.png while the OS embeds a data URI.

const ALL_FEATURES = [
  { id:"search_ads",      label:"Google Search Ads",               category:"Google" },
  { id:"meta_ads",        label:"Facebook + Instagram Ads",         category:"Meta" },
  { id:"keyword_research",label:"Keyword Research",                 category:"Google" },
  { id:"ad_variations",   label:"Ad Copy Variations",               category:"Both" },
  { id:"std_landing",     label:"Standard Landing Page",            category:"Both" },
  { id:"custom_landing",  label:"Custom High-Converting Landing Page",category:"Both" },
  { id:"lead_form",       label:"Lead Form + Conversion Tracking",  category:"Both" },
  { id:"pixel",           label:"Pixel + Purchase Event Tracking",  category:"Meta" },
  { id:"call_tracking",   label:"Call Tracking Setup",              category:"Google" },
  { id:"monthly_report",  label:"Monthly Performance Report",       category:"Both" },
  { id:"weekly_opt",      label:"Weekly Optimization",              category:"Both" },
  { id:"monthly_opt",     label:"Monthly Optimization",             category:"Both" },
  { id:"competitor_research",label:"Competitor Research",           category:"Both" },
  { id:"crm_integration", label:"Leads sent straight to your CRM", category:"Both" },
  { id:"review_requests", label:"Automatic Google Review Requests", category:"Both" },
  { id:"advanced_targeting",label:"Advanced Audience Targeting",    category:"Both" },
  { id:"retargeting",     label:"Retargeting Campaigns",            category:"Both" },
  { id:"lookalike",       label:"Lookalike Audience Targeting",     category:"Meta" },
  { id:"split_testing",   label:"A/B Split Testing",                category:"Both" },
  { id:"multi_campaign",  label:"Multi-Campaign Strategy",          category:"Both" },
  { id:"google_shopping", label:"Google Shopping + Performance Max",category:"Google" },
  { id:"abandoned_cart",  label:"Abandoned Cart Retargeting",       category:"Meta" },
  { id:"full_funnel",     label:"Full Funnel Strategy (Cold→Hot)",  category:"Both" },
  { id:"ugc_consulting",  label:"UGC / Video Creative Consulting",  category:"Both" },
  { id:"crm_input",       label:"Offer + Pricing Optimization Input",category:"Both" },
  { id:"page_cro",        label:"Product Page CRO Input",           category:"Both" },
  { id:"strategy_calls",  label:"Weekly Strategy Calls",            category:"Both" },
  // Renamed 2026-08-17 (Bryson: "yea rename it"). This used to read "Priority Support +
  // Slack Access" and was the only sold feature naming a tool that does not exist — there is
  // no BoldLine Slack workspace. The id stays `slack_access` because feature ids are never
  // persisted per client (clients store packageId only), so renaming it would be churn for
  // nothing. Distinct from `priority_comms` below, and no single client ever sees both:
  // this one is e-commerce only, that one is lead-gen only, and upgrade ladders never cross.
  { id:"slack_access",    label:"Priority Support (same day replies)", category:"Both" },
  { id:"handover_docs",   label:"Written Handover Playbook + Training Call", category:"Both" },
  { id:"settle_in",       label:"30-Day Settle-In (two optimization passes)",category:"Both" },
  { id:"scaling_roadmap", label:"Strategic Scaling Roadmap",        category:"Both" },
  { id:"priority_comms",  label:"Priority Communication",           category:"Both" },
  { id:"advanced_reporting",label:"Advanced Reporting Dashboard",   category:"Both" },
  { id:"unified_reporting",label:"Unified Cross-Channel Reporting", category:"Both" },
  { id:"cross_retargeting",label:"Cross-Channel Retargeting",       category:"Both" },
];

const PKG_FEATURES = {
  "g-launch":      ["search_ads","keyword_research","ad_variations","std_landing","lead_form","crm_integration","monthly_report","monthly_opt","review_requests"],
  "g-growth":      ["search_ads","keyword_research","ad_variations","custom_landing","lead_form","call_tracking","weekly_opt","competitor_research","crm_integration","advanced_targeting","advanced_reporting","monthly_report","review_requests"],
  "g-acquisition": ["search_ads","keyword_research","ad_variations","custom_landing","lead_form","call_tracking","weekly_opt","competitor_research","crm_integration","advanced_targeting","retargeting","split_testing","multi_campaign","advanced_reporting","monthly_report","scaling_roadmap","priority_comms","review_requests"],
  "m-launch":      ["meta_ads","ad_variations","std_landing","lead_form","crm_integration","pixel","monthly_report","monthly_opt","review_requests"],
  "m-growth":      ["meta_ads","ad_variations","custom_landing","lead_form","crm_integration","pixel","weekly_opt","retargeting","lookalike","split_testing","advanced_reporting","monthly_report","review_requests"],
  "m-acquisition": ["meta_ads","ad_variations","custom_landing","lead_form","crm_integration","pixel","weekly_opt","retargeting","lookalike","split_testing","multi_campaign","full_funnel","advanced_reporting","monthly_report","scaling_roadmap","priority_comms","review_requests"],
  "c-growth":      ["search_ads","meta_ads","keyword_research","ad_variations","custom_landing","lead_form","pixel","call_tracking","weekly_opt","competitor_research","crm_integration","retargeting","cross_retargeting","lookalike","advanced_targeting","split_testing","multi_campaign","unified_reporting","advanced_reporting","monthly_report","review_requests"],
  "c-acquisition": ["search_ads","meta_ads","keyword_research","ad_variations","custom_landing","lead_form","pixel","call_tracking","weekly_opt","competitor_research","crm_integration","advanced_targeting","retargeting","cross_retargeting","lookalike","split_testing","multi_campaign","full_funnel","scaling_roadmap","priority_comms","unified_reporting","advanced_reporting","monthly_report","review_requests"],
  "h-handoff":     ["search_ads","keyword_research","competitor_research","ad_variations","custom_landing","lead_form","crm_integration","call_tracking","handover_docs","settle_in"],
  // 🔴 `std_landing` was MISSING while the marketing site's own Store Launch card already said
  // "Landing page included". The site sold it, the package did not record it, and a Store Launch
  // client's agreement therefore listed no landing page at all — a promise made in public and
  // absent from the document. Added 2026-09-16; `custom_landing` supersedes it, so the Store
  // Launch → Store Growth upgrade still reads as a gain rather than a loss.
  "e-launch":      ["meta_ads","ad_variations","std_landing","pixel","monthly_report","monthly_opt"],
  "e-growth":      ["meta_ads","ad_variations","custom_landing","pixel","weekly_opt","retargeting","lookalike","split_testing","abandoned_cart","advanced_reporting","monthly_report"],
  "e-domination":  ["meta_ads","google_shopping","ad_variations","custom_landing","pixel","weekly_opt","retargeting","lookalike","split_testing","multi_campaign","abandoned_cart","full_funnel","ugc_consulting","crm_input","page_cro","strategy_calls","slack_access","advanced_reporting","monthly_report"],
};

const PER_LEAD  = { Roofing:75, "Med Spa":35, "Auto Detailing":15 };

// ── 🔴 WHAT THE PERFORMANCE FEE IS CHARGED ON ────────────────────────────────
//
// A lead for most clients, a SALE for a client who sells straight from a website and takes
// no enquiries at all. See the long note at the call site in makeContractHTML for why this
// exists and why it is a rename rather than a third pricing model.
//
// 🔴 MIRRORED IN index.html (the OS cannot import this file) AND PINNED BY A TEST that runs
// both and compares. Change one, change the other.
//
// `defn` is the sentence that DEFINES the billable event in the agreement, and for a sale it
// is the client's own (a subscription sign-up, a bulk order, never a single unit). For a lead
// it is BoldLine's standing definition and is deliberately not editable, because it is the
// same promise on every lead-gen agreement.
const resultWords = (cl) => {
  const c = cl || {};
  const esc = (s) => String(s == null ? "" : s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
  if (String(c.billingResultKind || "") !== "sale") {
    return { kind:"lead", one:"Qualified Lead", many:"Qualified Leads", per:"per qualified lead",
      countNoun:"Lead counts", itNoun:"lead", countSource:'campaign tracking data', feeName:'Per-Qualified-Lead Fee',
      defn:'A <strong>&ldquo;Qualified Lead&rdquo;</strong> means a prospective customer who, as a result of the Campaigns, (a) submits a lead form, (b) places a tracked telephone call lasting thirty (30) seconds or longer, or (c) initiates a text or chat conversation. Duplicate submissions from the same person within thirty (30) days, spam, bot traffic, and solicitation inquiries are not Qualified Leads.',
      warranty:'<strong>Performance Fees compensate lead generation only; Agency does not warrant that any lead will become a paying customer, and no fee is refundable because a lead did not convert.</strong>' };
  }
  const own = esc(c.billingSaleDefinition || "").trim();
  return { kind:"sale", one:"Qualified Sale", many:"Qualified Sales", per:"per qualified sale",
    countNoun:"Sale counts", itNoun:"sale",
    defn:'A <strong>&ldquo;Qualified Sale&rdquo;</strong> means a purchase made through Client&rsquo;s website which meets the following description: '
      + (own ? '<strong>' + own + '</strong>' : '<strong>[NOT SET]</strong>')
      + '; and which is made by a customer who reached Client&rsquo;s website as a result of the Campaigns and completes that purchase <strong>within thirty (30) days of clicking one of them</strong>. A purchase that does not meet that description is not a Qualified Sale and carries no fee. <strong>Counts are taken from Client&rsquo;s own order records, which govern if they differ from the advertising platforms&rsquo; reporting.</strong> A purchase by a person who was already a customer of the advertised business before the Campaigns began is not a Qualified Sale. A purchase attributed by an advertising platform to a person who did not click an advertisement is not a Qualified Sale. Refunded, cancelled, and chargeback orders are not Qualified Sales, and any fee already charged on one is credited back on the next invoice. Repeat purchases by the same customer within thirty (30) days are counted once.',
    countSource:'Client&rsquo;s own order records', feeName:'Per-Qualified-Sale Fee',
    warranty:'<strong>Performance Fees compensate campaign management only; Agency does not warrant any particular level of sales, revenue, or return on ad spend, and no fee is refundable because Client&rsquo;s own margin on a sale was lower than expected.</strong>' };
};
const monthsLabel = (n) => {
  if (n===1)  return "1 month";
  if (n===3)  return "3 months";
  if (n===6)  return "6 months";
  if (n===12) return "1 year";
  return `${n} months`;
};

// ═══════════════════════════════════════════════════════════════════════════════
// TERM-BASED RENEWAL PRICING — Bryson's dials. Edit ONLY the two lines below.
// ───────────────────────────────────────────────────────────────────────────────
// New clients always start on a 3-month term at the standard package rate. At
// RENEWAL the client picks a length: month-to-month carries a small flexibility
// premium, longer commitments earn a discount. Rates are a fraction applied to
// the package's standard monthly (the 3-month rate is the anchor = 0%).
// Charges the management fee only — never ad spend (see business constraint).
//
//  • TERM_PRICING_ENABLED = false  → turns the whole thing OFF: every renewal
//    length bills the plain standard rate (no premium, no discount). This is the
//    "put the rates back to normal" switch — flip it and redeploy, nothing else
//    changes and no future feature is affected.
//  • TERM_RATE  → the percentages, as decimals (0.10 = +10%, -0.10 = -10%). Change
//    any of them any time. Keys are the term lengths in months.

// ── 🔴 WHICH VERSION OF THE TERMS A CLIENT IS ON, as ONE function ──────────────────────
// Lifted out of makeContractHTML on 2026-09-27 so billing-watch can ask the same question the
// contract answers. Enforcing a late-payment rule the client never signed would be the same
// wrong as printing one, so both read this and nothing else. Mirrored in
// netlify/lib/contract-shared.cjs and index.html; verify-late-payment runs both.
//
// 🔴 A CONTRACT IS FROZEN WHEN IT IS SENT, NOT WHEN IT IS SIGNED. DocuSign carries the document
// as it read on the day it went out. Before v6 nothing stamped the version at send time, so
// every unstamped record simply received the newest terms, and bumping the version would have
// silently rewritten a contract already sitting in a client's inbox (Air Suds, that day). So an
// unstamped record is dated by the EARLIER of when it was sent and when it was signed, and
// anything sent or signed before v6 existed stays exactly where it rendered the day before.
// Sending now stamps `contractTermsVersion`, so this inference only ever covers the past.
const TERMS_V2_FROM = Date.UTC(2026, 8, 3);         // 3 Sep 2026
const TERMS_V6_FROM = Date.UTC(2026, 8, 27, 10, 0); // 27 Sep 2026, 3am Phoenix
const TERMS_V7_FROM = Date.UTC(2026, 9, 5, 20, 0);  // 5 Oct 2026, 1pm Phoenix: review requests
const TERMS_V9_FROM = Date.UTC(2026, 10, 8, 0, 0);  // 7 Nov 2026, 5pm Phoenix: the new pricing (KB complete-plan)
const TERMS_V10_FROM = Date.UTC(2026, 11, 14, 2, 0); // 13 Dec 2026, 7pm Phoenix: a copy, not an approval (KB live-copies)
const TERMS_V11_FROM = Date.UTC(2026, 11, 22, 15, 0); // 22 Dec 2026, 8am Phoenix: setup free, owed in full on leaving early (KB setup-free)
// 🔴 THE NEWEST VERSION, AND IT MUST BE BUMPED WITH EVERY NEW CLAUSE. It was once written as a
// literal 2, and adding v3 the next day left every new client silently on v2: the clause was
// in the file, gated correctly, and reached nobody. A default naming a specific version goes
// stale the moment a version is added, which is exactly when nobody is looking at it.
const TERMS_CURRENT = 11;
function termsVersionOf(cl) {
  cl = cl || {};
  const v = cl.contractTermsVersion;
  if (v !== null && v !== undefined && v !== "" && Number.isFinite(Number(v))) return Number(v);
  // 🔴 A VOIDED OR DECLINED ENVELOPE FROZE NOTHING. Nobody signed it, so its send date says nothing
  // about which terms the next envelope carries. Without this, Springbok (sent 14 Sep, voided the same
  // day, resent 28 Sep) would have been re-sent the old terms for ever.
  const dead = !cl.contractSigned && /^(voided|declined)$/i.test(String(cl.docusignStatus || ""));
  const at = [dead ? null : cl.docusignSentAt, cl.contractSigned ? cl.contractSignedAt : null]
    .map((d) => (d ? new Date(d).getTime() : NaN)).filter((t) => Number.isFinite(t));
  if (!at.length) return TERMS_CURRENT;
  const first = Math.min.apply(null, at);
  if (first < TERMS_V2_FROM) return cl.contractSigned ? 1 : 5;
  if (first < TERMS_V6_FROM) return 5;
  if (first < TERMS_V7_FROM) return 6;
  if (first < TERMS_V8_FROM) return 7;
  if (first < TERMS_V9_FROM) return 8;
  if (first < TERMS_V10_FROM) return 9;
  if (first < TERMS_V11_FROM) return 10;
  return TERMS_CURRENT;
}

// ── 🔴 v9 (7 Nov 2026): THE NEW PRICING, AND THE COMPLETE PLAN (KB `complete-plan`) ──
// Bryson, Sat 2026-11-07, all decided: no monthly minimum for anyone (ads are paid per qualified lead,
// stores a share of ad spend); every agreement starts with a 3-month term, Complete with 12; after that it
// runs month to month with nothing to renew, and either side ends it with 30 days' notice; the first five
// clients also get their first month of lead fees free. Complete is $500 a month plus the lead fee: the
// website built free on the 12-month term (leaving early pays the rest of the $1,500 build, $125 a month
// left), hosting and care, Google profile care, a blog, past-customer emails and online booking.
// 🔴 ALL OF IT IS GATED ON v9. A client who signed before keeps exactly what they signed: their minimum,
// their renewal menu, their exit fee. Moving one onto the new pricing is a new agreement both sides sign
// ("Replace this agreement"), never a silent change. Mirrored in index.html, pinned by verify-new-pricing.
const COMPLETE_PLAN = { monthly: 500, monthlyAfterTerm: 375, termMonths: 12, buildWaived: 1500, exitPerMonth: 125, pages: 5, blogPostsPerMonth: 4, careEdits: 2, prepayDiscountPct: 10 };
const ADS_FIRST_TERM_MONTHS = 3, NOTICE_DAYS = 30, FOUNDING_FREE_DAYS = 30;
// Complete for ONLINE STORES (Bryson, 2026-11-07): $300 a month plus their share of ad spend. Ads, shop landing pages,
// emails that bring past buyers back, and Google profile care if they have a location. No website (BoldLine does not
// build online stores), so no free build to pay back and no 12-month lock: 3 months, then month to month.
const COMPLETE_STORE = { monthly: 300, termMonths: 3 };
function isStorePkgId(cl) { return /^e-/.test(String((cl && cl.packageId) || "")); }
// Has this agreement gone out (or been signed)? Then what it says is frozen. A voided or declined
// envelope froze nothing, the same rule as everywhere above.
function contractOut(cl) {
  cl = cl || {};
  const dead = !cl.contractSigned && /^(voided|declined)$/i.test(String(cl.docusignStatus || ""));
  return !!(cl.contractSigned || (cl.docusignSentAt && !dead));
}
// No monthly minimum, ever, on v9. The old minimum lives on in `price` only for agreements signed before.
function noMinimumTerms(cl) { return termsVersionOf(cl) >= 9; }
// "ads" or "complete". Frozen at send as `contractPlan`, so switching the plan box after sending can never
// turn a signed ads agreement into a Complete one, or the other way round.
function planOf(cl) {
  cl = cl || {};
  if (termsVersionOf(cl) < 9) return "ads";
  const p = contractOut(cl) && cl.contractPlan ? cl.contractPlan : cl.plan;
  return p === "complete" ? "complete" : "ads";
}
// The Complete Plan Fee: the client's own (`billingPlanMonthly`, frozen at send as `contractPlanMonthly`),
// else the standard $500. Zero for anyone not on Complete.
function planFeeOf(cl) {
  cl = cl || {};
  if (planOf(cl) !== "complete") return 0;
  const has = (v) => v !== null && v !== undefined && String(v).trim() !== "" && Number.isFinite(Number(v));
  const v = contractOut(cl) && has(cl.contractPlanMonthly) ? cl.contractPlanMonthly : cl.billingPlanMonthly;
  return has(v) ? Math.max(0, Math.round(Number(v) * 100) / 100) : (isStorePkgId(cl) ? COMPLETE_STORE.monthly : COMPLETE_PLAN.monthly);
}
// ── 🔴 THE STEP-DOWN AFTER YEAR ONE (Bryson, 2026-11-10, KB complete-plan): "Let's change it to what you said". About
// $125 of each $500 pays back the free website build ($1,500 over 12 months). Once the 12-month initial term is done,
// that part comes off: $500 becomes $375 a month, so Complete is never dearer than buying the same pieces. Stores have
// no website to pay back, so their fee never steps down. Frozen at send as `contractPlanMonthlyAfter`: an agreement
// sent BEFORE this change has no stamp and keeps the flat fee it actually says, never a silent change either way.
function planFeeAfterTermOf(cl) {
  cl = cl || {};
  const fee = planFeeOf(cl);
  if (!fee || isStorePkgId(cl)) return fee;
  const has = (v) => v !== null && v !== undefined && String(v).trim() !== "" && Number.isFinite(Number(v));
  if (contractOut(cl)) return has(cl.contractPlanMonthlyAfter) ? Math.max(0, Math.round(Number(cl.contractPlanMonthlyAfter) * 100) / 100) : fee;
  return Math.max(0, Math.round((fee - COMPLETE_PLAN.exitPerMonth) * 100) / 100);
}
// The Complete fee for the month that starts at `now`: the first-year fee until the initial term is complete, then the
// lower one. No Start Date yet = the first-year fee.
function planFeeNowOf(cl, now) {
  cl = cl || {};
  const fee = planFeeOf(cl);
  if (!fee || !cl.contractStart) return fee;
  return monthsLeftOf(cl, firstTermMonths(cl), now) > 0 ? fee : planFeeAfterTermOf(cl);
}
// The founding client's free first month of lead fees. Ticked per client, frozen at send.
function foundingFreeMonthOf(cl) {
  cl = cl || {};
  if (termsVersionOf(cl) < 9) return false;
  return !!(contractOut(cl) ? cl.contractFoundingFreeMonth : cl.foundingFreeMonth);
}
// What the client owes as a monthly MINIMUM (the floor lead fees are measured against). Zero on v9, zero for
// a hand-off or a website-only client; before v9 the agreed figure, else the package's standard minimum.
function minimumOf(cl, pkg) {
  cl = cl || {};
  if (!pkg || pkg.pricingModel === "one_time" || pkg.pricingModel === "website") return 0;
  if (noMinimumTerms(cl)) return 0;
  const v = cl.billingMonthly;
  return v !== null && v !== undefined && String(v).trim() !== "" ? (Number(v) || 0) : (Number(pkg.price) || 0);
}
// A v9 agreement has no end to renew: after the first term it simply carries on month to month. Every
// "contract ends soon, renew" reminder asks this first. Not a hand-off (it has no term) and not website-only.
function rollingTerm(cl, pkg) {
  cl = cl || {};
  if (pkg && (pkg.pricingModel === "one_time" || pkg.pricingModel === "website")) return false;
  return termsVersionOf(cl) >= 9;
}
// The first term's length in months: 12 on Complete, 3 otherwise (v9). Before v9, what was agreed.
function firstTermMonths(cl) {
  cl = cl || {};
  if (termsVersionOf(cl) >= 9) return planOf(cl) === "complete" && !isStorePkgId(cl) ? COMPLETE_PLAN.termMonths : ADS_FIRST_TERM_MONTHS;
  return Number(cl.contractTermMonths) || 3;
}
// Leaving Complete before its first 12 months: the rest of the waived build, a part month counting whole.
// Months of a first term still to run at `now`, any part of a month counting as a whole month, exactly as the agreement
// words it. Only COMPLETED months are used up. Before the Start Date: all of it.
function monthsLeftOf(cl, term, now) {
  cl = cl || {};
  const s = new Date(cl.contractStart || ""), n = now ? new Date(now) : new Date();
  if (isNaN(s.getTime()) || n < s) return term;
  let gone = (n.getFullYear() - s.getFullYear()) * 12 + (n.getMonth() - s.getMonth());
  if (n.getDate() < s.getDate()) gone -= 1;   // the month under way is not finished, so it is still owed
  return Math.max(0, Math.min(term, term - gone));
}
// ── 🔴 PAY THE FIRST YEAR UP FRONT (Bryson, 2026-11-17: "make it all live", KB complete-plan) ──
// Complete only (not stores: no website, no 12-month term). 10% off the twelve plan-fee payments: $5,400 instead of
// $6,000. Only the plan fee: lead fees are still billed monthly as earned, and ad spend is never ours to touch. Ticked
// per client (`planPrepay`), frozen at send as `contractPlanPrepay` (the dollar total), so an agreement sent without it
// never turns into one with it, and old agreements are untouched. Returns { total, full, saves, perMonth } or null.
function planPrepayOf(cl) {
  cl = cl || {};
  if (planOf(cl) !== "complete" || isStorePkgId(cl)) return null;
  const fee = planFeeOf(cl), full = Math.round(fee * COMPLETE_PLAN.termMonths * 100) / 100;
  if (!(fee > 0)) return null;
  let total;
  if (contractOut(cl)) {
    const v = Number(cl.contractPlanPrepay);
    if (!(cl.contractPlanPrepay != null && String(cl.contractPlanPrepay).trim() !== "" && Number.isFinite(v) && v > 0)) return null;
    total = Math.round(v * 100) / 100;
  } else {
    if (!cl.planPrepay) return null;
    total = Math.round(full * (100 - COMPLETE_PLAN.prepayDiscountPct)) / 100;
  }
  return { total, full, saves: Math.round((full - total) * 100) / 100, perMonth: Math.round(total / COMPLETE_PLAN.termMonths * 100) / 100 };
}
function completeExitOwed(cl, now) {
  cl = cl || {};
  if (planOf(cl) !== "complete" || isStorePkgId(cl) || !cl.contractStart) return 0;
  // Paid up front: the build is already paid for, so leaving early owes nothing more for it (and gets nothing back).
  if (planPrepayOf(cl)) return 0;
  return monthsLeftOf(cl, COMPLETE_PLAN.termMonths, now) * COMPLETE_PLAN.exitPerMonth;
}
// ── 🔴 THE CANCELLATION FEE ON ADS (Bryson, 2026-11-07: "lets do a cancelation fee"). Leaving in the first 3 months pays
// back the Setup Fee BoldLine waived, less a third for each month they stayed. Tied to a real cost (the build given
// free in return for the commitment), which is what lets it stand as liquidated damages rather than a penalty, and a
// client who PAID setup owes nothing extra. Frozen at send (`contractWaivedSetup`), so a later price-list change can't
// move it. Not on the website Complete plan, whose first year pays back the free website instead.
// ── 🔴 v11: SETUP IS FREE, AND OWED IN FULL ONLY ON LEAVING EARLY (Bryson, 2026-12-22: "lets make it free but make that
// if they leave early then they pay that fee"). On v11 terms a managed plan's agreed Setup Fee defaults to $0 (the
// package's figure becomes the standard value it is measured against); a figure he types on the Billing card still
// wins. A one-time build (Launch & Hand Off) and a website keep their price, because there it IS the price. Older
// agreements keep the setup they were sent with. KB setup-free.
function setupFreeTerms(cl) { return termsVersionOf(cl) >= 11; }
function defaultSetupOf(cl, pkg) {
  if (!pkg) return 0;
  const std = Number(pkg.setup) || 0;
  if (pkg.pricingModel === "one_time" || pkg.pricingModel === "website") return std;
  return setupFreeTerms(cl) ? 0 : std;
}
function agreedSetupOf(cl, pkg) {
  const v = (cl || {}).billingSetup;
  return v !== null && v !== undefined && String(v).trim() !== "" ? Math.max(0, Number(v) || 0) : defaultSetupOf(cl, pkg);
}
function waivedSetupOf(cl, pkg) {
  cl = cl || {};
  if (contractOut(cl) && cl.contractWaivedSetup !== null && cl.contractWaivedSetup !== undefined && cl.contractWaivedSetup !== "") return Math.max(0, Number(cl.contractWaivedSetup) || 0);
  if (!pkg || pkg.pricingModel === "one_time" || pkg.pricingModel === "website") return 0;
  const std = Number(pkg.setup) || 0, agreed = agreedSetupOf(cl, pkg);
  return Math.max(0, Math.round(std - agreed));
}
function setupPaybackOwed(cl, pkg, now) {
  cl = cl || {};
  if (termsVersionOf(cl) < 9 || (planOf(cl) === "complete" && !isStorePkgId(cl))) return 0;
  const waived = waivedSetupOf(cl, pkg);
  if (!(waived > 0)) return 0;
  // v11: the whole fee if the agreement ends before the first 3 months are up, nothing after. Before v11, a third less
  // for each month they stayed.
  if (setupFreeTerms(cl)) return monthsLeftOf(cl, ADS_FIRST_TERM_MONTHS, now) > 0 ? waived : 0;
  return Math.round(waived * monthsLeftOf(cl, ADS_FIRST_TERM_MONTHS, now) / ADS_FIRST_TERM_MONTHS);
}

// ── The late fee: Bryson's per-client setting, frozen into each agreement when it is sent ──
// Bryson, 2026-10-19: "for the future for all clients i want an easy way to edit the late fee".
// `billingLateFee` is the box on the Billing card (blank = the standard $150). 🔴 What a client
// SIGNED is fixed: the amount is stamped as `contractLateFee` the moment the agreement goes out,
// and anything sent before this existed carried $150. So the agreement always prints what was
// signed, and the charge is the LOWER of that and today's setting: he can always go easier on a
// client after signing, never charge more than they agreed to. KB `late-fee-setting`.
const LATE_FEE_DEFAULT = 150, LATE_FEE_MAX = 1000;
function lateFeeSetting(cl) {
  const v = cl && cl.billingLateFee;
  if (v === null || v === undefined || v === "") return LATE_FEE_DEFAULT;
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n >= 0 ? Math.min(n, LATE_FEE_MAX) : LATE_FEE_DEFAULT;
}
// Has an agreement gone out (or been signed)? Then its late fee is fixed. A voided or declined
// envelope froze nothing, same rule as termsVersionOf.
function lateFeeFrozen(cl) {
  cl = cl || {};
  const has = (v) => v !== null && v !== undefined && v !== "";
  const dead = !cl.contractSigned && /^(voided|declined)$/i.test(String(cl.docusignStatus || ""));
  return !!(cl.contractSigned || has(cl.contractTermsVersion) || has(cl.contractLateFee) || (!dead && cl.docusignSentAt));
}
function agreedLateFee(cl) {
  cl = cl || {};
  const s = cl.contractLateFee;
  if (s !== null && s !== undefined && s !== "" && Number.isFinite(Number(s))) return Math.max(0, Math.round(Number(s)));
  return lateFeeFrozen(cl) ? LATE_FEE_DEFAULT : lateFeeSetting(cl);
}
function chargedLateFee(cl) { return Math.min(agreedLateFee(cl), lateFeeSetting(cl)); }
function feeWords(n) {
  n = Math.max(0, Math.round(Number(n)) || 0);
  const o = ["zero","one","two","three","four","five","six","seven","eight","nine","ten","eleven","twelve","thirteen","fourteen","fifteen","sixteen","seventeen","eighteen","nineteen"];
  const t = ["","","twenty","thirty","forty","fifty","sixty","seventy","eighty","ninety"];
  const u100 = (x) => x < 20 ? o[x] : t[Math.floor(x / 10)] + (x % 10 ? "-" + o[x % 10] : "");
  const u1000 = (x) => x < 100 ? u100(x) : o[Math.floor(x / 100)] + " hundred" + (x % 100 ? " " + u100(x % 100) : "");
  return n >= 1000 ? u1000(Math.floor(n / 1000)) + " thousand" + (n % 1000 ? " " + u1000(n % 1000) : "") : u1000(n);
}
function lateFeeClause(f) {
  return f > 0
    ? '(b) <strong>Late fee.</strong> A late fee of ' + feeWords(f) + (f === 1 ? ' dollar' : ' dollars') + ' ($' + f + '), or the maximum permitted by law if less, applies once to each amount that remains unpaid three (3) days after its due date. It reflects the cost of chasing the payment and of pausing and restoring the account, and is not a penalty. No interest accrues on late amounts.'
    : '(b) <strong>No late fee.</strong> No late fee applies to late amounts, and no interest accrues on them.';
}

// ── 🔴 v8 (28 Oct 2026): ADD-ON SERVICES, starting with Google Business Profile care ──
// Bryson, 2026-10-27: "yes" to making the $130 Google profile care a proper checkbox in the agreement that
// adds it to the monthly bill automatically. KB `addon-billing`. What an agreement carries:
//  1. Only what was ticked (`addOns`) when it went out. The list is FROZEN at send as `contractAddOns`,
//     like `contractOmits`, so ticking the box after signing never rewrites what they signed.
//  2. 🔴 A sent or signed agreement with NO frozen list carries NONE. Unlike declined features the fallback
//     is empty, never the live box: everything sent before add-ons existed was sent without one.
//  3. Terms v8 or later only, and never a one-time hand-off, whose agreement promises in capitals that
//     there is no recurring charge of any kind.
// The price is the client's own, frozen with the list. $130 is only the default (pricing-shared.mjs
// GOOGLE_PROFILE, pinned equal by verify-addon-billing).
const TERMS_V8_FROM = Date.UTC(2026, 9, 28, 6, 0);  // 27 Oct 2026, 11pm Phoenix: add-on services
const ADD_ONS = { gbp_care: { name: "Google Business Profile Care", monthly: 130 } };
function addOnsOf(cl) {
  cl = cl || {};
  if (termsVersionOf(cl) < 8 || cl.packageId === "h-handoff" || planOf(cl) === "complete") return [];
  const dead = !cl.contractSigned && /^(voided|declined)$/i.test(String(cl.docusignStatus || ""));
  const out = cl.contractSigned || (cl.docusignSentAt && !dead);
  const list = out ? (Array.isArray(cl.contractAddOns) ? cl.contractAddOns : []) : (Array.isArray(cl.addOns) ? cl.addOns : []);
  const seen = {};
  return list.map((a) => {
    const id = String((a && a.id) || ""), m = a && a.monthly;
    const n = m === null || m === undefined || m === "" ? (ADD_ONS[id] ? ADD_ONS[id].monthly : 0) : Number(m);
    return { id: id, monthly: Number.isFinite(n) ? Math.round(n * 100) / 100 : 0 };
  }).filter((a) => ADD_ONS[a.id] && a.monthly > 0 && !seen[a.id] && (seen[a.id] = true));
}
// The Google profile care clauses, worded once for both agreements: the ads agreement calls BoldLine
// "Agency", the website agreement "BoldLine". `separate` says, in that agreement's own words, which
// fees this one sits beside and never counts toward. No dashes, no promises Google could break.
function gbpCareClauses(monthly, opts) {
  opts = opts || {};
  const A = opts.agency || "Agency";
  const n = Number(monthly) || 0;
  const m = "$" + n.toLocaleString("en-US", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
  return [
    '<p>(a) <strong>What ' + A + ' does.</strong> ' + A + ' will look after Client&rsquo;s Google Business Profile. ' + A + ' will reply to each new review on it, publish one update post on it each week, and keep watch on the calls, website clicks and direction requests it brings in, telling Client about meaningful changes.</p>',
    '<p>(b) <strong>Client&rsquo;s profile.</strong> The profile belongs to Client. ' + A + ' works through manager access that Client gives it and may remove at any time, and will not ask to become an owner of the profile. ' + A + ' will not change Client&rsquo;s business name, address, phone number, hours or categories, remove photos, or ask Google to remove a review, unless Client asks for or approves it. Replies and posts will not state offers, prices or facts about Client&rsquo;s business that Client has not given ' + A + ', and ' + A + ' will change or remove any reply or post Client asks it to.</p>',
    '<p>(c) <strong>Reviews are earned, never bought.</strong> ' + A + ' will never write, buy or post a review for Client, offer anything in return for a review, or ask only the customers likely to leave a good one. Google alone decides what appears on Google. It may remove reviews or posts, change how the profile is shown, or suspend the profile under its own policies, and that is not a breach by ' + A + '. ' + A + ' does not guarantee any ranking, rating, number of reviews or other result. Google is not a party to this Agreement and does not sponsor or endorse ' + A + '.</p>',
    '<p>(d) <strong>Fee.</strong> This service costs <strong>' + m + ' per month</strong>, billed monthly in advance, starting on the day Client gives ' + A + ' manager access to the profile. It is separate from and in addition to ' + (opts.separate || 'every other fee in this Agreement') + '. It is charged to the payment method Client keeps on file with ' + A + ', or invoiced by email when there is none. If a payment for it is unpaid fifteen (15) days after it is due, ' + A + ' may pause the service until it is paid.</p>',
    '<p>(e) <strong>Ending it.</strong> This service runs month to month' + (opts.term ? ' and is not part of the ' + (opts.term === "initial" ? 'initial term' : 'Committed Term') : '') + '. Either party may end it with thirty (30) days&rsquo; written notice without ending the rest of this Agreement, and no early termination amount applies to it. It also ends when the rest of this Agreement ends. When it ends, ' + A + ' stops managing the profile and removes its own access. Fees for a month already started are not refunded.</p>',
  ];
}

// 🔴 v7 (5 Oct 2026): AUTOMATIC GOOGLE REVIEW REQUESTS, AND FEATURES A CLIENT DECLINED.
// Bryson, 2026-10-05: "is there a safeguard incase a client doesnt want it so its not added into
// the contract". Two rules decide what an agreement lists, here and nowhere else:
//  1. A feature added to a package after a contract went out is not in that contract. The
//     agreement renders fresh every time it is opened, so without this gate adding review
//     requests to the packages would have quietly added a line to agreements already signed.
//  2. A feature the client declined (`declinedFeatures`) is left out. The list is FROZEN when the
//     agreement is sent (`contractOmits`), for the same reason: flipping the switch after signing
//     must not rewrite what they signed. A voided or declined envelope froze nothing.
const FEATURE_FROM_VERSION = { review_requests: 7 };
function omittedFeaturesOf(cl) {
  cl = cl || {};
  const dead = !cl.contractSigned && /^(voided|declined)$/i.test(String(cl.docusignStatus || ""));
  const frozen = (cl.contractSigned || (cl.docusignSentAt && !dead)) && Array.isArray(cl.contractOmits);
  const list = frozen ? cl.contractOmits : (Array.isArray(cl.declinedFeatures) ? cl.declinedFeatures : []);
  return list.map(String);
}
function contractFeatureIds(cl) {
  cl = cl || {};
  const v = termsVersionOf(cl), off = omittedFeaturesOf(cl);
  return (PKG_FEATURES[cl.packageId] || []).filter((fid) => v >= (FEATURE_FROM_VERSION[fid] || 0) && off.indexOf(fid) < 0);
}


const makeContractHTML=(cl,pkg,LOGO)=>{
  const esc=(s)=>String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
  const money=(n)=>"$"+Number(n||0).toLocaleString();
  const pl=PER_LEAD[cl.niche];
  const feats=contractFeatureIds(cl).map(fid=>{const f=ALL_FEATURES.find(x=>x.id===fid);return f?'<li>'+f.label+'</li>':''}).join('');
  // Effective monthly = the agreed rate (term-priced at renewal) when set, else the standard package rate.
  // v9: no monthly minimum, whatever the old field says (KB complete-plan). Before v9, the agreed rate.
  const v9 = termsVersionOf(cl) >= 9, complete = planOf(cl) === "complete";
  const planFee = planFeeOf(cl), planFeeAfter = planFeeAfterTermOf(cl), freeMonth = foundingFreeMonthOf(cl), prepay = planPrepayOf(cl);
  // Complete WITH a website (service businesses) or for an online store (no website, 3 months). And the setup a v9
  // client would pay back for leaving in the first 3 months (zero when they paid it, or on the website Complete plan).
  const store = isStorePkgId(cl), completeSite = complete && !store;
  const waivedSetup = v9 && !completeSite ? waivedSetupOf(cl, pkg) : 0;
  const effMonthly = v9 ? 0 : (cl.billingMonthly!=null ? Number(cl.billingMonthly) : ((pkg&&pkg.price)||0));
  const stdMonthly = (pkg&&pkg.price) || effMonthly;      // the Standard (3-month) Rate
  // Setup fee honors a manual adjustment (billingSetup), including an explicit $0 waiver.
  const setupFee   = agreedSetupOf(cl, pkg);
  const termMo     = v9 ? firstTermMonths(cl) : (cl.contractTermMonths || 3);
  const clientName = esc(cl.name), signerName = esc(cl.contactName||"Authorized Signatory");
  // Set only when the OS knows it was signed. `contractSignedAt` is written by the DocuSign
  // watcher from the envelope's own completion time, so it is the real date, not "today".
  const signedOn = (cl.contractSigned && cl.contractSignedAt)
    ? new Date(cl.contractSignedAt).toLocaleDateString("en-US",{month:"long",day:"numeric",year:"numeric"})
    : "";
  const agreementNo= esc(String(cl.id||"").slice(-8).toUpperCase() || "—");
  // Section numbering: 1 Services, 2 Term, 3 Fees are fixed; Per-Lead (if any) and
  // Performance Bonus (if any) slot in after 3; everything later shifts accordingly.
  // 2026-08-18 pricing model: there is no management fee. The Monthly Minimum is a
  // FLOOR and the Performance Fee counts toward it — whichever is higher is the whole
  // fee for that month, never both. Lead gen bills per qualified lead; e-commerce bills
  // a percentage of ad spend, because a store has no lead to count.
  // 🔴 The CLIENT'S rate, falling back to the package's standard. Bryson, 2026-09-02, on the
  // longer-term discount: *"What do we do for the e-commerce then"*. A store has no per-lead
  // rate to discount, so its performance fee is this percentage, and until now it lived only
  // on the package with no way for a client to be on a different one. Renewal writes
  // `billingSpendPct`; the package number stays the standard rate everything is quoted from.
  // 🔴 BILLING BASIS IS A CHOICE ON A STORE, THE SAME WAY PLATFORM IS A CHOICE, NOT A PRICE.
  //
  // A store's standard performance fee is a percentage of ad spend, because most stores cannot
  // cleanly attribute a sale. A store that CAN can be billed per qualified sale instead, which
  // is a stronger offer ("you only pay for results") at the same tier, the same monthly minimum
  // and the same setup. Which one a client gets is a sales decision, not a tier decision.
  //
  // 🔴 AND EXACTLY ONE OF THEM RENDERS. Flipping the switch on a percentage package used to
  // produce a contract that charged 15% of ad spend in clause 4.2 while clause 4.1 promised the
  // client owed nothing in a month with no Qualified Sales, and 4.4 explained how SALE COUNTS
  // were tallied for a fee that is not based on counts at all. Three clauses, three different
  // deals, in one document somebody signs. Two performance fees in one agreement is the single
  // worst thing this file can produce, so the sale basis SUPPRESSES the percentage rather than
  // sitting beside it.
  // Read straight off the client, because `W` is built below and this decides its input.
  const saleBasis = String((cl && cl.billingResultKind) || "") === "sale";
  const pctFee   = (!saleBasis && pkg && pkg.pricingModel === "ad_spend_pct")
    ? (cl.billingSpendPct!=null ? Number(cl.billingSpendPct) : (Number(pkg.adSpendPct)||0))
    : 0;
  const perLeadFee = (pkg && (pkg.pricingModel === "per_lead" || (saleBasis && pkg.pricingModel === "ad_spend_pct")))
    ? (cl.billingPerLead!=null ? Number(cl.billingPerLead) : (saleBasis ? 0 : (pl||0)))
    : 0;
  // 🔴 WHAT THE CLIENT IS ACTUALLY BILLED FOR, WHEN IT IS NOT A LEAD.
  //
  // Bryson, 2026-09-16, on Air Suds: the customer *"just buy[s] through website no forms or
  // contacting him"*. The Qualified Lead definition below is a form submission, a tracked
  // call, or a chat. **Not one of those can ever happen on that account**, so sending this
  // agreement as-is would have had a client sign a document in which the billable event is
  // impossible. Bryson had already told the owner "you only pay for results", so the fee has
  // to sit on a real result — for a shop that is a SALE.
  //
  // 🔴 THE MECHANIC IS UNCHANGED, AND THAT IS THE POINT. A count multiplied by a rate, billed
  // in arrears, floor absorbed. Only the NAME of the thing counted and its DEFINITION differ,
  // so `billingPerLead` still carries the rate and every existing calculation is untouched.
  // Adding a third pricing model would have meant a new branch at fifteen call sites, and
  // fifteen chances to get one wrong.
  //
  // The definition is per client, because what counts as a sale worth paying for is the
  // client's own commercial question (Air Suds: a subscription sign-up or a bulk order, never
  // a single bottle). It is required before the agreement can be sent — see `contractGaps`.
  const W = resultWords(cl);
  const hasPerf  = pctFee > 0 || perLeadFee > 0;
  // Results-only: performance fee, no floor. Mirrors index.html — see the note there.
  const introOnly = hasPerf && effMonthly === 0;
  // A one-time build (Launch & Hand Off) has no monthly fee, no performance fee and no
  // committed term. Sections 2, 3 and 4 swap WHOLESALE rather than being patched with
  // conditionals — a half-adapted agreement reads worse than either version and is the
  // kind of document a dispute turns on.
  const oneTime  = !!(pkg && pkg.pricingModel === "one_time");

  // ── 🔴 WHICH VERSION OF THE TERMS THIS CLIENT IS ON ───────────────────────────
  // Bryson, 2026-09-02: *"make sure in the contract from now on say something like if a
  // client fails to respond, complete intake form, etc. the contract is voided and there is
  // a fee charged as well (this will be for future clients not Sebastian until he renews
  // his contract)"*.
  //
  // 🔴 A SIGNED AGREEMENT MUST NEVER GAIN A CLAUSE IT WAS NOT SIGNED WITH. This document
  // renders FRESH every time anyone opens it, in the portal and in the OS, so adding a
  // section unconditionally would put new obligations into a contract a client already put
  // their name to, retroactively and silently. That is the worst thing this file can do.
  //
  // So terms are VERSIONED. Version 1 is everything signed before 3 September 2026, which
  // today is exactly one client. Version 2 adds the delay-and-abandonment section below.
  // The version is read from the record when it is set, and otherwise inferred: unsigned
  // means the newest terms, signed-before-the-cutoff means the terms of that day.
  //
  // 🔴 RENEWAL MUST STAMP THE NEW VERSION, and the inference alone cannot do it, because
  // renewing sets `contractSigned` again but leaves `contractSignedAt` on the original
  // signature date. Without the stamp, a client who signed under v1 would stay on v1 for
  // ever, which is not what "not Sebastian until he renews" means. ContractTabContent
  // writes `contractTermsVersion` on renewal.
  // 🔴 THE NEWEST VERSION, AND IT MUST BE BUMPED WITH EVERY NEW CLAUSE. This was written as
  // a literal 2 when versioning was introduced, and adding v3 the next day left every new
  // client silently on v2: the clause was in the file, gated correctly, and reached nobody.
  // Nothing failed, nothing looked wrong, and an unsigned contract simply did not contain
  // the term Bryson had asked for. A default that names a specific version goes stale the
  // moment a version is added, which is exactly when nobody is looking at it.
  const termsVersion = termsVersionOf(cl);
  const hasAbandon = termsVersion >= 2;
  // v3 — early cancellation costs the remaining term rather than one month.
  const hasFullTermExit = termsVersion >= 3;
  // v10 (Bryson, 2026-12-13: "instead of sending ads and landing pages for approval we just send them copies because
  // sending for approval makes no sense it just makes more work for the client when they are paying us to do that work").
  // Ads and landing pages go live without the client's approval and the client gets a copy; they may only say what the
  // client gave us in writing (the Business Facts); spend beyond the signed Client Ad Budget still needs their yes.
  // Clients signed before v10 keep their approval rights until they renew. KB live-copies.
  const hasLiveCopies = termsVersion >= 10;
  // v5 — the Start Date is the day the ads go live, and the Effective Date splits off from it.
  // 🔴 Declared HERE rather than beside the rest of the v5 block below, because the Client
  // Delay clause is assembled before that point and reads it. A gate that is out of scope where
  // it is read throws on render, which is at least loud; a gate that silently reads undefined
  // would have shipped the wrong clause.
  // 🔴 AND WHETHER THIS PARTICULAR CLIENT'S DATE IS A PROMISE OR AN ESTIMATE.
  //
  // Bryson, 2026-09-17: *"make sure that there is an option to put estimated or exact start
  // date"*. Most launches wait on a client handing over an ad account, so an estimate is the
  // honest default. But some have a real fixed date somebody has committed to, a seasonal push
  // or a product drop, and printing "the day the ads go live, estimated 14 November" on one of
  // those is wrong in the other direction: it reads as though the date is not binding when both
  // sides have agreed that it is.
  //
  // `startDateFirm` is per client and affects ONLY the Start Date. The Effective Date stays the
  // signature date either way, because that split exists so the handover clock starts when the
  // client actually has something to hand over, which is true regardless.
  const firmStart = !!cl.startDateFirm;
  const eventStart = termsVersion >= 5 && !firmStart;
  const dAb = hasAbandon ? 1 : 0;

  const nBase = 3 + (hasPerf?1:0) + (oneTime?1:0);
  const nAd=nBase+1, nResp=nBase+2, nAband=nBase+3,
        nNoG=nBase+3+dAb, nTerm=nBase+4+dAb, nIP=nBase+5+dAb, nConf=nBase+6+dAb,
        nData=nBase+7+dAb, nLiab=nBase+8+dAb, nInd=nBase+9+dAb, nRel=nBase+10+dAb,
        nLaw=nBase+11+dAb, nGen=nBase+12+dAb;
  // v9 Complete: its own section straight after General (Google profile care is inside it, so never an add-on too).
  const nComp = nGen+1;

  // 🔴 The fee is framed as amounts already earned plus reserved capacity, NOT as a penalty,
  // and that framing is the difference between a clause that holds and one a court strikes
  // out. A flat punishment for walking away is unenforceable in most US states unless it is
  // a genuine estimate of loss. The setup fee pays for work already done, and the monthly
  // minimum reflects a slot held open while other work was turned away. Both are real.
  const abandonHTML = !hasAbandon ? "" : (
    '<h2>'+nAband+'. Client Delay and Abandonment</h2>'
   +'<p>(a) Agency cannot begin or continue work without the intake information, account access, and approvals described above. Client will provide these within fourteen (14) days of the Effective Date, and will respond to Agency reasonably promptly after that.</p>'
   +'<p>(b) If Client has not provided them, or does not respond to Agency for fourteen (14) consecutive days, Agency will send a written reminder to the email address on page one. If the outstanding items are still not provided within ten (10) days after that reminder, Agency may end this Agreement immediately by written notice.</p>'
   +(oneTime
     ? '<p>(c) If this Agreement ends under (b), the build fee is earned in full and is not refundable, and any unpaid balance for work already performed remains payable. Agency has reserved build capacity and turned away other work for this engagement, so these amounts reflect that reservation and the work done, not a penalty.</p>'
     : v9
     ? '<p>(c) If this Agreement ends under (b), any Setup Fee is earned in full and is not refundable, and fees already accrued remain payable'+(completeSite?', together with the remaining website build amount under Section '+nComp+'(c)':'')+'. Agency has reserved capacity and turned away other work for this engagement, so these amounts reflect that reservation and the work done, not a penalty.</p>'
     : '<p>(c) If this Agreement ends under (b), the setup fee is earned in full and is not refundable, and the Monthly Minimum remains payable for each month or part month from the '+(termsVersion>=5?'Start Date':'Effective Date')+' to the date this Agreement ends. Agency has reserved capacity and turned away other work for the committed term, so these amounts reflect that reservation and the work done, not a penalty.</p>')
   +'<p>(d) Nothing in this section obliges Agency to end this Agreement. Agency may instead pause work and extend the term by the length of the delay, on written notice. Time lost to Client delay does not count toward any Agency turnaround commitment.</p>'
   +'<p>(e) This section does not apply where the delay is caused by Agency, or by a platform outage or other event outside Client&rsquo;s reasonable control.</p>'
  );

  // ── 🔴 SPECIAL TERMS: THE ONLY PART OF THIS DOCUMENT ANYTHING ELSE MAY ADD TO ──
  // Bryson, 2026-09-02: *"I need a way for the ai to edit the contracts on the go before I
  // send them... I input the agreed upon price or any other details i want and the ai will
  // add them to the contract"*.
  //
  // The price already merges in (billingMonthly, billingSetup, contractTermMonths,
  // per-lead). What had nowhere to go was everything else he negotiates on a call: a first
  // month at half price, a free logo refresh, sixty days' notice instead of thirty.
  //
  // 🔴 THE RULE, AND IT IS THE WHOLE SAFETY MODEL: NOTHING MAY REWRITE THE SECTIONS ABOVE.
  // Additions land here, in one bounded, clearly-headed section, and nowhere else. A model
  // allowed to edit the body could quietly change the liability cap, the governing law or
  // the arbitration clause, and a signed contract is the last place on earth a silent
  // change should be possible. It also means an attorney review of the base document stays
  // valid: the base is fixed, and everything negotiated is in one place to read.
  //
  // Placed LAST and given precedence, which is how a rider works: a later clause that says
  // it controls is the standard, unambiguous way to vary an earlier one. Varying it in
  // place would leave two readings of the same section.
  // ── 🔴 v4: SHOWCASE RIGHTS, AND THE PROMISE THAT MAKES THEM ACCEPTABLE ──
  // Bryson, 2026-09-04: *"should we also add in future contracts that we are able to use any
  // work we've done for content purposes or whatever purposes but will not sell information"*.
  //
  // v1-v3 carried a single vague line about "portfolio rights". That is too thin to rely on
  // for the thing he actually wants to do, which is publish the landing pages, the ads and
  // the process as case studies and content.
  //
  // 🔴 THE CARVE-OUT IS NOT A COURTESY, IT IS WHAT MAKES THE REST SIGNABLE. Every lead this
  // agency generates is a real person's name, email and phone number, held on the client's
  // behalf. Saying in the contract, in words a normal person can read, that those are never
  // used, shared or sold is what lets a client agree to the rest without a lawyer. It also
  // happens to be what BoldLine already does, so writing it down costs nothing.
  //
  // Three more limits, each one there because it is the objection a real client would raise:
  // their confidential business information stays out; results can be shown without naming
  // them; and any single item can be pulled on request. A clause people sign beats a broader
  // clause they argue about.
  const hasShowcase = termsVersion >= 4;
  // 🔴 v5 — THE START DATE IS AN EVENT, NOT A GUESS.
  //
  // Bryson, 2026-09-17: *"yea do that"*, on stopping a guessed date from costing an amendment
  // every time a launch slips. Until v5 the Key Terms named a date somebody picked before
  // anyone knew when the client would hand over their ad account, and that date is an operative
  // term of a signed, frozen PDF. Moving it needed a signed amendment, which this agreement
  // itself requires (the email carve-out covers only upgrades and renewals). It happened to
  // Stencil & Thread, who were given the concession by hand, and was about to happen to the
  // next client. Twice is a pattern, so it became the wording.
  //
  // From v5 the Start Date IS the day the first campaign begins delivering. A slip is the
  // agreement working as written rather than a change to it, so there is nothing to amend and
  // nothing to re-sign. `ads-sync` recognises that day from the platforms' own spend reporting
  // and records it (see netlify/lib/campaign-live.mjs).
  //
  // 🔴 AND THE EFFECTIVE DATE SPLITS OFF FROM IT. Before v5 both were the same field, which had
  // the intake clock running from a date AFTER the day we need the intake in order to launch at
  // all. From v5 the agreement takes effect on signature, where the fourteen-day handover clock
  // belongs, and the TERM starts when the ads do, where the fees belong.
  const liveOn = eventStart && cl.campaignLiveAt
    ? new Date(cl.campaignLiveAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
    : "";
  const startCell = !eventStart
    ? (esc(cl.contractStart) || "\u2014")
    : liveOn
      ? esc(liveOn)
      : (cl.contractStart
        ? "The day the ads go live<br><span style=\"font-size:9px;color:#666\">estimated " + esc(cl.contractStart) + "</span>"
        : "The day the ads go live");
  const endCell = !eventStart
    ? (esc(cl.contractEnd) || "\u2014")
    : (liveOn || !cl.contractEnd)
      ? (esc(cl.contractEnd) || "\u2014")
      : monthsLabel(termMo) + " after the Start Date<br><span style=\"font-size:9px;color:#666\">estimated " + esc(cl.contractEnd) + "</span>";
  // 🔴 AN OPT-OUT, so a client who refuses never costs the deal. Recorded on the client rather
  // than negotiated into Special Terms, because this is a yes/no at signing, not a rider.
  const showcaseOptOut = !!cl.showcaseOptOut;
  const showcaseHTML = showcaseOptOut
    ? '<p>(c) <strong>Showcase rights.</strong> Client has not granted Agency the right to publish work produced under this Agreement. Agency will not identify Client publicly or display work produced for Client without Client&rsquo;s prior written consent.</p>'
    : ('<p>(c) <strong>Showcase and case study rights.</strong> Client grants Agency a perpetual, worldwide, royalty-free right to reproduce and display the work Agency produced under this Agreement, including landing pages, advertisements, creative assets and campaign structure, together with Client&rsquo;s business name and logo, for the purpose of describing Agency&rsquo;s services. This includes screenshots, recordings, written case studies, social and email content, and Agency&rsquo;s website and portfolio.</p>'
      +'<p>(d) <strong>Client data is never used.</strong> This right does not extend to any lead, customer or contact information. Agency will not publish, share, license or sell the personal information of Client&rsquo;s leads or customers, including names, email addresses, telephone numbers and any message they submitted, to any third party for any purpose. Agency processes that information solely to deliver the services under this Agreement.</p>'
      +'<p>(e) <strong>What is excluded.</strong> This right does not extend to Client&rsquo;s Confidential Information, including Client&rsquo;s costs, margins, supplier terms, pricing to its own customers, or anything Client identifies in writing as confidential.</p>'
      +'<p>(f) <strong>Results.</strong> Agency may publish performance results achieved under this Agreement. On Client&rsquo;s written request, Agency will describe Client generically rather than by name in any material that includes those results.</p>'
      +'<p>(g) <strong>Removal.</strong> On Client&rsquo;s written request Agency will, within thirty (30) days, stop publishing any specified item and remove it from material Agency controls. Agency is not required to recall material already distributed or printed.</p>');

  // ── 🔴 v8: THE GOOGLE PROFILE CARE ADD-ON (KB `addon-billing`) ──
  // Its own numbered section, placed after General and before Special Terms so nothing above it moves,
  // and only when this agreement carries it (`addOnsOf`: ticked when sent, v8 or later, never a hand-off).
  // The fee says in this agreement's own words that it never counts toward the Minimum or the
  // Performance Fee, because "whichever is higher, never both" must not quietly absorb $130.
  const gbpAdd = oneTime ? null : (addOnsOf(cl).filter(a => a.id === "gbp_care")[0] || null);
  // 🔴 Special Terms used to take nBase+13, which is the SAME number as General on every v2+ agreement
  // (General is nBase+12+dAb). Fixed from v8 only: an agreement already sent keeps the number it went out with.
  const nAdd = termsVersion >= 8 ? nGen+1 : nBase+13;
  const addOnHTML = !gbpAdd ? "" : (
    '<h2>'+nAdd+'. Add-On Service: Google Business Profile Care</h2>'
   +gbpCareClauses(gbpAdd.monthly, { agency: "Agency", term: v9 ? "initial" : true,
      separate: introOnly ? 'every other fee in this Agreement, and is not part of the Performance Fee'
        : hasPerf ? 'every other fee in this Agreement, and does not count toward the Monthly Minimum or the Performance Fee'
        : 'every other fee in this Agreement, and does not count toward the Monthly Minimum' }).join('')
  );
  // ── 🔴 v9: THE COMPLETE PLAN (KB complete-plan). One agreement for the ads AND the always-on work, so the client
  // signs once and pays one bill. The website build is waived on the 12-month term; leaving early pays the rest of
  // it. Google profile care reuses the add-on's conduct clauses word for word (what Agency does, the client's
  // profile, reviews earned never bought), so the two can never promise different things.
  const completeStoreHTML = !(complete && store) ? "" : (
    '<h2>'+nComp+'. The Complete Plan for Online Stores</h2>'
   +'<p>(a) <strong>What it adds.</strong> In addition to the advertising services above, Agency will provide the following for as long as this Agreement continues:</p>'
   +'<ul>'
   +'<li><strong>Shop pages for the ads:</strong> landing pages built for Client&rsquo;s campaigns that send shoppers straight to Client&rsquo;s own online store. Agency does not build or run the store itself.</li>'
   +'<li><strong>Emails to Client&rsquo;s past buyers</strong> inviting them back, sent under Client&rsquo;s business name, only to customers Client provides and confirms it may email, each with an unsubscribe link that Agency honors.</li>'
   +'<li><strong>Google Business Profile care,</strong> if Client has a location customers visit, on the terms in paragraph (c).</li>'
   +'</ul>'
   +'<p>(b) <strong>Complete Plan Fee.</strong> <strong>'+money(planFee)+' per month</strong>, billed monthly in advance from the Start Date. It covers everything in paragraph (a). It is separate from and in addition to the Performance Fee in Section 4, and it never counts toward or against it. After the initial term it continues month to month at the same fee.</p>'
   +gbpCareClauses(0, { agency: "Agency" }).slice(0, 3).map(function (p, i) { return p.replace(/^<p>\(([a-c])\)/, '<p>(c)('+['i','ii','iii'][i]+')'); }).join('')
   +'<p>(d) <strong>Ending the Complete Plan.</strong> The Complete Plan is part of this Agreement and ends with it. To keep only the advertising services, the parties sign a new agreement for them.</p>'
  );
  const completeHTML = !completeSite ? "" : (
    '<h2>'+nComp+'. The Complete Plan</h2>'
   +'<p>(a) <strong>What it adds.</strong> In addition to the advertising services above, Agency will provide the following for as long as this Agreement continues:</p>'
   +'<ul>'
   +'<li><strong>A website</strong> of up to '+COMPLETE_PLAN.pages+' pages (Home, Services, About, Reviews and Contact), written by Agency from what Client tells it, in a design Client chooses from Agency&rsquo;s designs, with two (2) rounds of changes before it goes live. It goes live only once Client approves it.</li>'
   +'<li><strong>Hosting and care:</strong> Agency keeps the website online, secure and up to date, and makes up to '+COMPLETE_PLAN.careEdits+' small changes a month (such as text, photos, hours or prices) when Client asks. Larger changes are quoted first.</li>'
   +'<li><strong>Google Business Profile care,</strong> on the terms in paragraph (e).</li>'
   +'<li><strong>A blog</strong> on the website with about '+COMPLETE_PLAN.blogPostsPerMonth+' articles a month written by Agency. Client may read, edit or hold any article before it is published.</li>'
   +'<li><strong>Emails to Client&rsquo;s past customers</strong> inviting them back, sent under Client&rsquo;s business name, only to customers Client provides and confirms it may email, each with an unsubscribe link that Agency honors.</li>'
   +'<li><strong>Online booking</strong> on the website, with optional deposits paid to Client through Client&rsquo;s own payment account. Agency never holds Client&rsquo;s customers&rsquo; money.</li>'
   +'</ul>'
   +'<p>(b) <strong>Complete Plan Fee.</strong> <strong>'+money(planFee)+' per month</strong>, '+(prepay?'paid for the whole initial term in advance as set out in paragraph (c)':'billed monthly in advance from the Start Date')+'. It covers everything in paragraph (a). It is separate from and in addition to the Performance Fee in Section 4, which is charged only for results as set out there, and it never counts toward or against the Performance Fee. '+(planFeeAfter<planFee?'Once the initial term is complete the website build is paid back, so the Complete Plan Fee <strong>drops to '+money(planFeeAfter)+' per month</strong> from the first month after the initial term and continues month to month at that fee. Nothing else in paragraph (a) changes.':'After the initial term it continues month to month at the same fee.')+'</p>'
   +'<p>(c) <strong>The website build fee is waived.</strong> Agency&rsquo;s standard fee to build this website is '+money(COMPLETE_PLAN.buildWaived)+'. Agency builds it at no charge because Client commits to the twelve (12) month initial term. '+(prepay
      ? '<strong>Paid in advance.</strong> Client has chosen to pay the Complete Plan Fee for the whole initial term up front: <strong>'+money(prepay.total)+'</strong> for the twelve (12) months, which is '+money(prepay.saves)+' less than twelve monthly payments of '+money(planFee)+'. It is due before work begins and is paid through the payment link Agency sends. The Performance Fee is still billed monthly as set out in Section 4. Because the initial term is paid in full, nothing further is owed for the build if this Agreement ends early. If Client ends it early, the prepaid amount is not refunded. If Agency ends it early, or it ends because of Agency&rsquo;s uncured breach, Agency refunds '+money(prepay.perMonth)+' for each whole month of the initial term remaining after the date it ends.</p>'
      : 'If this Agreement ends before the initial term is complete, for any reason other than Agency&rsquo;s uncured breach or Agency ending it early, Client pays the part of that fee not yet earned: <strong>'+money(COMPLETE_PLAN.exitPerMonth)+' for each month of the initial term remaining</strong>, any part of a month counting as a whole month. Once the initial term is complete, nothing further is owed for the build.</p>')
   +'<p>(d) <strong>Ownership of the website.</strong> Client&rsquo;s domain stays registered to Client at all times. The words, logo and photos on the website are Client&rsquo;s. If this Agreement ends, Agency will, once any amount owed under paragraph (c) and Section '+nTerm+' is paid, send Client a copy of the website&rsquo;s pages and images to host anywhere, and tell Client which domain settings Agency made, then stop hosting it.</p>'
   +gbpCareClauses(0, { agency: "Agency" }).slice(0, 3).map(function (p, i) { return p.replace(/^<p>\(([a-c])\)/, '<p>(e)('+['i','ii','iii'][i]+')'); }).join('')
   +'<p>(f) <strong>Ending the Complete Plan.</strong> The Complete Plan is part of this Agreement and ends with it. To keep only the advertising services, the parties sign a new agreement for them.</p>'
  );
  const nSpec = termsVersion >= 8 ? nGen+1+(gbpAdd?1:0)+(completeHTML||completeStoreHTML?1:0) : nBase+13;
  const specClauses = (cl.specialTerms && Array.isArray(cl.specialTerms.clauses) ? cl.specialTerms.clauses : [])
    .map(c => ({ heading: String((c&&c.heading)||"").trim(), text: String((c&&c.text)||"").trim() }))
    .filter(c => c.text);
  const specialHTML = !specClauses.length ? "" : (
    '<h2>'+nSpec+'. Special Terms</h2>'
   +'<p>The parties agreed the following additional terms for this engagement. Where these Special Terms conflict with any earlier section of this Agreement, these Special Terms control.</p>'
   + specClauses.map((c,i) =>
       '<p>('+String.fromCharCode(97+(i%26))+') '+(c.heading?'<strong>'+esc(c.heading)+'.</strong> ':'')+esc(c.text)+'</p>'
     ).join('')
  );

  const metaItem=(l,v)=>'<div class="meta-item"><div class="meta-label">'+l+'</div><div class="meta-value">'+v+'</div></div>';
  const meta =
    metaItem("Service Package",complete?(store?"Complete Plan for Online Stores, with ":"Complete Plan, with ")+((pkg&&pkg.name)||"—")+" advertising":((pkg&&pkg.name)||"—"))
   +metaItem("Advertising Platform",(pkg&&pkg.platform)||"—")
   +(oneTime
      ? metaItem("Total Fee",money(setupFee)+" one time")+metaItem("Ongoing Fees","None")
      : (complete?metaItem("Complete Plan Fee",(prepay?money(prepay.total)+" paid up front for the Initial Term":money(planFee)+"/mo")+(planFeeAfter<planFee?", then "+money(planFeeAfter)+"/mo after the Initial Term":"")):"")
        +metaItem("Monthly Minimum",introOnly?(v9?"None":"None during the Initial Term"):money(effMonthly)+"/mo")
        +metaItem("One-Time Setup Fee",setupFee>0?money(setupFee):(waivedSetup>0?(setupFreeTerms(cl)?"Free ("+money(waivedSetup)+" standard; due in full only if Client ends this Agreement during the Initial Term, Section "+nTerm+"(b))":"Waived ("+money(waivedSetup)+" standard; paid back in part if Client leaves in the first 3 months)"):"Waived")))
   +metaItem(v9?"Initial Term":"Committed Term",oneTime?"None (one-time project)":v9?monthsLabel(termMo)+", then month to month":monthsLabel(termMo))
   +metaItem("Start Date",startCell)
   +metaItem(v9?"Initial Term Ends":"End Date",endCell)
   +metaItem("Optimization Cadence",oneTime?"Two passes during the 30-day settle-in, then none"
       :((pkg&&pkg.optimizationFreq)==="weekly"?"Weekly":"Monthly"))
   +(perLeadFee?metaItem("Performance Fee",money(perLeadFee)+" "+W.per):"")
   +(pctFee?metaItem("Performance Fee",pctFee+"% of monthly ad spend"):"")
   +(freeMonth&&hasPerf?metaItem("Founding Client","No Performance Fee for the first thirty (30) days after the Start Date"):"")
   +(hasPerf?metaItem("How the two combine", v9
        ? (complete ? "No minimum. Performance Fees are added to the Complete Plan Fee, never counted against it." : "No minimum. The performance fee is the entire fee.")
        : introOnly
        ? "Nothing to combine. The performance fee is the entire fee."
        : "Whichever is higher, never both"):"")
   +(gbpAdd?metaItem("Add-On Service","Google Business Profile Care, "+money(gbpAdd.monthly)+"/mo, separate from the fees above"):"")
   +(cl.adBudget?metaItem("Client Ad Budget (paid to platforms)",esc(cl.adBudget)):(pkg&&pkg.adSpend?metaItem("Recommended Ad Budget (paid to platforms)",esc(pkg.adSpend)):""));

  // ONE section covers both billing models, because the RULE is the same in both:
  // the minimum is a floor, the performance fee counts against it, and the client pays
  // whichever is higher. Spelling that out is the point — the previous model billed a
  // retainer AND a per-lead fee, which is what a prospect turned down in writing.
  // 🔴 THE CLAUSE THAT MAKES A HAND-OFF HONEST. Without it the client has a signed
  // agreement for "advertising management services" and nothing in writing saying when
  // they stop, which is exactly the dispute a one-time product invites. It says what
  // they get, when the work ends, and that nothing recurring exists.
  const handoffSection = oneTime ? (
    '<h2>4. One-Time Build, Settle-In, and Handover</h2>'
   +'<p>4.1 <strong>This is a one-time project, not a retainer.</strong> Agency will build the Campaigns and the landing page described above inside Client&rsquo;s own advertising account, configure conversion and call tracking, and deliver the items listed in Section 1. <span class="caps">THERE IS NO MONTHLY FEE, NO PER-LEAD FEE, AND NO RECURRING CHARGE OF ANY KIND UNDER THIS AGREEMENT.</span></p>'
   +'<p>4.2 <strong>Settle-in period.</strong> For thirty (30) days after the Campaigns go live, Agency will perform two (2) optimization passes and remain available for questions about the build. This is included in the Total Fee.</p>'
   +'<p>4.3 <strong>Handover, and the end of Agency&rsquo;s obligations.</strong> At or before the end of the settle-in period Agency will deliver a written handover playbook covering the ongoing routine, the settings that must not be changed, and the warning signs to watch for, together with one (1) training call. <span class="caps">ON COMPLETION OF HANDOVER, AGENCY&rsquo;S OBLIGATIONS UNDER THIS AGREEMENT ARE FULLY DISCHARGED.</span> Agency will relinquish access to Client&rsquo;s advertising account and will not monitor, manage, optimize, or report on the Campaigns thereafter. Client is solely responsible for operating, funding, and maintaining the Campaigns from that point onward.</p>'
   +'<p>4.4 <strong>Credit toward managed services.</strong> If Client engages Agency on a managed monthly plan within six (6) months of the Effective Date, Agency will <strong>waive that plan&rsquo;s setup fee in full</strong>, in recognition that Client has already paid for the build. The credit is not redeemable for cash, does not reduce any monthly minimum or performance fee, and expires at the end of that six-month period.</p>'
  ) : '';
  const perfSection = hasPerf ? (
    (introOnly ? '<h2>4. Performance Fee</h2>' : '<h2>4. Monthly Minimum and Performance Fee</h2>')
   +(introOnly
      ? (v9
        ? '<p>4.1 <strong>How the Performance Fee works.</strong> <span class="caps">THERE IS NO MONTHLY MINIMUM.</span> For each calendar month, Agency&rsquo;s fee for the advertising services is the Performance Fee for that month, calculated as set out below'+(complete?', and it is separate from and in addition to the Complete Plan Fee':'')+'. '+(perLeadFee?'If the Campaigns produce no '+W.many+' in a month, <strong>Client owes no Performance Fee for that month</strong>.':'If there is no advertising spend in a month, <strong>Client owes no Performance Fee for that month</strong>.')+' This applies for the whole of this Agreement, including after the initial term.</p>'
        : '<p>4.1 <strong>How the monthly fee is calculated.</strong> <span class="caps">THERE IS NO MONTHLY MINIMUM DURING THE INITIAL TERM.</span> For each calendar month of the Initial Term, Agency&rsquo;s entire fee is the Performance Fee for that month, calculated as set out below. If the Campaigns produce no '+W.many+' in a month, <strong>Client owes Agency nothing for that month</strong>. From any renewal term onward a Monthly Minimum will apply at the rate quoted by Agency at the time of renewal, and Client is under no obligation to renew.</p>')
      : '<p>4.1 <strong>How the monthly fee is calculated.</strong> For each calendar month, Agency&rsquo;s fee is the <strong>greater of</strong> (a) the Monthly Minimum stated in the Key Commercial Terms, or (b) the Performance Fee for that month. <span class="caps">THE TWO ARE NEVER CHARGED TOGETHER.</span> If the Performance Fee is less than the Monthly Minimum, Client pays the Monthly Minimum and nothing further. If the Performance Fee is greater, Client pays the Performance Fee and the Monthly Minimum is absorbed into it.</p>')
   +(perLeadFee ? (
      '<p>4.2 <strong>Performance Fee ('+W.per+').</strong> The Performance Fee for a month is the '+W.feeName+' stated above multiplied by the number of '+W.many+' generated by the Campaigns in that month. '+W.defn+'</p>'
    ) : (
      '<p>4.2 <strong>Performance Fee (percentage of ad spend).</strong> The Performance Fee for a month is the percentage stated above of Client&rsquo;s total advertising spend across the Campaigns for that month, as reported by the advertising platforms. Advertising spend is paid by Client directly to the platforms and is never held or advanced by Agency; the percentage is a measure of Agency&rsquo;s fee, not a charge for or markup on ad spend.</p>'
    ))
   +(introOnly
      ? (complete
        ? '<p>4.3 <strong>Billing mechanics.</strong> '+(prepay?"The Complete Plan Fee for the initial term is paid in advance in one payment under Section "+nComp+"(c), and after the initial term it is billed monthly in advance. ":"The Complete Plan Fee is billed monthly in advance under Section "+nComp+". ")+'Performance Fees are not billed in advance: after each month closes, Agency calculates the Performance Fee for that month and adds it to the next invoice'+(prepay?" (during the initial term, a monthly invoice of its own)":"")+'. The two are separate, and neither counts toward or against the other.</p>'
        : '<p>4.3 <strong>Billing mechanics.</strong> Nothing is billed in advance. After each month closes, Agency calculates the Performance Fee for that month and it is charged on the next invoice. Client is billed in arrears, for results already delivered.</p>')
      : '<p>4.3 <strong>Billing mechanics.</strong> The Monthly Minimum is billed in advance at the start of each billing period. After the month closes, Agency calculates the Performance Fee; if it exceeds the Monthly Minimum already billed, <strong>only the difference</strong> is added to the next invoice. Client will never be invoiced both amounts in full for the same month.</p>')
   +(perLeadFee
      ? '<p>4.4 '+W.countNoun+' are calculated from '+W.countSource+'. If Client believes a '+W.itNoun+' was incorrectly counted, Client must notify Agency in writing within ten (10) days of the invoice date; Agency will review in good faith and credit any '+W.itNoun+' it reasonably determines was not a '+W.one+'. Invoices not disputed within that period are deemed accepted. '+W.warranty+'</p>'
      : '<p>4.4 Ad-spend figures are taken from the advertising platforms&rsquo; own reporting, which is the definitive measurement for this purpose. If Client believes a month&rsquo;s figure is wrong, Client must notify Agency in writing within ten (10) days of the invoice date and Agency will review in good faith. Invoices not disputed within that period are deemed accepted. <strong>Performance Fees compensate campaign management only; Agency does not warrant any particular level of sales, revenue, or return on ad spend.</strong></p>')
   +(freeMonth
      ? '<p>4.5 <strong>Founding client: the first month is free.</strong> No Performance Fee is charged for '+(perLeadFee?W.many+' generated':'advertising spend incurred')+' during the first thirty (30) days after the Start Date. This applies once, to the first thirty days only, and Client still pays its advertising spend directly to the platforms.</p>'
      : '')
  ) : '';
  // Section numbers after the conditional ones stay fixed by rendering both slots
  // (empty string when absent) and numbering the rest from 6 onward.
  const css='body{font-family:Georgia,"Times New Roman",serif;font-size:12.5px;line-height:1.75;color:#191919;background:#fff;padding:34px 38px;max-width:100%;word-break:break-word}'
   +'.hd{display:flex;align-items:center;gap:14px;border-bottom:3px solid #C8A84B;padding-bottom:14px;margin-bottom:6px}'
   +'.hd img{width:52px;height:52px;object-fit:contain}'
   +'.hd .co{font-size:21px;font-weight:700;letter-spacing:.04em;color:#111}.hd .co span{color:#8B6914}'
   +'.hd .tag{font-size:10px;text-transform:uppercase;letter-spacing:.14em;color:#8B6914;margin-top:2px}'
   // 🔴 The wordmark needs 204px on one line. Inside the portal's iframe the contract is
   // only 274px wide on a 360px phone and 304px on a 390px one, so BOLDLINE and MEDIA
   // split across two lines beside the logo and read as a squeeze rather than a mark.
   // Below 460px it becomes a centred stack, which is what a letterhead does anyway.
   // Print is unaffected: a sheet of paper is ~816px, so it keeps the row.
   +'@media(max-width:460px){.hd{flex-direction:column;text-align:center;gap:8px;padding-bottom:12px}.hd img{width:46px;height:46px}}'
   // And a second step for the narrowest phones: at a 360px screen the contract is only
   // 274px wide, which still leaves the 21px wordmark ~22px short of fitting on one line.
   +'@media(max-width:380px){.hd .co{font-size:18px}.hd .tag{font-size:9px;letter-spacing:.1em}}'
   // 🔴 THESE BREAKPOINTS ARE THE CONTRACT'S OWN WIDTH, NOT THE PHONE'S. It renders in an
   // iframe, so the media query sees the frame: a 390px phone gives the contract 304px and
   // a 360px phone gives it 274px. A 340px cutoff therefore fired on ordinary phones and
   // shrank the wordmark to 14px when 18px fitted fine. 260px catches only a 320px screen,
   // which is where 18px genuinely will not fit.
   +'@media(max-width:260px){.hd .co{font-size:14px;letter-spacing:.02em}}'
   +'.docmeta{display:flex;justify-content:space-between;font-size:10px;color:#666;margin:8px 0 18px}'
   +'h1{font-size:17px;text-align:center;margin:6px 0 2px;letter-spacing:.02em}'
   +'.sub{text-align:center;font-size:11px;color:#666;margin-bottom:16px}'
   +'h2{font-size:12.5px;margin:20px 0 6px;color:#8B6914;text-transform:uppercase;letter-spacing:.05em;border-bottom:1px solid #e5e0d0;padding-bottom:4px;page-break-after:avoid}'
   +'.parties{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:14px;padding:12px;background:#f9f8f4;border:1px solid #e5e0d0;border-radius:4px}'
   +'.pl{font-size:9px;font-weight:700;text-transform:uppercase;letter-spacing:.08em;color:#8B6914;margin-bottom:4px}'
   +'.meta{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:14px}'
   +'.meta-item{padding:8px 10px;background:#f9f8f4;border:1px solid #e5e0d0;border-radius:4px}'
   +'.meta-label{font-size:9px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:#8B6914}'
   +'.meta-value{font-size:12.5px;font-weight:700;color:#1a1a1a}'
   +'ul{padding-left:18px;margin:6px 0;columns:2;column-gap:24px}li{margin-bottom:4px;font-size:11.5px;break-inside:avoid}'
   +'p{margin-bottom:9px;font-size:11.5px;text-align:justify}'
   +'.caps{font-weight:700}'
   +'.callout{padding:10px 12px;background:#faf6ea;border:1px solid #d9c98f;border-radius:4px;margin:8px 0;font-size:11.5px}'
   +'.sigs{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-top:18px;page-break-inside:avoid}'
   +'.sig-box{padding:12px;border:1px solid #e5e0d0;border-radius:4px}'
   +'.sig-done{border-bottom:1px solid #111;padding-bottom:3px;margin-bottom:5px;font-size:10.5px;font-style:italic;color:#8B6914}.sig-line{border-bottom:1px solid #1a1a1a;margin:26px 0 4px}'
   +'.ft{margin-top:22px;padding-top:10px;border-top:1px solid #e5e0d0;font-size:9px;color:#999;text-align:center}'
   +'@media print{body{padding:18px 22px}}';

  return '<!DOCTYPE html><html><head><meta charset="UTF-8"><style>'+css+'</style></head><body>'
   +'<div class="hd"><img src="'+LOGO+'" alt="BoldLine Media"><div><div class="co">BOLDLINE <span>MEDIA</span></div><div class="tag">Paid Advertising Management</div></div></div>'
   +'<div class="docmeta"><span>Agreement No. BLM-'+agreementNo+'</span><span>Effective Date: '+(termsVersion>=5 ? (signedOn ? esc(signedOn) : 'the date of last signature') : (esc(cl.contractStart)||'the date of last signature'))+'</span></div>'
   +'<h1>Advertising Services Agreement</h1>'
   +'<p class="sub">This Advertising Services Agreement (the &ldquo;Agreement&rdquo;) is entered into between the parties below and governs the services described herein.</p>'

   +'<h2>Parties</h2><div class="parties">'
   +'<div><div class="pl">Agency</div><strong>BoldLine Media LLC</strong><br>an Arizona limited liability company<br>Bryson Weiser, Owner<br>bryson@boldlinemedia.com<br>(&ldquo;Agency&rdquo;)</div>'
   +'<div><div class="pl">Client</div><strong>'+clientName+'</strong><br>'+signerName+'<br>'+esc(cl.email)+'<br>'+esc(cl.businessAddress)+'<br>(&ldquo;Client&rdquo;)</div></div>'

   +'<h2>Key Commercial Terms</h2><div class="meta">'+meta+'</div>'

   +'<h2>1. Services and Scope</h2>'
   +'<p>1.1 Agency will provide the paid-advertising management services included in the Service Package identified above (the &ldquo;Services&rdquo;), consisting of the following deliverables:</p>'
   +'<ul>'+feats+'</ul>'
   +'<p>1.2 The Services are limited to the Service Package selected. Work outside that scope (including additional platforms, campaigns, pages, or service tiers) requires a written package upgrade or separate agreement, at Agency&rsquo;s then-current rates. Agency may use subcontractors and automated tooling to perform the Services, and remains responsible for the Services performed.</p>'
   +(hasLiveCopies
     ? '<p>1.3 <strong>Creative, and the copies Client receives.</strong> Agency will determine campaign structure, targeting, bidding, and creative, including ad copy and landing pages, in its professional judgment. Ads and landing pages do not need Client&rsquo;s approval before they go live. Agency will send Client a copy of each new ad and landing page when it goes live, and on Client&rsquo;s request will change it, or take it down, within two (2) business days. Ads and landing pages will state only the prices, offers, service areas, credentials, results, and other facts about Client&rsquo;s business that Client has given Agency in writing, including through Agency&rsquo;s intake form or Client&rsquo;s portal (the &ldquo;Business Facts&rdquo;). Client will tell Agency promptly when a Business Fact changes, and is responsible for the Business Facts being true. No advertising spend will be initiated or increased beyond the Client Ad Budget stated in this Agreement, or a higher monthly amount Client later approves in writing, including in Client&rsquo;s portal. Where no Client Ad Budget is stated, no spend begins until Client approves one.</p>'
     : '<p>1.3 Agency will determine campaign structure, targeting, bidding, and creative in its professional judgment, subject to Client&rsquo;s approval rights over ad copy and landing-page content that names Client or makes claims about Client&rsquo;s products or services. No advertising spend will be initiated or increased without Client&rsquo;s sign-off on the associated budget.</p>')
   +(contractFeatureIds(cl).indexOf("review_requests")>=0
     ? '<p>1.4 <strong>Review requests.</strong> When Client provides the names and email addresses of its customers, Agency will email each one under Client&rsquo;s business name asking for a Google review, with no more than one reminder. Every customer receives the same request, with no screening for satisfied customers and no incentive offered. Client confirms it has the right to email the customers it provides. Agency includes an unsubscribe link in every email and honors every opt-out. <strong>Client may switch review requests off at any time</strong> by telling Agency in writing, including by email or text, and doing so changes no fee.</p>'
     : '')

   +(oneTime
     ? '<h2>2. Term</h2>'
       +'<p>2.1 This Agreement begins on the Start Date and <strong>ends automatically on completion of handover</strong> under Section 4.3. There is no minimum commitment, no renewal, no holdover, and no notice period, because there is no ongoing service to continue.</p>'
       +'<p>2.2 Client may engage Agency again at any time under a separate agreement. Nothing here obliges either party to do so.</p>'
     : (v9?'<h2>2. Term</h2>':'<h2>2. Term, Renewal, and Holdover</h2>')
   +(termsVersion >= 5
     ? (eventStart
       ? '<p>2.1 <strong>Start Date.</strong> This Agreement takes effect on the Effective Date. The <strong>Start Date</strong> is the date on which the first advertising campaign under this Agreement begins delivering, as recorded by the advertising platform. Any date shown in the Key Commercial Terms above is an estimate for planning and does not itself begin the term. Agency will confirm the Start Date to Client in writing once it occurs. The Committed Term runs from the Start Date.</p>'
       : '<p>2.1 <strong>Start Date.</strong> This Agreement takes effect on the Effective Date. The <strong>Start Date</strong> is the date shown in the Key Commercial Terms above, which the parties have agreed. The Committed Term runs from the Start Date.</p>')
       +(v9
         ? '<p>2.2 <strong>Initial term.</strong> The initial term is <strong>'+(completeSite?'twelve (12) months':'three (3) months')+'</strong> from the Start Date. '+(completeSite?'Agency builds Client&rsquo;s website at no charge in return for this commitment (Section '+nComp+').':'Client acknowledges that paid-advertising results need an initial period to learn and improve, and agrees to give the Campaigns that time.')+' No fee accrues before the Start Date.</p>'
           +'<p>2.3 <strong>After the initial term.</strong> When the initial term ends, this Agreement continues <strong>month to month</strong> on the same terms, with nothing further to sign and no renewal to agree, until either party ends it under Section '+nTerm+'.</p>'
         : '<p>2.2 The Committed Term is as shown above. <strong>The initial term is a minimum commitment of three (3) months</strong>; Client acknowledges that paid-advertising results require an initial optimization period and the pricing reflects that commitment. No Monthly Minimum accrues before the Start Date.</p>')
     : '<p>2.1 This Agreement begins on the Start Date and continues for the Committed Term shown above. <strong>The initial term is a minimum commitment of three (3) months</strong>; Client acknowledges that paid-advertising results require an initial optimization period and the pricing reflects that commitment.</p>')
   +(v9?'':'<p>'+(termsVersion>=5?'2.3':'2.2')+' At the end of any term, the parties may renew for a length of one (1), three (3), six (6), or twelve (12) months. The Monthly Minimum for a renewal depends on the renewal length selected: month-to-month service carries a premium over the standard three-month rate, and longer commitments receive a discounted rate, as quoted by Agency at the time of renewal. The rate for the current term is the Monthly Minimum stated in the Key Commercial Terms.</p>')
   +(v9?'':'<p>'+(termsVersion>=5?'2.4':'2.3')+' <strong>Holdover.</strong> If the term expires and the parties have neither renewed nor terminated, this Agreement continues on a month-to-month basis at Agency&rsquo;s then-current month-to-month minimum for the same Service Package, until either party terminates under Section '+nTerm+'. This prevents any interruption of live campaigns.</p>')
     )
   +(oneTime
     ? '<h2>3. Fees and Payment</h2>'
       +'<p>3.1 <strong>Total Fee.</strong> The Total Fee shown in the Key Commercial Terms is payable once, before build begins, and is the entire amount payable under this Agreement.</p>'
       +'<p>3.2 <strong>No recurring charges.</strong> <span class="caps">CLIENT IS NOT ENROLLED IN ANY SUBSCRIPTION.</span> No card or bank account is stored for recurring billing under this Agreement, and no monthly, per-lead, or percentage fee is or becomes payable.</p>'
       +'<p>3.3 <strong>Taxes.</strong> Fees are exclusive of all taxes. Client is responsible for any sales, use, VAT, GST, withholding, or similar taxes arising from the Services in Client&rsquo;s jurisdiction, excluding taxes on Agency&rsquo;s income.</p>'
       +'<p>3.4 <strong>No refunds once work has begun.</strong> The Total Fee compensates account configuration, research, and build labor actually performed, and is non-refundable once Agency has commenced work.</p>'
     : '<h2>3. Fees and Payment</h2>'
   +'<p>3.1 <strong>Setup Fee.</strong> Any one-time Setup Fee shown in the Key Commercial Terms is due before campaign build begins and is non-refundable once Agency has commenced work, as it compensates account configuration, research, and build labor actually performed.'+(setupFreeTerms(cl)&&waivedSetup>0?' Where the Key Commercial Terms show the Setup Fee as free, nothing is due before the build, and the standard Setup Fee becomes payable only as Section '+nTerm+'(b) provides.':'')+'</p>'
   +(introOnly
      ? (complete
        ? '<p>3.2 <strong>How and when Client is charged.</strong> The Complete Plan Fee is charged monthly in advance by automatic payment (credit card or ACH bank debit) through Agency&rsquo;s payment processor (Stripe), using the payment method Client places on file, and Client authorizes those recurring charges for as long as this Agreement continues. Performance Fees are charged in arrears, on the next invoice after the month in which they are earned. '+(perLeadFee?'A month that produces no '+W.many+' adds nothing to the Complete Plan Fee.':'A month with no advertising spend adds nothing to the Complete Plan Fee.')+' All amounts are in U.S. dollars; Client is responsible for any currency-conversion, bank, or international transaction fees charged by Client&rsquo;s own institutions.</p>'
        : '<p>3.2 <strong>How and when Client is charged.</strong> <span class="caps">THERE IS NO RECURRING SUBSCRIPTION AND NO CHARGE IS TAKEN IN ADVANCE.</span> After each month closes, Agency calculates the Performance Fee for that month and charges it by automatic payment (credit card or ACH bank debit) through Agency&rsquo;s payment processor (Stripe), using the payment method Client places on file. '+(perLeadFee?'A month that produces no '+W.many+' produces no charge.':'A month with no advertising spend produces no charge.')+' All amounts are in U.S. dollars; Client is responsible for any currency-conversion, bank, or international transaction fees charged by Client&rsquo;s own institutions.</p>')
      : '<p>3.2 <strong>Monthly Minimum.</strong> The Monthly Minimum is billed monthly in advance by automatic charge (credit card or ACH bank debit) through Agency&rsquo;s payment processor (Stripe). Client authorizes recurring charges for the duration of this Agreement, including any holdover period. All amounts are in U.S. dollars; Client is responsible for any currency-conversion, bank, or international transaction fees charged by Client&rsquo;s own institutions.</p>')
   +'<p>3.3 <strong>Taxes.</strong> Fees are exclusive of all taxes. Client is responsible for any sales, use, VAT, GST, withholding, or similar taxes arising from the Services in Client&rsquo;s jurisdiction, excluding taxes on Agency&rsquo;s income. International payments must be made without deduction; if withholding is legally required, Client will gross up so Agency receives the full invoiced amount.</p>'
   // 🔴 v6: THREE DAYS, A FLAT FEE, A PAUSE THAT NEVER DELETES, AND AN ENDING THAT IS A CHOICE.
   // Bryson, 2026-09-27. He asked for three days then a week of interest then the contract
   // "automatically voided" with everything "stopped and deleted". Three corrections, all agreed:
   // VOIDING treats the contract as if it never existed, which releases a non-paying client from
   // everything they owe, so it TERMINATES for cause and the money stays due. DELETING destroys
   // assets the client owns (the ad accounts are theirs, Section on ownership) and throws away the
   // one lever that gets a bill paid, so it PAUSES. And a week of 1.5% interest on a few hundred
   // dollars is pocket change nobody notices, so it is a flat fee, framed as the real cost of
   // chasing and restoring rather than a penalty. Ending stays Bryson's decision, never automatic,
   // because cards fail for boring reasons and a good client should not be fired by a bank glitch.
   +(termsVersion >= 6
     ? '<p>3.4 <strong>Late and Failed Payments.</strong> If a scheduled charge fails, it is retried automatically, and Client will update its payment method promptly. (a) <strong>Pause after three days.</strong> If an amount remains unpaid three (3) days after its due date, Agency may pause the Services until it is paid in full, including pausing the campaigns Agency manages in Client&rsquo;s ad accounts and taking offline the landing pages Agency hosts. A pause stops work and deletes nothing: Agency will not delete Client&rsquo;s ad accounts, campaigns, ads, or landing pages because of late payment, and will resume the paused Services promptly once the overdue amount is paid. A pause does not extend the term or reduce fees owed. '+lateFeeClause(agreedLateFee(cl))+' (c) <strong>Ending the Agreement after ten days.</strong> If an amount remains unpaid ten (10) days after its due date, Agency may terminate this Agreement for cause by written notice under Section '+nTerm+' without any further cure period, and all amounts owed under that Section become immediately due. Ending the Agreement is Agency&rsquo;s choice and is never automatic. (d) Client agrees to raise any billing dispute directly with Agency before initiating a card chargeback; a chargeback of amounts properly owed is a material breach. Client agrees that late fees, reasonable collection costs, and any early-termination amounts owed under this Agreement may be added to Client&rsquo;s next scheduled invoice and collected by the authorized automatic payment method.</p>'
     : '<p>3.4 <strong>Late and Failed Payments.</strong> If a scheduled charge fails and is not cured within ten (10) days of notice, Agency may suspend the Services (including pausing campaigns) until payment is made; suspension does not extend the term or reduce fees owed. Amounts more than ten (10) days past due accrue interest at the lesser of 1.5% per month or the maximum rate permitted by law, plus reasonable collection costs. Client agrees to raise any billing dispute directly with Agency before initiating a card chargeback; a chargeback of amounts properly owed is a material breach. Client agrees that late-payment interest and any early-termination amounts owed under this Agreement may be added to Client&rsquo;s next scheduled invoice and collected by the authorized automatic payment method.</p>')
   +'<p>3.5 <strong>No refunds for partial months.</strong> Except as expressly stated in this Agreement, fees for a billing period that has begun are earned when billed and are non-refundable.</p>'
     )
   +handoffSection
   +perfSection

   +'<h2>'+nAd+'. Advertising Spend and Account Ownership</h2>'
   +'<p>(a) <strong>Client pays ad spend directly.</strong> Advertising budget is separate from all Agency fees and is paid by Client directly to the advertising platforms (Google, Meta, or others) using Client&rsquo;s own payment method on Client&rsquo;s own ad accounts. <span class="caps">AGENCY NEVER HOLDS, ADVANCES, OR GUARANTEES CLIENT AD SPEND, IS NOT A PARTY TO CLIENT&rsquo;S AGREEMENTS WITH ANY ADVERTISING PLATFORM, AND HAS NO LIABILITY FOR AMOUNTS CLIENT OWES ANY PLATFORM.</span></p>'
   +'<p>(b) <strong>Client owns the accounts.</strong> All ad accounts remain registered to and owned by Client at all times; Agency holds manager-level access only. Client agrees not to remove Agency&rsquo;s access during the term, and Agency will relinquish access on termination.</p>'
   +'<p>(c) Client authorizes Agency to manage campaigns within the budget ranges approved by Client. Agency will not knowingly exceed an approved budget; Client acknowledges platforms may modestly overdeliver against daily budgets under their own published rules, and such platform-side variance is not an Agency breach.</p>'

   +'<h2>'+nResp+'. Client Responsibilities</h2>'
   +'<p>Client will: (a) provide timely, accurate, and complete business information, brand assets, offers, and '+(hasLiveCopies?'budget sign-offs':'approvals')+' (within five (5) business days of request); (b) maintain any website, phone line, inbox, and staffing needed to receive and respond to leads; (c) ensure that all information, claims, pricing, offers, licenses, and qualifications supplied to Agency and presented in advertising are true, lawful, and substantiated; and (d) comply with all laws applicable to Client&rsquo;s own products, services, industry, and location, including advertising, consumer-protection, licensing, and health-claim rules. Delays or failures caused by Client (including '+(hasLiveCopies?'late information, withheld budget sign-offs,':'withheld approvals')+' or platform access) do not suspend fees. Client, not Agency, is solely responsible for its dealings with its own customers, including fulfillment, quality, refunds, and complaints.</p>'

   +abandonHTML
   +'<h2>'+nNoG+'. No Guarantee of Results; Platform Dependencies</h2>'
   +'<div class="callout"><span class="caps">NO PERFORMANCE GUARANTEE.</span> Advertising outcomes depend on factors outside any agency&rsquo;s control, including market conditions, competition, seasonality, Client&rsquo;s offer and pricing, Client&rsquo;s speed and quality of lead follow-up, and the advertising platforms themselves. <span class="caps">AGENCY DOES NOT GUARANTEE ANY PARTICULAR NUMBER OF LEADS, CLICKS, SALES, RANKINGS, RETURN ON AD SPEND, OR OTHER RESULT.</span> Any projections, estimates, benchmarks, or past results shared by Agency are illustrations only and are not promises. Agency&rsquo;s obligations are to perform the Services described in Section 1 with professional skill and care.</div>'
   +'<p>Client further acknowledges that advertising platforms may at any time change their policies, algorithms, pricing, or features; disapprove ads; restrict, suspend, or terminate accounts; or misreport data. Such platform actions are outside Agency&rsquo;s control and are not a breach by Agency, provided Agency uses commercially reasonable efforts to remediate. Fees remain payable during reasonable remediation periods; if a platform suspension attributable to neither party continues for more than thirty (30) consecutive days, either party may terminate under the section below without an early-termination fee.</p>'

   +'<h2>'+nTerm+'. Termination</h2>'
   +(v9
     ? '<p>(a) <strong>By either party, on notice.</strong> Either party may end this Agreement with effect from the end of the initial term, or at any time after it, by thirty (30) days&rsquo; written notice. Fees accrued up to the date it ends remain payable.</p>'
     : '<p>(a) <strong>By either party at term end.</strong> Either party may elect not to renew by written notice at least thirty (30) days before the End Date.</p>')
   +(oneTime
     ? '<p>(b) <strong>By Client.</strong> Because this is a one-time project with no committed term, there is no early-termination fee. If Client cancels after Agency has commenced work, fees for work already performed remain payable under Section 3.4.</p>'
     : v9
     ? (completeSite
        ? (prepay
          ? '<p>(b) <strong>By Client, during the initial term.</strong> Client may end this Agreement before the initial term ends on thirty (30) days&rsquo; written notice, and owes the fees accrued through the date it ends. Because Client paid the initial term in advance under Section '+nComp+'(c), nothing further is owed for the website build, and the prepaid amount is not refunded. Any Setup Fee is earned on signing and is not refundable.</p>'
          : '<p>(b) <strong>By Client, during the initial term.</strong> Client may end this Agreement before the initial term ends on thirty (30) days&rsquo; written notice. Client then pays, as liquidated damages and not as a penalty: (i) all fees accrued through the date it ends, plus (ii) the remaining website build amount under Section '+nComp+'(c), which is '+money(COMPLETE_PLAN.exitPerMonth)+' for each month of the initial term remaining after that date, any part of a month counting as a whole month. Any Setup Fee is earned on signing and is not refundable. The parties agree these amounts are a reasonable estimate of Agency&rsquo;s loss, because Agency built the website at no charge in return for the twelve-month commitment.</p>')
        : waivedSetup>0
        ? (setupFreeTerms(cl)
          ? '<p>(b) <strong>By Client, during the initial term.</strong> Client may end this Agreement before the initial term ends on thirty (30) days&rsquo; written notice. Client then pays, as liquidated damages and not as a penalty: (i) all fees accrued through the date it ends, plus (ii) the standard Setup Fee of '+money(waivedSetup)+', which Agency did not charge at the start. The parties agree this is a reasonable estimate of Agency&rsquo;s loss, because Agency performs the setup work (research, account configuration, the Campaigns, landing pages and tracking) in full at the start, at no charge, in return for the three-month commitment. If this Agreement continues past the initial term, the Setup Fee is never owed.</p>'
          : '<p>(b) <strong>By Client, during the initial term.</strong> Client may end this Agreement before the initial term ends on thirty (30) days&rsquo; written notice. Client then pays, as liquidated damages and not as a penalty: (i) all fees accrued through the date it ends, plus (ii) the part of the waived Setup Fee not yet earned, which is one third of '+money(waivedSetup)+' for each month of the initial term remaining after that date, any part of a month counting as a whole month. The parties agree this is a reasonable estimate of Agency&rsquo;s loss, because Agency set up the Campaigns without charging its standard Setup Fee in return for the three-month commitment. After the initial term nothing further is owed for the setup.</p>')
        : '<p>(b) <strong>By Client, during the initial term.</strong> Client may end this Agreement before the initial term ends on thirty (30) days&rsquo; written notice, and owes only the fees accrued through the date it ends. <span class="caps">THERE IS NO EARLY-TERMINATION FEE UNDER THIS AGREEMENT.</span> Any Setup Fee is earned on signing and is not refundable.</p>')
     : (introOnly
        ? '<p>(b) <strong>By Client, early.</strong> Client may terminate before the End Date on thirty (30) days&rsquo; written notice, and owes only the fees accrued through the effective termination date. <span class="caps">THERE IS NO EARLY-TERMINATION FEE AND NO RATE CLAWBACK UNDER THIS AGREEMENT.</span> Because Client pays only for results actually delivered during the Initial Term, no discounted rate was given in exchange for the Committed Term and there is nothing to recover.</p>'
        : (hasFullTermExit
           // 🔴 v3. Bryson, 2026-09-02: cancelling early should cost the REST of the term,
           // not one month. He committed capacity for the whole term and turned other work
           // away, so the remaining minimums are the loss. Kept in the liquidated-damages
           // frame the old clause already used, because that frame is the only reason an
           // acceleration like this survives being challenged.
           //
           // 🔴 A PART MONTH COUNTS AS A WHOLE ONE, at THEIR OWN rate. The alternative he
           // floated was a flat $400 for a final part month, and a flat number bearing no
           // relation to their contract is precisely the shape a court reads as a penalty
           // rather than as a genuine estimate of loss. Worse, on every package above $400
           // it would make cancelling in the last month CHEAPER than seeing it out, which
           // rewards exactly the behaviour the clause exists to discourage.
           ? '<p>(b) <strong>By Client, early.</strong> Client may terminate before the End Date by written notice to Agency at the email address on page one, effective when Agency receives it. Client pays, as liquidated damages and not as a penalty: (i) all fees accrued through the effective termination date, plus (ii) the <strong>Monthly Minimum for each remaining month of the Committed Term</strong>, where any part of a month counts as a whole month, plus (iii) if Client received a discounted rate in exchange for the Committed Term, the difference between the Standard Rate ('+money(stdMonthly)+'/mo) and the discounted rate actually paid for each month already billed in the current term. The Setup Fee is earned on signing and is not refundable in any amount. The parties agree these amounts are a reasonable estimate of Agency&rsquo;s losses, which are difficult to calculate precisely: Agency reserves capacity for the whole Committed Term and turns away other work to hold it.</p>'
           : '<p>(b) <strong>By Client, early.</strong> Client may terminate before the End Date on thirty (30) days&rsquo; written notice, provided Client pays, as liquidated damages and not as a penalty: (i) all fees accrued through the effective termination date, plus (ii) an early-termination fee equal to <strong>one (1) month&rsquo;s Monthly Minimum</strong>, plus (iii) if Client received a discounted rate in exchange for the Committed Term, the difference between the Standard Rate ('+money(stdMonthly)+'/mo) and the discounted rate actually paid for each month already billed in the current term. The parties agree these amounts are a reasonable estimate of Agency&rsquo;s losses from early termination, which are difficult to calculate precisely.</p>')))
   +'<p>(c) <strong>By Agency, early.</strong> Agency may terminate before the End Date on thirty (30) days&rsquo; written notice. In that case Agency will refund any prepaid fees covering periods after the effective termination date and, if Agency terminates before the Campaigns launch, the unearned portion of any Setup Fee; no early-termination fee applies to Client.</p>'
   +'<p>(d) <strong>For cause.</strong> Either party may terminate immediately by written notice if the other party materially breaches this Agreement and fails to cure within fifteen (15) days of written notice describing the breach (no cure period applies to Client&rsquo;s non-payment beyond the periods in Section 3.4, or to a breach of confidentiality). Termination for Client&rsquo;s uncured breach does not relieve Client of subsection (b) amounts.</p>'
   +'<p>(e) <strong>Effect.</strong> On termination: all unpaid amounts become immediately due; Agency will stop campaigns as directed, relinquish account access, and deliver any Client-owned materials in its possession; and each party will return or delete the other&rsquo;s Confidential Information on request. Sections addressing fees owed, ownership, confidentiality, data, liability, indemnification, and disputes survive termination.</p>'

   +'<h2>'+nIP+'. Intellectual Property</h2>'
   +'<p>(a) Upon payment in full of all amounts owed, Client owns the ad accounts, campaigns, landing pages, leads, creative assets, and data produced specifically for Client under this Agreement (the &ldquo;Deliverables&rdquo;).</p>'
   +'<p>(b) Agency retains all rights in its pre-existing and independently developed materials, including its methods, processes, software, prompts, templates, automation systems, and know-how (&ldquo;Agency Tools&rdquo;). To the extent any Agency Tools are embedded in a Deliverable, Agency grants Client a perpetual, non-exclusive license to use them as part of that Deliverable. Nothing in this Agreement transfers Agency Tools themselves.</p>'
   +(hasShowcase ? showcaseHTML : '<p>(c) <strong>Portfolio rights.</strong> Client grants Agency the right to identify Client as a client and to display non-confidential work samples and aggregate, anonymized performance results in Agency&rsquo;s portfolio and marketing. Client may revoke this by written notice at any time, prospectively.</p>')

   +'<h2>'+nConf+'. Confidentiality</h2>'
   +'<p>Each party will use the other&rsquo;s non-public business information (&ldquo;Confidential Information&rdquo;) only to perform this Agreement and will protect it with at least reasonable care, during the term and for two (2) years after. Confidential Information excludes information that is public through no fault of the recipient, already known, independently developed, or lawfully received from a third party; disclosure required by law is permitted with prompt notice where lawful. The pricing in this Agreement is Confidential Information of both parties.</p>'

   +'<h2>'+nData+'. Data Protection and Communications Compliance</h2>'
   +'<p>(a) As between the parties, Client owns and is the controller of lead and customer data generated by the Campaigns. Agency processes that data only to perform the Services and will not sell it.</p>'
   +'<p>(b) Client is responsible for its own privacy and communications-law compliance in every jurisdiction where it operates or advertises, including privacy notices on its website and lawful basis for contacting leads. Where the Services include automated follow-up (for example, text or email sequences sent to leads on Client&rsquo;s behalf), such messages are sent as Client&rsquo;s agent, at Client&rsquo;s direction, and Client is responsible for ensuring that contacting its leads in that manner is lawful in the relevant jurisdiction (including consent, disclosure, and opt-out requirements). Agency will honor opt-outs in the systems it operates.</p>'

   +'<h2>'+nLiab+'. Limitation of Liability</h2>'
   +'<p><span class="caps">EXCEPT FOR A PARTY&rsquo;S INDEMNIFICATION OBLIGATIONS, BREACH OF CONFIDENTIALITY, OR WILLFUL MISCONDUCT: (A) NEITHER PARTY IS LIABLE FOR ANY INDIRECT, INCIDENTAL, CONSEQUENTIAL, SPECIAL, OR PUNITIVE DAMAGES, OR FOR LOST PROFITS, LOST REVENUE, OR LOST DATA, EVEN IF ADVISED OF THE POSSIBILITY; AND (B) EACH PARTY&rsquo;S TOTAL AGGREGATE LIABILITY UNDER THIS AGREEMENT IS CAPPED AT THE FEES ACTUALLY PAID BY CLIENT TO AGENCY IN THE THREE (3) MONTHS BEFORE THE EVENT GIVING RISE TO THE CLAIM.</span> For clarity, amounts Client owes advertising platforms are Client&rsquo;s own obligation and are never Agency damages or Agency liability. Any claim must be brought within twelve (12) months of the event giving rise to it. Nothing in this section limits liability that cannot be limited by applicable law.</p>'

   +'<h2>'+nInd+'. Indemnification</h2>'
   +'<p>(a) Client will defend and indemnify Agency against third-party claims arising from: Client&rsquo;s products or services; materials, claims, or instructions supplied by Client; Client&rsquo;s violation of law (including advertising, licensing, privacy, or communications law); or Client&rsquo;s dealings with its own customers.</p>'
   +'<p>(b) Agency will defend and indemnify Client against third-party claims that Deliverables created solely by Agency (excluding Client-supplied materials and platform components) infringe a third party&rsquo;s copyright or trademark, or arising from Agency&rsquo;s gross negligence or willful misconduct.</p>'
   +'<p>(c) The indemnified party must give prompt notice, reasonable cooperation, and sole-control of the defense to the indemnifying party (no settlement admitting the indemnified party&rsquo;s fault without its consent).</p>'

   +'<h2>'+nRel+'. Relationship; Non-Solicitation; Force Majeure</h2>'
   +'<p>(a) The parties are independent contractors. Nothing here creates a partnership, joint venture, employment, or fiduciary relationship, and neither party may bind the other.</p>'
   +'<p>(b) During the term and for twelve (12) months after, neither party will solicit for employment or engagement any employee or contractor of the other who was involved in the Services, except through general public postings not targeted at such persons.</p>'
   +'<p>(c) Neither party is liable for delay or failure caused by events beyond its reasonable control (including natural disasters, war, government action, internet or utility failures, or platform-wide outages), provided it resumes performance promptly. Payment obligations for Services already performed are not excused.</p>'

   +'<h2>'+nLaw+'. Governing Law and Dispute Resolution</h2>'
   +'<p>(a) This Agreement is governed by the laws of the State of Arizona, USA, without regard to conflict-of-laws rules. The United Nations Convention on Contracts for the International Sale of Goods does not apply.</p>'
   +'<p>(b) The parties will first attempt in good faith to resolve any dispute by direct negotiation for thirty (30) days after written notice. Any dispute not so resolved will be finally settled by <strong>binding arbitration</strong> administered by the American Arbitration Association under its Commercial Arbitration Rules, by one arbitrator, seated in Arizona, conducted in English (with the option of remote/video proceedings for the convenience of out-of-state or international parties). Judgment on the award may be entered in any court of competent jurisdiction. Either party may instead bring an individual claim in small-claims court, and either party may seek temporary injunctive relief in court for breach of confidentiality or intellectual-property rights. <span class="caps">EACH PARTY WAIVES ANY RIGHT TO A JURY TRIAL AND TO PARTICIPATE IN A CLASS ACTION, TO THE EXTENT PERMITTED BY LAW.</span> The prevailing party in any proceeding is entitled to its reasonable attorneys&rsquo; fees and costs.</p>'
   +'<p>(c) <strong>International clients.</strong> This Agreement is drafted, negotiated, and performed in English, and the English text controls over any translation. All payments are in U.S. dollars. Client represents that it has authority to enter this Agreement under the laws of its own jurisdiction, and that neither Client nor its owners are subject to sanctions administered by the U.S. Office of Foreign Assets Control or located in an embargoed jurisdiction.</p>'

   +'<h2>'+nGen+'. General</h2>'
   +'<p>This Agreement (including the Key Commercial Terms above) is the entire agreement between the parties about its subject and supersedes all prior discussions and proposals. Amendments must be in a writing signed (including electronically) by both parties, except that package upgrades and renewal terms may be confirmed by exchange of email or through Agency&rsquo;s client systems. If any provision is held unenforceable, it will be modified to the minimum extent necessary and the rest remains in effect. A waiver must be written and applies only to the instance given. Client may not assign this Agreement without Agency&rsquo;s consent; Agency may assign to a successor of its business. Notices may be given by email to the addresses on page one and are effective on the business day received. <strong>The parties agree this Agreement may be executed electronically, and electronic signatures (including via DocuSign) are valid and binding under the U.S. E-SIGN Act, the Arizona Electronic Transactions Act, and equivalent laws.</strong> This Agreement may be signed in counterparts. There are no third-party beneficiaries to this Agreement. Headings are for convenience only and do not affect interpretation.</p>'

   +(cl.replacesAgreement&&cl.replacesAgreement.signedAt?'<p><strong>This Agreement replaces an earlier one.</strong> It replaces the Advertising Services Agreement between the parties signed on '+new Date(cl.replacesAgreement.signedAt).toLocaleDateString("en-US",{month:"long",day:"numeric",year:"numeric",timeZone:"America/Phoenix"})+(cl.replacesAgreement.envelopeId?' (DocuSign envelope '+String(cl.replacesAgreement.envelopeId).replace(/[^A-Za-z0-9-]/g,"")+')':'')+'. When this Agreement is signed, the parties agree that earlier agreement is cancelled and has no further effect, and nothing is owed under it.</p>':'')

   +completeHTML
   +completeStoreHTML
   +addOnHTML
   +specialHTML
   +'<h2>Signatures</h2>'
   +'<p style="font-size:11px">By signing below, each party confirms it has read, understands, and agrees to this Agreement, and that the person signing is authorized to bind that party.</p>'
   +'<div class="sigs">'
   // 🔴 A SIGNED AGREEMENT MUST NOT SHOW EMPTY SIGNATURE LINES. Bryson, 2026-08-31, looking
   // at a contract his first client had already signed: blank lines and "Date: ______" read
   // as UNSIGNED, which is the opposite of the truth and the one thing this page exists to
   // state. Once `contractSigned` is set, the block records who signed and when.
   //
   // 🔴 AND IT MUST STAY BLANK BEFORE SIGNING, because `/BL_SIGN_HERE/` is the anchor
   // DocuSign attaches its signature box to. `docusign-send` renders this document while
   // `contractSigned` is still false, so the unsigned branch is the one that goes out. Break
   // that and the client receives a contract with nowhere to sign.
   //
   // Only the CLIENT is a DocuSign signer (`docusign-send` sends one signer). So the agency
   // side is labelled as issued rather than signed: claiming a signature that does not exist
   // in the envelope would be a fabrication on a legal document.
   +(signedOn
     ? '<div class="sig-box"><div class="pl">Agency — BoldLine Media LLC</div><div class="sig-done">Issued by BoldLine Media LLC</div><div style="font-size:11px">Bryson Weiser, Owner</div><div style="font-size:11px;color:#666;margin-top:3px">Date: '+signedOn+'</div></div>'
     : '<div class="sig-box"><div class="pl">Agency — BoldLine Media LLC</div><div class="sig-line"></div><div style="font-size:11px">Bryson Weiser, Owner</div><div style="font-size:11px;color:#666;margin-top:3px">Date: _______________</div></div>')
   +(signedOn
     ? '<div class="sig-box"><div class="pl">Client — '+clientName+'</div><div class="sig-done">Signed electronically via DocuSign</div><div style="font-size:11px">'+signerName+'</div><div style="font-size:11px;color:#666;margin-top:3px">Date: '+signedOn+'</div></div>'
     : '<div class="sig-box"><div class="pl">Client — '+clientName+'</div><div class="sig-line"><span style="color:#fff;font-size:9px">/BL_SIGN_HERE/</span></div><div style="font-size:11px">'+signerName+'</div><div style="font-size:11px;color:#666;margin-top:3px">Date: _______________</div></div>')
   +'</div>'
   +'<div class="ft">BoldLine Media LLC · Arizona, USA · Agreement No. BLM-'+agreementNo+' · '+(pkg&&pkg.name?esc(pkg.name)+' — '+esc(pkg.platform):'')+'</div>'
   +'</body></html>';
};



// 🔴 EXPORTED SO THERE IS ONE VOCABULARY, NOT FOUR. The agreement, the OS, the client portal and
// the client emails all have to call the billable thing by the same name, because a client reads
// three of them and Bryson reads the fourth. The portal used to define its own inline copy and
// the emails had no idea the question existed, which is how a store client billed per Qualified
// Sale was emailed an invoice for "Qualified leads".
module.exports = { makeContractHTML, resultWords, termsVersionOf, TERMS_CURRENT, contractFeatureIds, omittedFeaturesOf, addOnsOf, gbpCareClauses, ADD_ONS,
  agreedSetupOf, defaultSetupOf, setupFreeTerms, COMPLETE_PLAN, ADS_FIRST_TERM_MONTHS, NOTICE_DAYS, FOUNDING_FREE_DAYS, contractOut, noMinimumTerms, planOf, planFeeOf, planFeeAfterTermOf, planFeeNowOf, foundingFreeMonthOf, minimumOf, rollingTerm, firstTermMonths, completeExitOwed, planPrepayOf, COMPLETE_STORE, isStorePkgId, monthsLeftOf, waivedSetupOf, setupPaybackOwed,
  LATE_FEE_DEFAULT, LATE_FEE_MAX, lateFeeSetting, lateFeeFrozen, agreedLateFee, chargedLateFee, feeWords, lateFeeClause };
