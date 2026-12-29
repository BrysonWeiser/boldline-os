import { LOGO_CUTOUT_JS } from "../lib/logo-cutout.mjs";
import { stageOf } from "../lib/client-stage.mjs";
import { PORTAL_FONTS_HREF, PORTAL_LOOK_CSS, PORTAL_LOOK_JS } from "../lib/portal-look.mjs";
import { exportSiteFiles, zipFiles } from "../lib/site-export.mjs";
import { cleanSetup, checkLinks, setupWords, setupOf } from "../lib/own-site-setup.mjs";
import { planGoogleLink, metaChanged, GOOGLE_NOTE, META_NOTE, googleAlertText, metaAlertText, prettyCid, digitsOnly, observeAccess, liveAccessApi } from "../lib/ad-link.mjs";
import { cleanDomain } from "../lib/site-domain.mjs";
import { weeklyChartHTML, WEEKLY_CHART_CSS } from "../lib/portal-chart.mjs";
import { photoUrlOk } from "../lib/gbp.mjs";
import { cleanBrandKit, applyBrandKit, readBrandFile, sniffBrand, underDailyCap } from "../lib/brand-read.mjs";
import { brandKitCardHTML, BRAND_KIT_CSS, BRAND_KIT_JS } from "../lib/portal-brand.mjs";
import { createClient } from "@supabase/supabase-js";
import { makeContractHTML, resultWords, contractFeatureIds, rollingTerm, noMinimumTerms, planOf, planFeeOf, planFeeAfterTermOf, planFeeNowOf, minimumOf, planPrepayOf } from "../lib/contract-shared.cjs";
// Terms v10 and later (KB live-copies): new ads and landing pages go live without the client's approval and the
// client is emailed a copy instead. Only spend beyond the agreed budget still waits in the Review tab. A client
// signed on earlier terms keeps the approval rights their agreement promises until they renew.
import { openAsks, reviewLine, reviewEmpty } from "../lib/live-copies.mjs"; // every client since 2026-12-14 (KB live-copies)
import { withLambda } from "../lib/lambda-adapter.mjs";
import { stripe, ensureCustomer } from "../lib/stripe-shared.mjs";
import { websitePortalHTML, WEBSITE_PORTAL_JS, hasWebsite, editHas } from "../lib/portal-website.mjs";
import { editCardHTML, EDIT_CARD_JS, EDIT_CARD_CSS, cleanRequest } from "../lib/edit-requests.mjs";
import { cleanIntake, needsStatus } from "../lib/website-needs.mjs";
import { summarize } from "../lib/site-stats.mjs";
import { supabaseStore, loadIndex, loadPost, setHeld, applyEdit } from "../lib/site-blog.mjs";
import { termsOf, websiteAgreementHTML, dealOf, isSigned, agreementLive, tierIncludes, buildTotal, monthlyTotal, fullyPaid, completeCovered } from "../lib/website-deal.mjs";
import { agreedAddOns } from "../lib/addon-billing.mjs";
import { publicSiteUrl } from "../lib/site-domain.mjs";
import { dispatchAlert } from "../lib/alerts-shared.mjs";
import { customerPayCardHTML, CUSTOMER_PAY_JS } from "../lib/portal-payments.mjs";
import { providersReady } from "../lib/payments.mjs";
import { bookingOn, contactWaysOf, CONTACT_WAYS } from "../lib/booking.mjs";
import { imageUseOf, subjectOf } from "../lib/media-roles.mjs";


// 🔴 HOW TO TAKE PHOTOS THAT WORK ON A WEBSITE (Bryson, 2026-12-17). Better photos from the client beat any editing (KB
// ai-photo-editing: AI touch-ups were parked). Shown folded inside "Your Photos & Video", right where they upload. Client
// facing: no emojis, no dashes. Pinned by tests/verify-portal-photo-tips.mjs. KB portal-photo-tips.
export const PHOTO_TIPS = {
  before: ["Shoot during the day with the blinds open and every light on.", "Clear the counters, floors and chairs. Put away cords, bags, cups and paperwork.", "Hold your phone sideways for most of them. A few upright ones are good too.", "Tap the screen on the main thing so it's sharp. Don't zoom in, just walk closer.", "No filters. We'll take care of the look."],
  shots: ["You and your team working with a customer. A real moment beats a posed one.", "One photo of you facing the camera and smiling, chest up, in front of a plain wall.", "Your work: a finished job, a before and after, or your product, from where a customer would see it.", "Your main room or work area, taken from a corner so it looks open.", "The front of your building or your sign, so people know they're in the right place.", "Anything that makes you different, like special equipment or a detail people always notice."],
  after: "If anyone else is in a photo, ask them first. If you're a health practice, only include patients who have agreed in writing. 10 to 20 photos is perfect, and too many is better than too few.",
};
const PHOTO_TIPS_HTML = `<details class="ptips" style="margin:0 0 12px;border:1px solid rgba(200,168,75,.3);border-radius:10px;padding:10px 12px;background:rgba(200,168,75,.05)"><summary style="cursor:pointer;font-size:13px;font-weight:700;color:#C8A84B">How to take great photos (10 minutes with your phone)</summary><div style="font-size:12.5px;color:#C9CDD3;line-height:1.65;margin-top:8px">Real photos of your business do more for your website and ads than anything we can write.<div style="font-weight:700;color:#E5E7EB;margin-top:10px">Before you start</div><ul style="margin:4px 0 0 18px;padding:0">${PHOTO_TIPS.before.map((t) => `<li>${t}</li>`).join("")}</ul><div style="font-weight:700;color:#E5E7EB;margin-top:10px">What to shoot</div><ol style="margin:4px 0 0 18px;padding:0">${PHOTO_TIPS.shots.map((t) => `<li>${t}</li>`).join("")}</ol><div style="margin-top:10px">${PHOTO_TIPS.after}</div></div></details>`;

const SUPABASE_URL = "https://ahcrpxuwdyrxlethpdns.supabase.co";

const MIN_AD_BUDGET   = 500;   // hard floor to be a managed client at all
const COMBO_MIN_BUDGET = 5000; // below this, one platform only
// Hand-off ranks BELOW Launch: it is the entry point, and every managed tier is a
// step up from it.
const TIER_RANK = { handoff: 0, launch: 1, growth: 2, acquisition: 3 };

const PACKAGES_DB = {
  google: [
    { id:"g-launch",      name:"Launch System",      platform:"Google Ads",    price:400,  setup:750,  leadFee:true, pricingModel:"per_lead", tier:"launch",      minBudget:500,   maxBudget:2500,  tag:"",            adSpend:"$500–$2,500/mo",   optimizationFreq:"monthly", callTracking:false, weeklyOptimization:false, customLandingPage:false, retargeting:false, splitTesting:false, crmIntegration:true, multiCampaign:false },
    { id:"g-growth",      name:"Growth System",      platform:"Google Ads",    price:700,  setup:1500, leadFee:true, pricingModel:"per_lead", tier:"growth",      minBudget:2500,  maxBudget:10000, tag:"Most Popular", adSpend:"$2,500–$10,000/mo", optimizationFreq:"weekly",  callTracking:true,  weeklyOptimization:true,  customLandingPage:true,  retargeting:false, splitTesting:false, crmIntegration:true,  multiCampaign:false },
    { id:"g-acquisition", name:"Acquisition System", platform:"Google Ads",    price:1200, setup:3000, leadFee:true, pricingModel:"per_lead", tier:"acquisition", minBudget:10000, maxBudget:null,  tag:"",            adSpend:"$10,000+/mo",      optimizationFreq:"weekly",  callTracking:true,  weeklyOptimization:true,  customLandingPage:true,  retargeting:true,  splitTesting:true,  crmIntegration:true,  multiCampaign:true  },
  ],
  meta: [
    { id:"m-launch",      name:"Launch System",      platform:"Meta Ads",      price:400,  setup:750,  leadFee:true, pricingModel:"per_lead", tier:"launch",      minBudget:500,   maxBudget:2500,  tag:"",            adSpend:"$500–$2,500/mo",   optimizationFreq:"monthly", callTracking:false, weeklyOptimization:false, customLandingPage:false, retargeting:false, splitTesting:false, crmIntegration:true, multiCampaign:false },
    { id:"m-growth",      name:"Growth System",      platform:"Meta Ads",      price:700,  setup:1500, leadFee:true, pricingModel:"per_lead", tier:"growth",      minBudget:2500,  maxBudget:10000, tag:"Most Popular", adSpend:"$2,500–$10,000/mo", optimizationFreq:"weekly",  callTracking:false, weeklyOptimization:true,  customLandingPage:true,  retargeting:true,  splitTesting:true,  crmIntegration:true, multiCampaign:false },
    { id:"m-acquisition", name:"Acquisition System", platform:"Meta Ads",      price:1200, setup:3000, leadFee:true, pricingModel:"per_lead", tier:"acquisition", minBudget:10000, maxBudget:null,  tag:"",            adSpend:"$10,000+/mo",      optimizationFreq:"weekly",  callTracking:false, weeklyOptimization:true,  customLandingPage:true,  retargeting:true,  splitTesting:true,  crmIntegration:true, multiCampaign:true  },
  ],
  // No combined Launch tier on purpose — see rule 3 above. Combined costs MORE to
  // build (two campaign sets) AND a higher monthly minimum than one platform, because
  // running two channels is more work every month and not just more work to build
  // (Bryson, 2026-09-02). Still well under buying the two systems separately, which
  // is the claim the cards now make: $900 against $1,400, and $1,500 against $2,400
  // at the same tier, which is the whole point of rule 2.
  combined: [
    { id:"c-growth", name:"Full System: Growth", platform:"Google + Meta", price:900,  setup:2300, leadFee:true, pricingModel:"per_lead", tier:"growth",      minBudget:5000,  maxBudget:10000, tag:"Best Value",    adSpend:"$5,000–$10,000/mo", optimizationFreq:"weekly", callTracking:true, weeklyOptimization:true, customLandingPage:true, retargeting:true, splitTesting:true, crmIntegration:true, multiCampaign:true, savings:"Both channels for less than two separate systems" },
    { id:"c-acquisition", name:"Full System: Acquisition", platform:"Google + Meta", price:1500, setup:4900, leadFee:true, pricingModel:"per_lead", tier:"acquisition", minBudget:10000, maxBudget:null, tag:"Most Powerful", adSpend:"$10,000+/mo", optimizationFreq:"weekly", callTracking:true, weeklyOptimization:true, customLandingPage:true, retargeting:true, splitTesting:true, crmIntegration:true, multiCampaign:true, savings:"Both channels for less than two separate systems" },
  ],
  // E-commerce cannot use per-lead pricing: there is no lead, there is a sale, and it
  // happens without BoldLine touching it. So the performance half is a % of ad spend.
  // The old ROAS bonus is gone — it was a second fee stacked on a retainer, which is
  // the exact thing this rewrite removes. Store Growth is Meta-only because adding
  // Google Shopping below COMBO_MIN_BUDGET splits a budget that cannot afford it.
  ecom: [
    { id:"e-launch",     name:"Store Launch",     platform:"Meta Ads",      price:400,  setup:800,  leadFee:false, pricingModel:"ad_spend_pct", adSpendPct:15, tier:"launch",      minBudget:500,   maxBudget:2500,  tag:"",            adSpend:"$500–$2,500/mo",   optimizationFreq:"monthly", callTracking:false, weeklyOptimization:false, customLandingPage:false, retargeting:false, splitTesting:false, crmIntegration:false, multiCampaign:false },
    { id:"e-growth",     name:"Store Growth",     platform:"Meta Ads",      price:700,  setup:1400, leadFee:false, pricingModel:"ad_spend_pct", adSpendPct:15, tier:"growth",      minBudget:2500,  maxBudget:10000, tag:"Recommended", adSpend:"$2,500–$10,000/mo", optimizationFreq:"weekly", callTracking:false, weeklyOptimization:true, customLandingPage:true, retargeting:true, splitTesting:true, crmIntegration:false, multiCampaign:false },
    { id:"e-domination", name:"Store Domination", platform:"Meta + Google", price:1200, setup:2500, leadFee:false, pricingModel:"ad_spend_pct", adSpendPct:12, tier:"acquisition", minBudget:10000, maxBudget:null,  tag:"",            adSpend:"$10,000+/mo",      optimizationFreq:"weekly", callTracking:false, weeklyOptimization:true, customLandingPage:true, retargeting:true, splitTesting:true, crmIntegration:false, multiCampaign:true },
  ],
  // ─── ONE-TIME BUILD, NO MANAGEMENT ────────────────────────────────────────
  // Bryson, 2026-08-18: "build the hand off and properly price it."
  //
  // The honest answer for a business below MIN_AD_BUDGET, or one that wants the build
  // without the monthly. Stencil & Thread was exactly this prospect: willing to pay for
  // the work, unwilling to pay a fee bigger than his ad budget every month. Turning that
  // away is turning away cash and a future managed client.
  //
  // PRICED AT $1,500 for three reasons, in order:
  //  1. It must not undercut managed. Managed Launch across its 3-month minimum is
  //     $750 setup + 3 x $400 = $1,950, so hand-off is genuinely the cheaper door while
  //     buying strictly less: no ongoing management at all.
  //  2. It is ABOVE the $750 managed setup on purpose. That setup fee is deliberately
  //     underpriced because it buys a recurring client. With no recurring revenue behind
  //     it, the build has to pay for itself.
  //  3. A one-time campaign + landing page build from an agency runs $1,500-$3,500.
  //     This sits at the honest bottom of that range.
  //
  // `price: 0` because there IS no monthly — not because it is free. Every surface that
  // quotes a price checks `pricingModel` first.
  handoff: [
    { id:"h-handoff", name:"Launch & Hand Off", platform:"Google Ads", price:0, setup:1500, leadFee:false, pricingModel:"one_time", tier:"handoff", minBudget:0, maxBudget:null, tag:"One-Time Build", adSpend:"Any budget", optimizationFreq:"none", callTracking:true, weeklyOptimization:false, customLandingPage:true, retargeting:false, splitTesting:false, crmIntegration:true, multiCampaign:false, savings:"Setup waived if you move to managed within 6 months" },
  ],
};
const ALL_PKGS = Object.values(PACKAGES_DB).flat();

// ─── THE ONE BILLING CALCULATION ─────────────────────────────────────────────
// "Whichever is more" — the floor or what the month actually earned. Every surface
// that quotes a number (deal prep, the billing card, the contract, the portal, the
// marketing site) runs this, so none of them can disagree with the invoice.
// `noMinimum` (default TRUE since 2026-11-07, KB complete-plan), the same as pricing-shared.mjs and the OS.
const calcMonthlyBill = (pkg, { qualifiedLeads = 0, perLeadFee = 0, adSpend = 0, noMinimum = true } = {}) => {
  if (!pkg) return { floor:0, earned:0, billed:0, atFloor:false, model:"none", basis:"" };
  // A one-time build has no monthly side at all. Returning a zero floor rather than
  // falling through matters: `atFloor` false stops the billing card telling the owner a
  // hand-off client is "under the minimum" every month forever.
  if (pkg.pricingModel === "one_time")
    return { floor:0, earned:0, billed:0, atFloor:false, model:"one_time",
             basis:`one-time build, $${Number(pkg.setup||0).toLocaleString()}` };
  const floor = noMinimum ? 0 : (Number(pkg.price) || 0);
  const pctModel = pkg.pricingModel === "ad_spend_pct";
  const pct = Number(pkg.adSpendPct) || 0;
  const spend = Number(adSpend) || 0;
  const leads = Number(qualifiedLeads) || 0;
  const fee = Number(perLeadFee) || 0;
  const earned = pctModel ? Math.round((spend * pct) / 100) : Math.round(leads * fee);
  return {
    floor, earned, billed: Math.max(floor, earned), atFloor: earned < floor,
    model: pctModel ? "ad_spend_pct" : "per_lead",
    basis: pctModel ? `${pct}% of $${spend.toLocaleString()} ad spend`
                    : `${leads} qualified lead${leads === 1 ? "" : "s"} × $${fee}`,
  };
};
// How heavy the bill is against what they spend on ads — the number Stencil ran and
// BoldLine did not. Shown wherever a deal is priced so a lopsided one is visible.
const feeAsPctOfSpend = (billed, adSpend) => {
  const s = Number(adSpend) || 0;
  return s > 0 ? Math.round((Number(billed) || 0) / s * 100) : null;
};

const findPkg = (id) => ALL_PKGS.find((p) => p.id === id);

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
  // One-time build: the good build minus everything ongoing. Keep in step with index.html.
  "h-handoff":     ["search_ads","keyword_research","competitor_research","ad_variations","custom_landing","lead_form","crm_integration","call_tracking","handover_docs","settle_in"],
  // 🔴 `std_landing` was MISSING while the marketing site's own Store Launch card already said
  // "Landing page included". The site sold it, the package did not record it, and a Store Launch
  // client's agreement therefore listed no landing page at all — a promise made in public and
  // absent from the document. Added 2026-09-16; `custom_landing` supersedes it, so the Store
  // Launch → Store Growth upgrade still reads as a gain rather than a loss.
  "e-launch":      ["meta_ads","ad_variations","std_landing","pixel","monthly_report","monthly_opt"],
  // Meta-only below $10k of ad budget — Google Shopping would split a budget that
  // cannot afford two platforms. Keep in step with index.html.
  "e-growth":      ["meta_ads","ad_variations","custom_landing","pixel","weekly_opt","retargeting","lookalike","split_testing","abandoned_cart","advanced_reporting","monthly_report"],
  "e-domination":  ["meta_ads","google_shopping","ad_variations","custom_landing","pixel","weekly_opt","retargeting","lookalike","split_testing","multi_campaign","abandoned_cart","full_funnel","ugc_consulting","crm_input","page_cro","strategy_calls","slack_access","advanced_reporting","monthly_report"],
};
const pkgHasFeature = (pkgId, featureId) => (PKG_FEATURES[pkgId] || []).includes(featureId);

// Family-scoped upgrade ladders — keep in step with index.html's copy of this.
// The old `platform` string matching leaked across product lines ("Meta + Google"
// contains "Google"), so the portal offered a lead-gen client on c-growth exactly
// one upgrade: "Store Domination", an e-commerce package. E-commerce and lead gen
// never cross-sell, and a combined client is never offered a single-platform
// package that would drop a channel they already pay for.
const PKG_FAMILY = (id) => String(id || "").split("-")[0];
// `h` moves onto any managed lead-gen plan; nothing ever upgrades INTO a hand-off.
const UPGRADE_FAMILIES = { g: ["g","c"], m: ["m","c"], c: ["c"], e: ["e"], h: ["g","m","c"] };

// An upgrade must never take something away — this is the surface where it matters most,
// because the portal shows the client only what an upgrade GAINS. Offering a package that
// quietly drops their call tracking would be a misrepresentation. Two features are
// replaced by a better version rather than lost; everything else lost is really lost.
// Keep in step with index.html's copy of this.
const FEATURE_SUPERSEDES = {
  custom_landing: ["std_landing"],
  weekly_opt:     ["monthly_opt"],
};
const coversFeature = (targetFeats, feat) =>
  targetFeats.indexOf(feat) >= 0 ||
  targetFeats.some((t) => (FEATURE_SUPERSEDES[t] || []).indexOf(feat) >= 0);
const keepsEverything = (fromId, toId) => {
  const to = PKG_FEATURES[toId] || [];
  return (PKG_FEATURES[fromId] || []).every((f) => coversFeature(to, f));
};

const getUpgradeOptions = (currentPkgId) => {
  const cur = findPkg(currentPkgId);
  if (!cur) return [];
  const allowed = UPGRADE_FAMILIES[PKG_FAMILY(currentPkgId)] || [];
  const curFeats = PKG_FEATURES[currentPkgId] || [];
  // Everything in a hand-off is a one-time deliverable the client already owns, so no
  // managed plan can take it away and the ongoing-entitlement rule must not apply.
  // Keep in step with index.html.
  const oneTimeSource = cur.pricingModel === "one_time";
  // Ranked by TIER, not price: a single platform and the combined system share a
  // monthly minimum at the same tier, so `p.price > cur.price` would hide the best
  // upsell there is (same minimum, one more channel). Keep in step with index.html.
  return ALL_PKGS.filter((p) =>
    p.id !== currentPkgId &&
    (oneTimeSource || (TIER_RANK[p.tier] || 0) >= (TIER_RANK[cur.tier] || 0)) &&
    allowed.includes(PKG_FAMILY(p.id)) &&
    (oneTimeSource || keepsEverything(currentPkgId, p.id)) &&
    (PKG_FEATURES[p.id] || []).some((f) => curFeats.indexOf(f) < 0)
  ).sort((a, b) => (TIER_RANK[a.tier]||0) - (TIER_RANK[b.tier]||0) || a.price - b.price || a.setup - b.setup);
};

const PER_LEAD = { Roofing:75, "Med Spa":35, "Auto Detailing":15 };
const STAGES = [
  { id:"onboarding" }, { id:"research" }, { id:"building" }, { id:"review" },
  { id:"active" }, { id:"optimizing" }, { id:"scaling" }, { id:"paused" },
];
const daysUntil = (s) => Math.ceil((new Date(s) - new Date()) / 864e5);

// Renders the same lightweight markdown the report emails use (bold section
// headers, "- " bullets, plain paragraphs), styled for the dark portal theme.
const reportTextToHTML = (text) => {
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const inline = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
  const lines = String(text || "").replace(/\r\n/g, "\n").split("\n");
  const blocks = [];
  let bullets = null;
  let first = true;
  const flush = () => {
    if (bullets && bullets.length) {
      blocks.push('<ul style="margin:0 0 12px;padding-left:18px;color:#D1D5DB">' + bullets.map((b) => '<li style="margin-bottom:5px;line-height:1.6;font-size:14px">' + inline(b) + "</li>").join("") + "</ul>");
    }
    bullets = null;
  };
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) { flush(); continue; }
    const h = line.match(/^\*\*(.+?)\*\*:?$/);
    if (h) {
      flush();
      blocks.push('<div style="margin:' + (first ? "0" : "16px") + ' 0 6px;font-size:11.5px;font-weight:700;letter-spacing:.08em;color:#C8A84B;text-transform:uppercase">' + esc(h[1]) + "</div>");
      first = false;
      continue;
    }
    const li = line.match(/^[-*]\s+(.*)$/);
    if (li) { bullets = bullets || []; bullets.push(li[1]); first = false; continue; }
    flush();
    blocks.push('<p style="margin:0 0 10px;line-height:1.7;font-size:14.5px;color:#D9DBE1">' + inline(line) + "</p>");
    first = false;
  }
  flush();
  return blocks.join("");
};

// `site` = { siteUrl, stats, posts } for a client with a website (built by the GET handler), else null.
const makePortalHTML = (cl, pkg, notice, site = null) => {
  const webOnly = cl.packageId === "w-site";
  const webHTML = hasWebsite(cl) ? websitePortalHTML(cl, site || {}) : "";
  // How the business's own customers pay it (KB payments-connect): with the website when there is one, otherwise
  // under Your Information for a business taking bookings on its landing page.
  const custPay = hasWebsite(cl) || bookingOn(cl) ? customerPayCardHTML(cl, providersReady()) : "";
  // 🔴 A CLIENT WHO SELLS STRAIGHT FROM A WEBSITE IS NOT BILLED FOR LEADS. Mirrors the
  // agreement's own wording (see `resultWords` in contract-shared.cjs): if the contract says
  // Qualified Sales, the portal must not sit there telling them they pay per qualified lead.
  // Two copies of this portal exist, served and preview, and they change together.
  // 🔴 THE SAME VOCABULARY THE AGREEMENT USES, imported rather than written out again here.
  // This was a private copy with three words in it, so every other line in the portal that names
  // the billable thing, and there are seven, went on saying "lead" to a client billed per sale.
  const W = resultWords(cl);
  const RW = { many: W.kind === "sale" ? "sales" : "qualified leads", per: W.per, one: W.one.toLowerCase() };
  const noun = W.itNoun, nouns = W.itNoun + "s";
  const Noun = noun.charAt(0).toUpperCase() + noun.slice(1), Nouns = Noun + "s";

  // 🔴 A CLIENT WHO FINISHES ON STRIPE HAS TO BE TOLD IT WORKED. Before this they were
  // returned to the OS, an admin login they cannot use, so a completed action read as a
  // failure. Landing back on their own portal is only half the fix; the other half is
  // saying, in words, what just happened.
  const noticeHTML = notice === "card"
    ? '<div class="card" style="border-color:rgba(16,185,129,.3);background:rgba(16,185,129,.07)"><div style="font-size:14.5px;font-weight:700;color:#10B981;margin-bottom:4px">Your card is saved</div><div style="font-size:13px;color:#9CA3AF;line-height:1.65">Nothing has been charged. You are only billed for the ' + RW.many + ' we deliver, and you will receive an invoice by email each time.</div></div>'
    : notice === "success"
    ? '<div class="card" style="border-color:rgba(16,185,129,.3);background:rgba(16,185,129,.07)"><div style="font-size:14.5px;font-weight:700;color:#10B981;margin-bottom:4px">Payment set up</div><div style="font-size:13px;color:#9CA3AF;line-height:1.65">Thank you. Your billing is active and a receipt is on its way to your email.</div></div>'
    : notice === "pay-connected"
    ? '<div class="card" style="border-color:rgba(16,185,129,.3);background:rgba(16,185,129,.07)"><div style="font-size:14.5px;font-weight:700;color:#10B981;margin-bottom:4px">Connected</div><div style="font-size:13px;color:#9CA3AF;line-height:1.65">Customers who book on your website can now pay you online. The money goes straight to your account.</div></div>'
    : notice === "pay-cancelled" || notice === "pay-failed"
    ? '<div class="card" style="border-color:rgba(245,158,11,.3);background:rgba(245,158,11,.07)"><div style="font-size:14.5px;font-weight:700;color:#F59E0B;margin-bottom:4px">Not connected</div><div style="font-size:13px;color:#9CA3AF;line-height:1.65">' + (notice === "pay-failed" ? "That did not finish connecting. Please try again in a minute." : "You stopped before approving it, so nothing was connected.") + ' You can try again under How Your Customers Pay You.</div></div>'
    : notice === "cancel"
    ? '<div class="card" style="border-color:rgba(245,158,11,.3);background:rgba(245,158,11,.07)"><div style="font-size:14.5px;font-weight:700;color:#F59E0B;margin-bottom:4px">Nothing was saved</div><div style="font-size:13px;color:#9CA3AF;line-height:1.65">You closed the payment page before finishing. Nothing has been charged. Ask your account manager to resend the link whenever you are ready.</div></div>'
    : "";

  // From what has happened, not only what was picked by hand (KB client-stage-auto).
  const si = STAGES.findIndex((s) => s.id === stageOf(cl));
  // 🔴 THE AGREED RATE BEATS THE NICHE DEFAULT, and the portal was ignoring it. Sebastian
  // signed at $50 a qualified lead, an override stored on his record, while the niche table
  // says something else entirely. His Status tab was quoting the table. A client reading a
  // per-lead price in his own portal that is not the price in his own contract is the worst
  // kind of wrong: it looks authoritative. Same resolution the OS and the contract use.
  const pl = cl.billingPerLead != null && String(cl.billingPerLead).trim() !== ""
    ? Number(cl.billingPerLead)
    : PER_LEAD[cl.niche];
  const SC = ["#6366F1","#0891B2","#D97706","#7C3AED","#10B981","#2563EB","#059669","#6B7280"];
  const SL = ["Onboarding","Research","Building","Final Review","Active","Optimizing","Scaling","Paused"];
  const SD = ["We're gathering your business details, brand assets, and goals to get your account ready for launch.","Our team is researching your market, competitors, and ideal customers to shape your campaign strategy.","Your landing pages, ad creatives, and tracking are being built and connected behind the scenes.","Your campaign is going through final quality checks before it goes live.",`Your campaign is live and generating ${nouns}.`,`We're testing and refining your campaign to improve ${noun} quality and lower your cost per ${noun}.`,"Your campaign is performing well, so we're increasing reach and budget to drive more results.","Your campaign is currently paused. Reach out to your account manager with any questions."];
  const upgOpts = getUpgradeOptions(cl.packageId);
  // What THEIR agreement lists: features added after it was sent, or that they declined, are not theirs.
  const inclIds = contractFeatureIds(cl);
  const inclFeats = ALL_FEATURES.filter((f) => inclIds.includes(f.id));
  const exclFeats = ALL_FEATURES.filter((f) => !pkgHasFeature(cl.packageId, f.id) && upgOpts.some((p) => pkgHasFeature(p.id, f.id)));
  // v9 (KB complete-plan): after the first term the agreement runs month to month, so there is no renewal to warn about.
  const rolling = rollingTerm(cl);
  const dL = rolling ? Infinity : daysUntil(cl.contractEnd);
  const esc = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const scol = SC[si] || "#C8A84B";
  const prog = si >= 0 ? Math.round(((si + 1) / STAGES.length) * 100) : 0;
  const firstName = esc(String(cl.contactName || cl.name || "").split(" ")[0] || "");
  const cs = cl.campaignSetup || {};
  const bv = cl.brandVoice || {};
  const mediaItems = cl.mediaLibrary || [];
  // Their own photo, onto their own Google profile (KB google-listing, photos). Only offered once their profile is linked,
  // only on a JPG or PNG, and a photo already sent says so instead.
  const gbpOn = !!(cl.gbp && cl.gbp.location);
  const gbpSent = new Set((cl.gbpLog || []).filter((x) => x && x.type === "photo").map((x) => x.url));
  const gbpBtn = (m) => !gbpOn || !m || m.category === "video" || m.category === "review" || !photoUrlOk(m.url) ? ""
    : gbpSent.has(m.url) ? '<span class="media-gbp media-gbp-on">✓ On Google</span>'
    : '<button class="media-gbp" onclick="gbpPhoto(this)" title="Add this photo to your Google profile">Add to Google</button>';
  // Photo, logo, or both, picked right on the row (Bryson, 2026-11-30: "an easy way to move images from regular images to
  // logo and vise versa ... use one image for both"). Other files (video, reviews) keep their plain label. KB media-image-use.
  // What it shows, in the same dropdown (Bryson, 2026-12-01: categories for owner and team, results, customers, the
  // building and tools). KB photo-subjects.
  const USE_OPTS = [["photo:results", "Results"], ["photo:team", "Owner or team"], ["photo:customers", "Customers"], ["photo:place", "Building or tools"], ["logo", "Logo"], ["both", "Logo and photo"]];
  const useSel = (m) => { const u = imageUseOf(m); if (!u) return `<span class="media-cat">${esc(m.category)}</span>`;
    const cur = u === "photo" ? `photo:${subjectOf(m)}` : u;
    const opts = (cur === "photo:" ? [["photo:", "Photo: pick a type"]] : []).concat(USE_OPTS);
    return `<select class="media-use" onchange="mediaUse(this)" data-was="${cur}" aria-label="What this picture is" title="What this picture shows, or use it as your logo">${opts.map(([v, l]) => `<option value="${v}"${v === cur ? " selected" : ""}>${l}</option>`).join("")}</select>`; };
  const TONES = ["", "Professional", "Friendly & Casual", "Bold & Energetic", "Luxury & Premium"];
  const RECOMMENDED_ASSETS = ["Your logo", "3 to 5 strong photos of your work, product, or space", "A short video, even phone footage works great", "2 to 3 of your best customer reviews or quotes", "Before/after photos, if that fits your business"];

  const stageRows = STAGES.map((s, i) => {
    const tag = i < si ? "Done" : i === si ? "In Progress" : "Upcoming";
    const dot = i <= si ? SC[i] : "#374151";
    const tagColor = i < si ? "#6B7280" : i === si ? SC[i] : "#374151";
    return `<details class="stage-row"><summary class="stage-btn"><span class="stage-dot" style="background:${dot}"></span><span class="stage-name">${SL[i]}</span><span class="stage-tag" style="color:${tagColor}">${tag}</span></summary><div class="stage-desc">${SD[i]}</div></details>`;
  }).join("");
  const trackerHTML = STAGES.map((s, i) => '<div class="tk ' + (i < si ? "tk-done" : i === si ? "tk-cur" : "tk-up") + '"><span class="tk-dot"></span></div>').join("");
  const pf = STAGES.length > 1 ? (Math.max(si, 0) / (STAGES.length - 1)).toFixed(3) : "0";
  const fHTML = inclFeats.map((f) => '<div style="padding:5px 0;border-bottom:1px solid rgba(255,255,255,.05);font-size:13.5px;color:#9CA3AF;display:flex;align-items:center;gap:8px"><span style="color:#C8A84B;font-weight:700">✓</span>' + f.label + "</div>").join("");
  const uHTML = exclFeats.slice(0, 8).map((f) => '<div style="padding:5px 0;border-bottom:1px solid rgba(255,255,255,.05);font-size:13.5px;color:#374151;display:flex;align-items:center;gap:8px"><span>○</span>' + f.label + '<span style="margin-left:auto;font-size:10.5px;padding:1px 6px;border-radius:20px;background:rgba(200,168,75,.1);border:1px solid rgba(200,168,75,.2);color:#C8A84B">As you scale</span></div>').join("");
  // ── Upgrades ────────────────────────────────────────────────────────────────
  // 🔴 A TIER IS UNLOCKED BY AD BUDGET, NOT CHOSEN FROM A MENU. This section used to show
  // a flat "$700/mo" next to every option, which was wrong twice over: that figure is a
  // monthly MINIMUM the performance fee counts toward, not a price, and a client on $500 a
  // month of ad spend cannot move to Growth at all until their budget reaches $2,500.
  // Offering an upgrade someone does not qualify for, at a number they would never pay, is
  // how a portal turns into a complaint. Bryson caught it 2026-08-26.
  const budgetOf = (v) => {
    const n = Number(String(v == null ? "" : v).replace(/[^0-9.]/g, ""));
    return Number.isFinite(n) && n > 0 ? n : 0;
  };
  const curBudget  = budgetOf(cl.adBudget);
  const perLeadNow = cl.billingPerLead != null ? Number(cl.billingPerLead) : (pl || 0);
  const usd = (n) => "$" + Number(n || 0).toLocaleString();
  // On the new terms (KB complete-plan) no ad plan has a monthly fee: moving up a tier changes what is included,
  // never what they pay per lead. An older agreement still reads in its own words, minimum and all.
  const noMin = noMinimumTerms(cl);

  const upgSection = upgOpts.length === 0 ? "" :
    '<div class="card" id="upgrade-section"><div class="lbl">Ready to Scale</div>' +
    '<div style="font-size:13px;color:#9CA3AF;line-height:1.65;margin-bottom:6px">Your plan is set by your <strong style="color:#F0F2FF">monthly ad budget</strong>, not chosen from a list. Raise the budget and the next tier unlocks, along with everything in it.</div>' +
    (noMin
      ? '<div style="font-size:12.5px;color:#6B7280;line-height:1.65;margin-bottom:12px">There is <strong style="color:#9CA3AF">no monthly fee</strong> on any tier. You keep paying per ' + noun + ', the same as today. Ad spend is paid by you directly to Google and Meta and is never part of it.</div>'
      : '<div style="font-size:12.5px;color:#6B7280;line-height:1.65;margin-bottom:12px">Each figure below is a <strong style="color:#9CA3AF">monthly minimum</strong>, not an added fee. You pay that minimum or your per-' + noun + ' total, <strong style="color:#9CA3AF">whichever is higher, never both</strong>. Ad spend is paid by you directly to Google and Meta and is never part of it.</div>') +
    (curBudget > 0
      ? '<div style="font-size:12.5px;color:#6B7280;margin-bottom:12px;padding:7px 10px;border-radius:8px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.06)">Your current ad budget: <strong style="color:#C8A84B">' + usd(curBudget) + '/mo</strong></div>'
      : '<div style="font-size:12.5px;color:#6B7280;margin-bottom:12px;padding:7px 10px;border-radius:8px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.06)">Tell us your monthly ad budget in My Info and we can show you exactly which tiers are open to you.</div>') +
    upgOpts.map((p, i) => {
      const newFeats = ALL_FEATURES.filter((f) => pkgHasFeature(p.id, f.id) && !pkgHasFeature(cl.packageId, f.id));
      const shown = newFeats.slice(0, 6);
      const extra = newFeats.length - shown.length;
      const featHTML = shown.length ? `<div class="uopt-feats-top">What you'll add</div><div class="uopt-feats">${shown.map((f) => `<span class="uopt-feat">+ ${f.label}</span>`).join("")}${extra > 0 ? `<span class="uopt-feat uopt-more">+${extra} more</span>` : ""}</div>` : "";

      // Combined packages need BOTH the tier floor and the two-platform unlock, and the
      // higher of the two is the real requirement. Saying only the tier floor would set up
      // a client to raise their budget and still be told no.
      const isCombo = /google/i.test(p.platform || "") && /meta/i.test(p.platform || "");
      const needed  = Math.max(Number(p.minBudget) || 0, isCombo ? COMBO_MIN_BUDGET : 0);
      const qualifies = curBudget > 0 && curBudget >= needed;
      const shortfall = Math.max(0, needed - curBudget);

      const qualHTML = needed > 0
        ? (curBudget <= 0
            ? `<div class="uopt-qual">Unlocks at <strong>${usd(needed)}/mo</strong> of ad budget</div>`
            : qualifies
              ? `<div class="uopt-qual uopt-qual-yes">You qualify. Your ${usd(curBudget)} budget meets the ${usd(needed)} needed</div>`
              : `<div class="uopt-qual">Unlocks at <strong>${usd(needed)}/mo</strong> of ad budget. That is ${usd(shortfall)}/mo more than you run today</div>`)
        : "";

      const feeHTML = (noMin
          ? `<div class="uopt-fee">No monthly fee` + (perLeadNow > 0 ? `<div class="uopt-fee-alt">${usd(perLeadNow)} ${RW.per}, as now</div>` : "")
          : `<div class="uopt-fee">${usd(p.price)}<span class="uopt-fee-sub">/mo minimum</span>`
            + (perLeadNow > 0 ? `<div class="uopt-fee-alt">or ${usd(perLeadNow)} ${RW.per}, whichever is higher</div>` : ""))
        + (Number(p.setup) > 0 ? `<div class="uopt-fee-alt">${usd(p.setup)} one-time build</div>` : "")
        + `</div>`;

      // A locked option stays visible and readable, because knowing what the next step costs
      // is the point of showing it, but it cannot be selected.
      return `<div class="uopt${qualifies ? "" : " uopt-locked"}" id="u${i}" data-name="${p.name} (${p.platform})${noMin ? "" : ` ${usd(p.price)}/mo minimum`}"${qualifies ? ` onclick="selUpg(this,${i})"` : ""}>${qualHTML}<div style="display:flex;justify-content:space-between;gap:12px"><div><div style="font-size:14.5px;font-weight:700;color:#F0F2FF">${p.name}</div><div style="font-size:11.5px;color:#6B7280">${p.platform}</div></div>${feeHTML}</div>${featHTML}</div>`;
    }).join("") +
    '<div style="font-size:12px;color:#4B5563;line-height:1.6;margin-top:10px">Ready to raise your budget? Mention it on your next check-in and we will walk through whether the extra spend is worth it in your market before anything changes.</div>' +
    '<div id="upg-action"><button class="btn" id="upgbtn" disabled onclick="askUpg()" style="opacity:.4">Ask About Scaling Up</button></div></div>';
  const contractAlert = (dL <= 30 && dL >= 0) ? '<div style="margin-top:10px;padding:8px 10px;border-radius:8px;background:rgba(245,158,11,.1);border:1px solid rgba(245,158,11,.25);font-size:12.5px;color:#F59E0B">Contract renewing in ' + dL + " days. Your account manager will be in touch.</div>" : "";
  // Latest report in full, then every earlier one a tap away. `reportHistory` is written by
  // report-shared from 2026-10-07; a client sent reports before that has only the latest.
  const repWhen = (r) => { try { return new Date(r.sentAt).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "America/Phoenix" }); } catch { return ""; } };
  const repKind = (r) => (r.period === "monthly" ? "Monthly" : "Weekly") + " report";
  const history = (Array.isArray(cl.reportHistory) && cl.reportHistory.length ? cl.reportHistory : cl.latestReport && cl.latestReport.text ? [cl.latestReport] : []).filter((r) => r && r.text);
  const reportSection = history.length
    ? '<div class="card rep-card"><div class="lbl">' + repKind(history[0]) + '</div><div class="rep-h">Sent ' + esc(repWhen(history[0])) + '</div><div class="rep-body">' + reportTextToHTML(history[0].text) + "</div></div>"
      + (history.length > 1
        ? '<div class="card"><div class="lbl">Earlier reports</div>' + history.slice(1).map((r) => '<details class="rep-old"><summary><span>' + repKind(r) + '</span><span class="rep-d">' + esc(repWhen(r)) + '</span></summary><div class="rep-body">' + reportTextToHTML(r.text) + "</div></details>").join("") + "</div>"
        : "")
    : '<div class="card"><div class="lbl">Performance Reports</div><div style="font-size:13.5px;color:#9CA3AF;line-height:1.6">Your first performance report will appear here once it\'s sent.</div></div>';

  // ─── LEADS THE CLIENT CAN ACTUALLY SEE ───────────────────────────────────────
  // Sebastian asked Bryson, on the call of 2026-09-08, where he sees his leads in the portal.
  // The honest answer was nowhere: the portal showed the written performance report and no
  // leads at all. A client paying per qualified lead could not see the leads he is paying for.
  //
  // Display only, no controls, and that is deliberate. BoldLine grades the leads, not the
  // client (decided 2026-08-25), so a client-facing "mark qualified" screen was never built
  // and this does not sneak one in. He can see which ones were counted, which is the number
  // his invoice is built from, and he can chase any of them. He cannot change the grading.
  const leadRows = (Array.isArray(cl.leadsLog) ? cl.leadsLog : []).slice(0, 100);
  const leadDate = (d) => { try { return new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric" }); } catch { return ""; } };
  const qualifiedCount = leadRows.filter((l) => l && l.qualified).length;
  // Where a lead came from, in the words a business owner uses. Read from what the lead form
  // and the call line already store (KB call-tracking, attribution); never guessed.
  const srcOf = (l) => {
    const u = String(l.utm_source || "").toLowerCase();
    if (l.source === "call_tracking") return "Phone call from your ad";
    if (l.gclid || l.wbraid || l.gbraid || /google/.test(u)) return "Google ad";
    if (l.fbclid || /facebook|instagram|meta|^fb$|^ig$/.test(u)) return "Facebook or Instagram ad";
    if (l.source && !/^(unknown|landing|form|test)$/i.test(l.source) && !/[_-]/.test(l.source)) return esc(String(l.source).slice(0, 40));
    return "";
  };

  // 🔴 THE EMPTY STATE MUST NOT PROMISE SOMETHING THE OS CANNOT DO. Bryson, 2026-09-17, on a
  // client whose customers buy through Shopify: *"are we able to track the sales even though it
  // will go through his shopify when they actually buy"*. No. Leads arrive through OUR form, so
  // the OS sees every one. A sale happens on the client's own store, which the OS has no
  // connection to, and the agreement says so in terms: counts are taken from the client's own
  // order records, and those records govern.
  //
  // So a sale client's list is empty and will stay empty until somebody enters a figure.
  // "Every enquiry your ads bring in will appear here the moment it arrives" would be a
  // straightforward lie on that page, and the client is the one person who can check it.
  const blurb = W.kind === "sale"
    ? "Sales are counted from your own order records, not from ours, because your checkout is on your own store. We agree the count with you before anything is invoiced."
    : "Every enquiry your ads bring in will appear here, with their contact details, the moment it arrives.";
  // 🔴 A WEBSITE-ONLY CLIENT IS NOT BILLED PER LEAD (Bryson, 2026-10-09, after seeing their portal on a phone): no
  // "qualified" count, no line about an invoice built from it. Just their enquiries.
  const leadsTitle = webOnly ? "Your enquiries" : `Your ${Nouns}`;
  const recentCount = leadRows.filter((l) => l.receivedAt && Date.now() - Date.parse(l.receivedAt) <= 30 * 864e5).length;
  const leadsSection = !leadRows.length
    ? `<div class="card"><div class="lbl">${leadsTitle}</div><div style="font-size:13.5px;color:#6B7280;line-height:1.6">${webOnly ? "Every enquiry from your website will appear here, with their contact details, the moment it arrives. You also get each one by email." : blurb}</div></div>`
    : `<div class="card"><div class="lbl">${leadsTitle}</div>`
      + '<div style="display:flex;gap:18px;margin-bottom:14px;flex-wrap:wrap">'
      + '<div><div style="font-size:22px;font-weight:800;color:#F9FAFB;line-height:1.2">' + leadRows.length + '</div><div style="font-size:11.5px;color:#6B7280">Total</div></div>'
      + (webOnly
        ? '<div><div style="font-size:22px;font-weight:800;color:#C8A84B;line-height:1.2">' + recentCount + '</div><div style="font-size:11.5px;color:#6B7280">In the last 30 days</div></div>'
        : '<div><div style="font-size:22px;font-weight:800;color:#C8A84B;line-height:1.2">' + qualifiedCount + '</div><div style="font-size:11.5px;color:#6B7280">Counted as qualified</div></div>')
      + '</div><div class="lead-list">'
      + leadRows.map((l) => {
          const name = esc(l.name || (l.source === "call_tracking" ? "Phone call" : "Enquiry"));
          // Tap to call, tap to email. He is reading this on a phone and the whole point of a
          // lead is speed: a number he has to retype is a number he rings tomorrow.
          const phone = l.phone ? '<a href="tel:' + esc(String(l.phone).replace(/[^0-9+]/g, "")) + '" style="color:#C8A84B;text-decoration:none">' + esc(l.phone) + '</a>' : "";
          const email = l.email ? '<a href="mailto:' + esc(l.email) + '" style="color:#C8A84B;text-decoration:none;word-break:break-all">' + esc(l.email) + '</a>' : "";
          const contact = [phone, email].filter(Boolean).join('<span style="color:#374151"> · </span>');
          const badge = l.qualified ? '<span style="flex-shrink:0;font-size:10.5px;font-weight:700;color:#C8A84B;border:1px solid rgba(200,168,75,.4);border-radius:20px;padding:2px 8px;white-space:nowrap">Qualified</span>' : "";
          return '<div class="lead">'
            + '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px">'
            + '<div style="min-width:0"><div style="font-size:14.5px;font-weight:600;color:#F9FAFB">' + name + '</div>'
            + '<div style="font-size:12px;color:#8A90A2;margin-top:2px"><time data-ts="' + esc(l.receivedAt || "") + '">' + esc(leadDate(l.receivedAt)) + '</time>' + (srcOf(l) ? '<span style="color:#4B5563"> · </span>' + srcOf(l) : "") + '</div></div>'
            + badge + '</div>'
            + (contact ? '<div style="font-size:13.5px;margin-top:5px;line-height:1.7">' + contact + '</div>' : "")
            + (l.message ? '<div style="font-size:13px;color:#9CA3AF;margin-top:5px;line-height:1.6">' + esc(String(l.message).slice(0, 300)) + '</div>' : "")
            + '</div>';
        }).join("") + '</div>'
      + (webOnly ? "" : '<div style="font-size:12.5px;color:#8A90A2;margin-top:14px;line-height:1.6">Qualified means we counted it as a real enquiry worth quoting. That is the number your invoice is based on. If you think one is wrong, reply to any of our emails and we will look at it.</div>')
      + '</div>';

  // ─── HOW THE CLIENT PAYS US ──────────────────────────────────────────────────
  // Bryson, 2026-09-08: *"in the os he doesnt have a place to add a payment method for when
  // i bill him"*. He was right and it was worse than it sounds. The only route to a card was
  // Bryson pressing a button in the OS and then emailing the resulting Stripe link by hand,
  // so a client who lost that email had nowhere to go and no way to ask. On a results-only
  // deal, which is what our first client is on, no card means no way to invoice a lead we
  // have already delivered.
  //
  // 🔴 THE LINK IS CREATED IN THE OS, NEVER HERE. The portal only ever SHOWS the link Stripe
  // already issued (`billingCheckoutUrl`), because creating one is a write against a payment
  // processor and the portal is a read-mostly surface a token opens. Stripe clears the field
  // itself the moment the card is saved, so this card cannot go on offering a spent link.
  const billStatus = String(cl.billingStatus || "none");
  const cardOnFile = billStatus === "active" || billStatus === "card_on_file" || !!cl.stripeSubscriptionId;
  const perLeadLine = pl
    ? "You are billed $" + pl + " " + RW.per + ". Nothing is charged for anything else."
    : "Your agreement sets out what you are billed and when.";
  // 🔴 THE BUTTON IS ALWAYS THERE, AND IT NEVER WAITS ON US. It used to appear only once
  // Bryson had created a Stripe link in the OS and pasted it in; with no link the client
  // read "your account manager will send you a secure link", which is a dead end dressed up
  // as an answer. Now the button asks the server for a fresh payment page every time, so a
  // client ready to pay on a Sunday night can, and Bryson has nothing to send.
  const payBody = cardOnFile
    ? '<div style="font-size:14.5px;font-weight:700;color:#10B981;margin-bottom:6px">Payment method saved</div>'
      + '<div style="font-size:13px;color:#9CA3AF;line-height:1.7">' + esc(perLeadLine) + ' Your card is held securely by Stripe, our payment processor. We never see or store the number. To change the card, reply to any of our emails and we will send you a new link.</div>'
    : '<div style="font-size:13px;color:#9CA3AF;line-height:1.7;margin-bottom:4px">' + esc(perLeadLine) + ' Add a card here and it is saved for future invoices. <strong style="color:#F0F2FF">Nothing is charged today.</strong> Your card details go straight to Stripe, our payment processor, and we never see or store the number.</div>'
      + '<button class="btn" id="bl-pay-btn" onclick="blStartCard(this)">Add My Payment Method</button>'
      + '<div id="bl-pay-note" style="font-size:11.5px;color:#6B7280;margin-top:7px;line-height:1.5">Opens a secure Stripe page. You can pay by card or bank transfer.</div>';
  // 🔴 INSIDE "YOUR INFORMATION", NOT A SECTION OF ITS OWN. Bryson, 2026-09-08: *"put the
  // connect payment option under the your information section under the account tab"*. It
  // first shipped as its own tap-to-open section, which meant a client had to know to open
  // it. Your Information is the one section a new client already opens, because it is where
  // he fills everything else in, and this sits directly under the card where he connects his
  // ad account. Same trip, no extra tap.
  const payCard = '<div class="card"' + (cardOnFile ? "" : ' style="border-color:rgba(200,168,75,.4);background:rgba(200,168,75,.05)"')
    + '><div class="lbl"' + (cardOnFile ? "" : ' style="color:#C8A84B;font-size:12.5px"') + '>Payment Method</div>' + payBody + '</div>';

  // ─── THE WORDS THEIR OWN CUSTOMERS USED ──────────────────────────────────────
  // Bryson, 2026-09-08: *"add in the client portal a spot for them to put their own
  // testimonials"*. Until now the only way a real review reached a landing page was Bryson
  // typing it into the OS himself, from something the client had emailed him, which means
  // the highest-converting block on the page depended on a manual round trip nobody
  // scheduled. The client has the reviews. He should be able to put them in.
  //
  // 🔴 REAL ONES ONLY, AND THE COPY SAYS SO. Nothing here is ever written or embellished by
  // the AI (standing rule, and the landing page builder is told the same). A review that
  // sounds better than the truth is a promise a stranger makes on the business's behalf.
  //
  // 🔴 ONE PER LINE, NAME AFTER A DASH, AND A PLAIN HYPHEN IS WHAT HE WILL ACTUALLY TYPE.
  // The owner-side field has always documented an em dash, which no one types on a phone
  // keyboard, so the parser in landing.mjs now takes a plain hyphen too.
  const reviewLines = String(cl.reviews || "").split("\n").map((l) => l.trim()).filter(Boolean);
  const reviewsCard = '<div class="card"><div class="lbl">Your Reviews</div>'
    + '<div style="font-size:12.5px;color:#9CA3AF;margin-bottom:10px;line-height:1.6">Real things your customers have said about you. These go on your landing page and your website, where they do more to win a job than anything else on them. Put one per line, and add their name after a dash so we can show who said it.</div>'
    + '<div style="font-size:11.5px;color:#6B7280;margin-bottom:8px;line-height:1.6">Copy them straight from your Google reviews, texts, or emails. We never write these for you or change the wording.</div>'
    + '<textarea class="inp" data-key="reviews" rows="6" style="resize:vertical;line-height:1.55;min-height:110px" placeholder="They came out the same day and the van looks brand new. - Marcus B.&#10;Fair price, no surprises, and they cleaned up after. - Dana R.">' + esc(cl.reviews || "") + '</textarea>'
    + '<div style="font-size:11.5px;color:#6B7280;margin-top:-2px;line-height:1.6">' + (reviewLines.length ? reviewLines.length + (reviewLines.length === 1 ? " review saved. It shows" : " reviews saved. They show") + ' on your page the next time we build it.' : "Up to six show on your page. Leave this blank and the reviews section is hidden rather than filled with anything made up.") + '</div></div>';

  // Connect Your Ad Accounts — shown ONLY for the platform(s) this client's package runs.
  const hasGoogle = /google/i.test((pkg && pkg.platform) || "");
  const hasMeta = /meta|facebook|instagram/i.test((pkg && pkg.platform) || "");
  const gVid = process.env.GOOGLE_CONNECT_VIDEO || "";
  const mVid = process.env.META_CONNECT_VIDEO || "";
  const mBiz = process.env.META_BUSINESS_ID || "";
  // Optional embedded video if a URL is ever set; otherwise nothing (the written
  // steps + the AI helper below replace the walkthrough video — no "coming soon"
  // placeholder to make a promise we're not keeping).
  const videoBox = (url, label) => url
    ? `<div style="position:relative;padding-bottom:56.25%;height:0;border-radius:10px;overflow:hidden;margin-bottom:12px;background:#000"><iframe src="${esc(url)}" title="${esc(label)}" allow="fullscreen" style="position:absolute;inset:0;width:100%;height:100%;border:none"></iframe></div>`
    : "";
  const olS = "margin:2px 0 10px;padding-left:18px;color:#9CA3AF;font-size:13px;line-height:1.9";
  // 🔴 THE CLIENT HAS TO ACCEPT. Bryson, 2026-10-21: "make sure that it's very clear that the client has to accept the
  // request after they put their number in". Saving the number only sends the request; nothing runs until they accept
  // it in Google (or add us as a partner on Meta). So that step is a box of its own under each Save, it turns into
  // "Waiting for you" once they've saved, the Status tab carries the same reminder at the top, and it all flips to
  // "Connected" by itself when we can see the account (observeAccess on each visit). KB ad-account-link.
  const gReq = cl.googleLinkRequest || null, mAcc = cl.metaAccess || null;
  const gId = digitsOnly(cl.googleAdsCustomerId);
  const gActive = hasGoogle && gReq && gReq.status === "active" && digitsOnly(gReq.id) === gId;
  const gWaiting = hasGoogle && gReq && (gReq.status === "sent" || gReq.status === "pending") && digitsOnly(gReq.id) === gId;
  const gFailed = hasGoogle && gReq && gReq.status === "failed" && digitsOnly(gReq.id) === gId;
  const mConnected = hasMeta && mAcc && mAcc.status === "connected" && digitsOnly(mAcc.adAccountId) === digitsOnly(cl.metaAdAccountId);
  // Only once we have actually LOOKED and been refused (or they have just saved). A number Bryson typed in the OS that
  // nobody has checked yet must not put a pulsing "one step left" on a client who may well be connected already.
  const mWaiting = hasMeta && mAcc && mAcc.status === "waiting" && digitsOnly(mAcc.adAccountId) === digitsOnly(cl.metaAdAccountId);
  const stepBox = (title, waiting, body) => `<div style="margin-top:14px;padding:14px 16px;border-radius:14px;border:2px solid ${waiting ? "#F59E0B" : "rgba(200,168,75,.55)"};background:${waiting ? "rgba(245,158,11,.09)" : "rgba(200,168,75,.07)"}"><div style="display:flex;align-items:center;gap:9px;font-size:14.5px;font-weight:800;color:${waiting ? "#F59E0B" : "#E8C96A"}">${waiting ? '<span class="acc-pulse" style="width:9px;height:9px;border-radius:50%;background:#F59E0B;flex-shrink:0"></span>' : ""}${title}</div><div style="font-size:13px;color:#D1D5DB;line-height:1.65;margin-top:6px">${body}</div></div>`;
  const connectedBox = (text) => `<div style="margin-top:14px;padding:13px 16px;border-radius:14px;border:2px solid rgba(16,185,129,.45);background:rgba(16,185,129,.08);font-size:14px;font-weight:700;color:#10B981">✓ ${text}</div>`;
  const gSteps = `<ol style="margin:6px 0 0;padding-left:18px"><li>Sign in at <b>ads.google.com</b>.</li><li>Click <b>Admin</b>, then <b>Access and security</b>.</li><li>Open the <b>Managers</b> tab and click <b>Accept</b> next to BoldLine Media.</li></ol>`;
  const gStep2 = !hasGoogle ? "" : gActive ? connectedBox(`Connected. We manage your Google Ads account (${esc(prettyCid(gId))}).`)
    : gWaiting ? stepBox("Waiting for you: accept our request", true, `We've sent a manager request to your Google Ads account (${esc(prettyCid(gId))}). We can't start your ads until you accept it:${gSteps}`)
    : gFailed ? stepBox("Next: accept our request", false, `We're sending a manager request to your Google Ads account (${esc(prettyCid(gId))}) shortly. When it arrives, accept it:${gSteps}`)
    : gId ? stepBox("Next: confirm your number, then accept our request", false, `Type your Customer ID in both boxes above and tap <b>Save</b>. That sends a manager request to your Google Ads account, and nothing can run until you accept it:${gSteps}`)
    : stepBox("After you save: accept our request", false, `The moment you save, we send a manager request to your Google Ads account. Nothing can run until you accept it:${gSteps}`);
  const mSteps = (biz) => `<ol style="margin:6px 0 0;padding-left:18px"><li>Go to <b>business.facebook.com</b> and open <b>Settings</b>.</li><li>Click <b>Partners</b>, then <b>Add</b>${biz ? `, and enter our Business ID <b>${esc(biz)}</b>` : ", and enter the Business ID we give you"}.</li><li>Share your <b>ad account</b> and <b>Page</b> with us, with <b>Manage</b> access.</li></ol>`;
  const accessBanner = (gWaiting || mWaiting) ? `<div class="card" style="border:2px solid #F59E0B;background:rgba(245,158,11,.08)"><div style="display:flex;align-items:center;gap:9px;font-size:15.5px;font-weight:800;color:#F59E0B"><span class="acc-pulse" style="width:10px;height:10px;border-radius:50%;background:#F59E0B;flex-shrink:0"></span>One step left before your ads can run</div><div style="font-size:13.5px;color:#D1D5DB;line-height:1.65;margin:8px 0 12px">${gWaiting ? `<div style="margin-bottom:8px"><b>Accept our request in Google Ads.</b> In Google Ads, click <b>Admin</b>, then <b>Access and security</b>, then the <b>Managers</b> tab, and click <b>Accept</b> next to BoldLine Media.</div>` : ""}${mWaiting ? `<div><b>Add BoldLine as a partner on Meta.</b> In <b>business.facebook.com</b>, open <b>Settings</b>, then <b>Partners</b>, click <b>Add</b>${mBiz ? ` and enter our Business ID <b>${esc(mBiz)}</b>` : ""}, and share your ad account and Page with <b>Manage</b> access.</div>` : ""}</div><button class="btn" style="margin:0" onclick="goConnect()">Show me how</button></div>` : "";
  const googleConnect = hasGoogle ? `<div class="card" id="conn-card"><div class="lbl" style="color:#C8A84B;font-size:12.5px">Connect Your Google Ads</div><div style="font-size:12.5px;color:#9CA3AF;margin-bottom:12px;line-height:1.6">So we can run and manage your Google Ads, we need your <b style="color:#E5E7EB">Customer ID</b> and manager access. You always own the account and pay Google directly. We only manage it.</div>${videoBox(gVid, "How to connect Google Ads")}<ol style="${olS}"><li>Sign in at <b>ads.google.com</b>. No account yet? Tell us and we'll set one up with you.</li><li>Find your <b>Customer ID</b>: top-right corner, a 10-digit number like <b>123-456-7890</b>.</li><li><b>Add a payment method</b> if you haven't yet: <b>Billing → Payments → Add payment method</b>. You pay Google directly for ad spend. We never hold or touch it.</li><li>Enter your Customer ID below, twice so a typo can't slip through, and tap <b>Save</b>.</li><li><b>Accept our request</b> in Google Ads (the box under Save shows you how).</li></ol><input class="inp" data-key="googleAdsCustomerId" placeholder="Google Ads Customer ID (123-456-7890)" value="${esc(cl.googleAdsCustomerId || "")}"><input class="inp" data-key="googleAdsCustomerIdConfirm" inputmode="numeric" autocomplete="off" placeholder="Type it again to confirm" value=""><button class="btn" style="margin-top:10px" onclick="saveInfo(this)">Save</button><div style="font-size:11.5px;color:#6B7280;margin-top:7px;line-height:1.5">Saving here saves everything on this tab.</div><div id="gads-note" role="status" style="display:none"></div>${gStep2}</div>` : "";
  const metaConnect = hasMeta ? `<div class="card"${hasGoogle ? "" : ' id="conn-card"'}><div class="lbl" style="color:#C8A84B;font-size:12.5px">Connect Your Facebook &amp; Instagram Ads</div><div style="font-size:12.5px;color:#9CA3AF;margin-bottom:12px;line-height:1.6">So we can run and manage your Meta ads, we need your <b style="color:#E5E7EB">Ad Account ID</b>, your <b style="color:#E5E7EB">Facebook Page ID</b>, your <b style="color:#E5E7EB">Dataset (Pixel) ID</b>, and partner access. You always own the account and pay Meta directly. We only manage it.</div>${videoBox(mVid, "How to connect Meta Ads")}<ol style="${olS}"><li>Go to <b>business.facebook.com</b> → <b>Settings</b>.</li><li><b>Ad Account ID:</b> Accounts → Ad accounts → your account → copy the number (digits only).</li><li><b>Page ID:</b> Accounts → Pages → your Page → copy the Page ID.</li><li><b>Add a payment method</b> to your ad account: <b>Billing → Payment settings → Add payment method</b>. You pay Meta directly for ad spend. We never hold or touch it.</li><li><b>Dataset (Pixel) ID:</b> go to <b>Events Manager</b> → <b>Data sources</b> → click your dataset → the ID is the long number under its name. On <b>Shopify</b> this is created for you when you connect the Facebook &amp; Instagram sales channel, and while you are there set <b>data sharing to Maximum</b> so your sales report back properly.</li><li>For Instagram ads, make sure your <b>Instagram account is linked</b> to your Page: <b>Page → Settings → Linked accounts</b>.</li><li>Share access: <b>Partners → Add</b>${mBiz ? `, enter our Business ID <b>${esc(mBiz)}</b>` : ", enter the Business ID we give you"}, and share your ad account + Page as <b>Manage</b>.</li><li>Enter the IDs below and tap <b>Save</b>.</li></ol><input class="inp" data-key="metaAdAccountId" placeholder="Meta Ad Account ID (digits only)" value="${esc(cl.metaAdAccountId || "")}"><input class="inp" data-key="metaPageId" placeholder="Facebook Page ID" value="${esc(cl.metaPageId || "")}"><input class="inp" data-key="metaPixelId" placeholder="Meta Dataset / Pixel ID (digits only)" value="${esc(cl.metaPixelId || "")}"><button class="btn" style="margin-top:10px" onclick="saveInfo(this)">Save</button><div style="font-size:11.5px;color:#6B7280;margin-top:7px;line-height:1.5">Saving here saves everything on this tab.</div><div id="meta-note" role="status" style="display:none"></div>${mConnected ? connectedBox("Connected. We can see your Meta ad account.") : stepBox(mWaiting ? "Waiting for you: add BoldLine as a partner" : "Then: add BoldLine as a partner", mWaiting, `We can't manage your ads until you share your account with us:${mSteps(mBiz)}`)}</div>` : "";
  // Onboarding AI helper — a sandboxed chat (text + screenshot) that walks the
  // client through connecting their ad account. Shown only when there's a
  // platform to connect. Talks to netlify/functions/portal-assistant.
  const assistantWidget = (hasGoogle || hasMeta) ? `<div class="card"><div class="lbl" style="color:#C8A84B;font-size:12.5px">Stuck? Ask our AI Helper</div><div style="font-size:12.5px;color:#9CA3AF;margin-bottom:10px;line-height:1.6">Not sure where to click? Ask a question or send a screenshot of your screen and we'll walk you through it, one step at a time.</div><div id="bl-help-thread" style="display:flex;flex-direction:column;gap:8px;margin-bottom:10px"></div><div id="bl-help-img" style="display:none;font-size:11.5px;color:#C8A84B;margin-bottom:6px"></div><textarea id="bl-help-input" class="inp" rows="2" placeholder="Type your question…" style="resize:vertical;margin-bottom:6px"></textarea><div style="display:flex;gap:6px"><input type="file" id="bl-help-file" accept="image/*" style="display:none" onchange="blHelpPickImg(this)"><button type="button" class="btn" style="margin-top:0;width:auto;flex:0 0 auto;padding:10px 12px;font-size:12.5px" onclick="document.getElementById('bl-help-file').click()">Attach Screenshot</button><button type="button" class="btn" id="bl-help-send" style="margin-top:0;flex:1" onclick="blHelpSend()">Send</button></div></div>` : "";
  const connectSection = googleConnect + metaConnect + assistantWidget;

  // ─── RESULTS FIRST ───────────────────────────────────────────────────────────
  // Bryson, 2026-10-07: "do you think we should do anything to it". The answer was that the
  // first screen a client sees answered "which setup step are we on", which matters for two
  // weeks and is then the same picture forever, while the question they actually open the
  // portal with is "is my money working". The OS already holds both halves of that answer:
  // every enquiry (leadsLog, our own form, so it is complete) and the ad account's own
  // 30-day numbers (adPerf, written by ads-sync). Nothing here is estimated or invented.
  //
  // 🔴 SPEND IS SHOWN AS THEIRS, PAID TO THE PLATFORM. The client pays Google and Meta
  // directly and BoldLine never holds ad money (hard constraint), so the tile says so rather
  // than reading like a bill from us.
  //
  // Days are counted on Phoenix calendar days, the same clock every other number in the OS
  // uses, so a lead at 11pm on the 30th does not land in a different month here than in the
  // invoice. The lead's own time is shown in the client's local time by the page script.
  const phxDay = (d) => new Date(d).toLocaleDateString("en-CA", { timeZone: "America/Phoenix" });
  const nowMs = Date.now();
  const dated = leadRows.length ? (Array.isArray(cl.leadsLog) ? cl.leadsLog : []).filter((l) => l && l.receivedAt && !Number.isNaN(new Date(l.receivedAt).getTime())) : [];
  const last30 = dated.filter((l) => nowMs - new Date(l.receivedAt).getTime() < 30 * 864e5);
  const q30 = last30.filter((l) => l.qualified).length;
  const thisMonth = phxDay(nowMs).slice(0, 7);
  const [ty, tm] = thisMonth.split("-").map(Number);
  const prevMonth = (tm === 1 ? ty - 1 : ty) + "-" + String(tm === 1 ? 12 : tm - 1).padStart(2, "0");
  const monthName = (ym) => new Date(ym + "-15T12:00:00Z").toLocaleDateString("en-US", { month: "long", timeZone: "UTC" });
  const nThis = dated.filter((l) => phxDay(l.receivedAt).slice(0, 7) === thisMonth).length;
  // Compared with the same point last month, not all of it: on the 7th, "7 fewer than all of
  // September" makes a strong start read like a bad month.
  const dom = Number(phxDay(nowMs).slice(8, 10));
  const nPrev = dated.filter((l) => { const k = phxDay(l.receivedAt); return k.slice(0, 7) === prevMonth && Number(k.slice(8, 10)) <= dom; }).length;
  const perf = (cl.adPerf && cl.adPerf.totals) || null;
  const spend30 = perf ? Number(perf.spend30d) || 0 : 0;
  const clicks30 = perf ? Number(perf.clicks) || 0 : 0;
  const cpl = spend30 > 0 && last30.length ? spend30 / last30.length : null;
  const money = (n) => "$" + Math.round(Number(n) || 0).toLocaleString("en-US");
  const money2 = (n) => "$" + (Number(n) >= 100 ? Math.round(Number(n)).toLocaleString("en-US") : Number(n).toFixed(2));
  const payTo = hasGoogle && hasMeta ? "Google and Meta" : hasMeta ? "Meta" : "Google";
  const showResults = !webOnly && (si >= 4 || dated.length > 0 || spend30 > 0);
  const delta = nThis - nPrev;
  const hadPrev = dated.some((l) => phxDay(l.receivedAt).slice(0, 7) <= prevMonth);
  const trendLine = nThis === 0 && nPrev === 0 ? "None yet this month"
    : !hadPrev ? "Your first month"
    : delta === 0 ? "Level with this point in " + monthName(prevMonth)
    : (delta > 0 ? delta + " more" : -delta + " fewer") + " than this point in " + monthName(prevMonth);
  const tile = (label, value, sub, gold) => `<div class="kpi"><div class="kpi-l">${label}</div><div class="kpi-v${gold ? " g" : ""}">${value}</div><div class="kpi-s">${sub}</div></div>`;
  const kpis = '<div class="kpis">'
    + tile(Nouns + ", 30 days", String(last30.length), W.kind === "sale" ? "Counted from your order records" : q30 + " counted as qualified", true)
    + tile(Nouns + " in " + monthName(thisMonth), String(nThis), esc(trendLine))
    + tile("Ad spend, 30 days", perf ? money(spend30) : "Not yet", perf ? "Paid by you straight to " + payTo : "Shows once your ad account is connected")
    + tile("Cost per " + noun, cpl != null ? money2(cpl) : "Not yet", cpl != null ? clicks30.toLocaleString("en-US") + " clicks on your ads" : perf ? "Shows after your first " + noun : "Needs your ad account connected")
    + "</div>";
  // Weekly bars with the answer written above them (KB `portal-chart`): how it is going, at a glance.
  const chart = weeklyChartHTML({ dated, nowMs, noun, nouns, Nouns, esc });
  const recent = dated.slice().sort((x, y) => new Date(y.receivedAt) - new Date(x.receivedAt)).slice(0, 3);
  const recentCard = `<div class="card"><div class="lbl">Newest ${nouns}</div>`
    + (recent.length
      ? recent.map((l) => `<div class="mini"><div class="mini-n">${esc(l.name || (l.source === "call_tracking" ? "Phone call" : "Enquiry"))}</div><div class="mini-s"><time data-ts="${esc(l.receivedAt)}">${esc(leadDate(l.receivedAt))}</time>${l.qualified ? ' <span class="q">Qualified</span>' : ""}</div></div>`).join("")
        + `<button class="btn ghost" onclick="goTab('leads')">See all ${nouns}</button>`
      : `<div class="muted">${esc(blurb)}</div>`)
    + "</div>";
  const rep = history[0] || null;
  const repFirst = rep ? String(rep.text).split("\n").map((x) => x.trim()).find((x) => x && !/^\*\*.+\*\*:?$/.test(x) && !/^[-*]\s/.test(x)) || "" : "";
  const reportTeaser = `<div class="card"><div class="lbl">Your latest report</div>`
    + (rep
      ? `<div class="rep-when">${rep.period === "monthly" ? "Monthly" : "Weekly"} report, sent ${esc(new Date(rep.sentAt).toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "America/Phoenix" }))}</div><div class="rep-txt">${esc(repFirst.replace(/\*\*/g, "").slice(0, 260))}${repFirst.length > 260 ? "..." : ""}</div><button class="btn ghost" onclick="goTab('reports')">Read the full report</button>`
      : '<div class="muted">Your first written report will appear here, and in your inbox, once it is sent.</div>')
    + "</div>";
  const resultsHTML = showResults
    ? kpis + chart + `<div class="grid2">${recentCard}${reportTeaser}</div>`
    : "";

  // 🔴 A WEBSITE-ONLY CLIENT'S ACCOUNT TAB SPEAKS ABOUT THEIR WEBSITE (Bryson, 2026-10-09). It used to show the ads
  // package ("Your Package: —"), an ad budget and the ADS agreement marked "Expired", none of which they ever had.
  const wMoney = (n) => `$${Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
  // An ads client with a website agreement out or signed gets the same website card inside Your Package (below).
  const hasWebDeal = webOnly || agreementLive(cl) || isSigned(cl);
  const wT = hasWebDeal ? termsOf(cl) : null;
  const websitePlanCard = hasWebDeal ? (() => {
    const inc = tierIncludes(wT), pages = inc.basePages + wT.extraPages;
    const own = wT.mgmt === "own";
    // Bought outright (WA-8, KB demo-sites): theirs to host, so the list says so instead of promising upkeep.
    const items = own ? [`${pages} pages, written for you`, `${inc.rounds} rounds of changes before it's handed over`, "The complete website files, yours to keep and host anywhere", "No monthly fee", "Any later change from us is quoted first"]
      : [`${pages} pages, written for you`, `${inc.rounds} rounds of changes before it goes live`, "Hosting, security and keeping it online",
      wT.mgmt === "hosting" ? "Changes after launch are quoted first (hosting only)" : `Up to ${inc.careEdits} small changes a month once it's live`, "Your own web address connected, and kept working",
      wT.blog ? `A blog with about ${wT.blogPosts} new articles a month` : "", wT.emailSetup ? "Business email set up on your own address" : "",
      wT.tier === "signature" ? "Designed around your own brand: your colours, fonts and layout" : ""].filter(Boolean);
    return '<div class="card">'
      + `<div class="lbl">${wT.tier === "signature" ? "Signature website" : "Website"}</div>`
      + `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px"><div class="stat"><div class="lbl">To build</div><div style="font-size:16px;font-weight:800;color:#F5F3ED">${wMoney(buildTotal(wT))}</div></div><div class="stat"><div class="lbl">Monthly</div><div style="font-size:16px;font-weight:800;color:#F5F3ED">${monthlyTotal(wT) > 0 ? `${wMoney(monthlyTotal(wT))}/mo` : wT.mgmt === "own" ? "None, it's yours" : "Waived"}</div></div></div>`
      + items.map((x) => `<div style="display:flex;gap:9px;padding:6px 0;font-size:13.5px;color:#D1D5DB;line-height:1.5"><span style="color:#10B981;flex-shrink:0">&#10003;</span><span>${x}</span></div>`).join("")
      + '<div style="font-size:12px;color:#8A90A2;margin-top:10px;line-height:1.6">Payments and anything due are on the Website tab.</div>'
      + "</div>";
  })() : "";
  // 🔴 YOUR PACKAGE LISTS EVERYTHING THEY HAVE (Bryson, 2026-12-01: "for the clients portal make sure under 'your
  // package' it also shows any other things they have like if they also have a website"). Before this an ads client's
  // Package section showed only the ads package, even after they signed for a website or Google profile care. Now it
  // also lists their website (its own plan, or included in Complete) and every add-on in a signed agreement. KB
  // portal-package-all.
  const pkgCard = (label, sub, items, note) => `<div class="card"><div class="lbl">${label}</div>${sub ? `<div style="font-size:12.5px;color:#C8A84B;margin-bottom:10px">${sub}</div>` : ""}`
    + items.map((x) => `<div style="display:flex;gap:9px;padding:6px 0;font-size:13.5px;color:#D1D5DB;line-height:1.5"><span style="color:#10B981;flex-shrink:0">&#10003;</span><span>${x}</span></div>`).join("")
    + (note ? `<div style="font-size:12px;color:#8A90A2;margin-top:10px;line-height:1.6">${note}</div>` : "") + "</div>";
  const completeWebCard = !webOnly && completeCovered(cl) && cl.contractSigned
    ? pkgCard("Website", "Included in your Complete plan", ["Built for you, at no extra cost", "Hosting, security and keeping it online", "Looked after as part of your plan"], "Its progress is on the Website tab.") : "";
  const ADDON_WORDS = { gbp_care: { label: "Google Profile Care", items: ["A new post on your Google profile every week", "Your photos added to your profile", "Your hours and details kept up to date"] } };
  const addOnCards = agreedAddOns(cl).map((a) => { const w = ADDON_WORDS[a.id]; return w ? pkgCard(w.label, `${wMoney(a.monthly)}/mo, billed on its own`, w.items, "") : ""; }).join("");
  const extrasHTML = (!webOnly && hasWebDeal ? websitePlanCard : "") + completeWebCard + addOnCards;
  const websitePlanHTML = webOnly ? '<details class="acc"><summary><div><div class="at">Your Website Plan</div><div class="as">What you are on, and what it includes.</div></div><span class="car">&#9654;</span></summary><div class="abody"><div>'
    + websitePlanCard + extrasHTML + "</div></div></details>" : "";
  // 🔴 EVERY AGREEMENT IN ITS OWN CATEGORY (Bryson, 2026-11-30: "make sure any agreement that is signed website ads etc
  // is put into its own respective category under the clients agreements page"). Before this the portal showed the
  // website agreement ONLY to website-only clients, so an ads client who then signed a website agreement could not see
  // it anywhere. Now each kind gets its own section: the ads (or Complete) agreement, the website agreement, and any
  // earlier agreements a new one replaced, each with its own signed copy. KB agreements-by-kind.
  const webAgreementShown = webOnly || agreementLive(cl) || isSigned(cl);
  const earlier = (Array.isArray(cl.contractHistory) ? cl.contractHistory : []).filter((h) => h && h.envelopeId && h.signedAt);
  const manyAgreements = !webOnly && (webAgreementShown || earlier.length > 0);
  const adsAgreementTitle = !manyAgreements ? "Your Agreement" : planOf(cl) === "complete" ? "Your Complete Plan Agreement" : "Your Ads Agreement";
  const longDate = (iso) => { const d = new Date(iso); return isNaN(d) ? "" : d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "America/Phoenix" }); };
  const websiteAgreementSection = webAgreementShown ? (() => {
    const a = dealOf(cl).agreement;
    const signed = isSigned(cl), out = agreementLive(cl);
    const status = signed ? { t: "Signed", c: "#10B981", s: a && a.signedAt ? `Signed ${new Date(a.signedAt).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "America/Phoenix" })}.` : "" }
      : out ? { t: "Waiting for your signature", c: "#F59E0B", s: "Check your email for the agreement from DocuSign. Signing takes a minute." }
      : { t: "On its way", c: "#9CA3AF", s: "Your website agreement will arrive by email to sign." };
    return `<details class="acc" id="${webOnly ? "acc-agreement" : "acc-web-agreement"}"><summary><div><div class="at">${webOnly ? "Your Agreement" : "Your Website Agreement"}` + (out && !signed ? '<span class="accdot"></span>' : "") + '</div><div class="as">Your website agreement, readable and downloadable.</div></div><span class="car">&#9654;</span></summary><div class="abody"><div><div class="cwide">'
      + `<div class="card"><div class="lbl">Agreement status</div><div style="font-size:14.5px;font-weight:700;color:${status.c};margin-bottom:4px">${status.t}</div><div style="font-size:12.5px;color:#9CA3AF;line-height:1.6">${status.s}</div></div>`
      + (signed && a && a.envelopeId ? '<a class="btn" style="display:block;text-align:center;text-decoration:none;margin:0 0 10px;box-sizing:border-box" href="/.netlify/functions/contract-pdf?which=website&amp;token=' + encodeURIComponent(cl.portalToken || "") + '">Download the Signed Copy</a><div style="font-size:11.5px;color:#6B7280;margin:-4px 0 12px">The e-signed original, including the signature certificate.</div>' : "")
      + (out ? '<div class="card"><div class="lbl">Your website agreement</div><div style="font-size:12.5px;color:#9CA3AF;margin-bottom:10px;line-height:1.6">The terms you agreed to, set out in full. The copy you signed through DocuSign is the one that counts.</div>'
        + `<button class="btn" style="margin:0 0 10px" onclick="printContract('${webOnly ? "bl-contract-frame" : "bl-web-contract-frame"}')">Save or Print a Copy</button><div style="border-radius:10px;overflow:hidden;border:1px solid rgba(255,255,255,.12)"><iframe id="${webOnly ? "bl-contract-frame" : "bl-web-contract-frame"}" title="Website Agreement" srcdoc="`
        + websiteAgreementHTML(cl, wT).replace(/&/g, "&amp;").replace(/"/g, "&quot;") + '" style="width:100%;height:70vh;min-height:480px;border:none;display:block;background:#fff"></iframe></div></div>' : "")
      + "</div></div></div></details>";
  })() : "";
  const css = '*{box-sizing:border-box;margin:0;padding:0}body{font-family:-apple-system,sans-serif;background:#080A0F;color:#F9FAFB;font-size:15.5px}.hdr{background:#0D0F16;border-bottom:1px solid rgba(255,255,255,.08);padding:12px 16px;display:flex;align-items:center;gap:10px}.logo{width:30px;height:30px;object-fit:contain}.nav{display:flex;overflow-x:auto;background:#0D0F16;border-bottom:1px solid rgba(255,255,255,.07)}.nb{padding:11px 12px;font-size:11.5px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;border:none;background:transparent;color:#6B7280;cursor:pointer;border-bottom:2px solid transparent;white-space:nowrap;font-family:inherit}@media(max-width:460px){.nb{flex:1 1 0;min-width:0;padding:11px 2px;font-size:11px;letter-spacing:.03em}}.nb.on{color:#C8A84B;border-bottom-color:#C8A84B}.main{padding:14px;max-width:600px;margin:0 auto}.card{background:#0D0F16;border:1px solid rgba(255,255,255,.08);border-radius:11px;padding:14px;margin-bottom:10px}.lbl{font-size:10.5px;font-weight:700;text-transform:uppercase;letter-spacing:.07em;color:#4B5563;margin-bottom:8px}.stage-cur{padding:11px;border-radius:9px;background:rgba(200,168,75,.08);border:1px solid rgba(200,168,75,.2);margin-bottom:8px}.stage-cur-top{display:flex;align-items:center;gap:8px;margin-bottom:5px}.stage-cur-name{font-size:14.5px;font-weight:700}.stage-cur-desc{font-size:12.5px;color:#9CA3AF;line-height:1.6}.stage-dot{width:8px;height:8px;border-radius:50%;flex-shrink:0;display:inline-block}.stage-tag{font-size:10.5px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;margin-left:auto}.acc{border:1px solid rgba(255,255,255,.09);border-radius:14px;background:rgba(14,16,24,.5);margin:10px 0;overflow:hidden}.acc>summary{list-style:none;cursor:pointer;padding:15px 16px;display:flex;align-items:center;gap:10px}.acc>summary::-webkit-details-marker{display:none}.acc .at{font-family:Georgia,serif;font-size:17px;font-weight:700;color:#F5F3ED}.acc .as{font-size:12.5px;color:#6B7280;margin-top:2px;line-height:1.5}.acc .car{margin-left:auto;color:#6B7280;font-size:12.5px;transition:transform .2s;flex-shrink:0}.acc[open]>summary .car{transform:rotate(90deg)}.acc .abody{padding:0 12px 12px}.accdot{display:inline-block;width:7px;height:7px;border-radius:50%;background:#F59E0B;margin-left:7px;vertical-align:middle}.stage-list{margin-top:2px}.stage-toggle{padding:9px 4px;font-size:12.5px;font-weight:700;color:#9CA3AF;cursor:pointer;list-style:none;display:flex;align-items:center;justify-content:center;gap:6px;border-top:1px solid rgba(255,255,255,.06);margin-top:4px}.stage-toggle::-webkit-details-marker{display:none}.stage-toggle::after{content:"▾";font-size:10.5px}.stage-list[open]>.stage-toggle::after{content:"▴"}.stage-row{border:1px solid rgba(255,255,255,.06);border-radius:8px;margin-top:6px}.stage-btn{padding:9px 10px;font-size:13.5px;font-weight:600;color:#E5E7EB;cursor:pointer;list-style:none;display:flex;align-items:center;gap:8px}.stage-btn::-webkit-details-marker{display:none}.stage-btn::after{content:"▾";font-size:10.5px;color:#6B7280;margin-left:4px}.stage-row[open]>.stage-btn::after{content:"▴"}.stage-desc{padding:0 10px 10px 26px;font-size:12.5px;color:#9CA3AF;line-height:1.6}.stat{background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.07);border-radius:9px;padding:9px 11px;flex:1}.inp{width:100%;padding:9px 12px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.09);border-radius:8px;color:#F9FAFB;font-size:14.5px;font-family:inherit;margin-bottom:8px}.btn{width:100%;padding:12px;font-size:14.5px;font-weight:700;border-radius:10px;border:1px solid rgba(200,168,75,.35);background:rgba(200,168,75,.1);color:#C8A84B;cursor:pointer;font-family:inherit;margin-top:10px}.uopt{padding:12px;border-radius:10px;border:2px solid rgba(255,255,255,.08);background:rgba(255,255,255,.02);cursor:pointer;margin-bottom:8px}.uopt.sel{border-color:#C8A84B;background:rgba(200,168,75,.07)}.uopt-feats-top{font-size:10.5px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:#4B5563;margin-top:10px;padding-top:9px;border-top:1px solid rgba(255,255,255,.06);margin-bottom:6px}.uopt-feats{display:flex;flex-wrap:wrap;gap:5px}.uopt-feat{font-size:11.5px;color:#9CA3AF;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.07);border-radius:20px;padding:3px 9px;line-height:1.4}.uopt-more{color:#C8A84B;border-color:rgba(200,168,75,.2);background:rgba(200,168,75,.07)}.uopt-locked{cursor:default;opacity:.62;border-style:dashed}.uopt-locked:hover{border-color:rgba(255,255,255,.08)}.uopt-fee{text-align:right;flex-shrink:0;font-size:19px;font-weight:800;color:#C8A84B;line-height:1.15}.uopt-fee-sub{font-size:11.5px;font-weight:600;color:#6B7280;margin-left:2px}.uopt-fee-alt{font-size:11px;font-weight:500;color:#6B7280;line-height:1.5;margin-top:3px;max-width:190px;margin-left:auto}.uopt-qual{margin-bottom:10px;font-size:12px;line-height:1.55;color:#9CA3AF;padding:6px 9px;border-radius:7px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.06)}.uopt-qual strong{color:#F0F2FF}.uopt-qual-yes{color:#7FAE95;background:rgba(127,174,149,.08);border-color:rgba(127,174,149,.22)}.uopt-qual-yes strong{color:#7FAE95}select{background:#0D0F16;color:#F9FAFB}option{background:#0D0F16;color:#F9FAFB}.reco-list{margin:0 0 12px;padding-left:18px;color:#9CA3AF;font-size:12.5px;line-height:1.8}.media-item{display:flex;flex-wrap:wrap;row-gap:6px;gap:8px;align-items:center;padding:6px 0;border-bottom:1px solid rgba(255,255,255,.05);font-size:13.5px;color:#D1D5DB}.media-cat{font-size:10.5px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;color:#C8A84B;background:rgba(200,168,75,.1);border:1px solid rgba(200,168,75,.2);border-radius:6px;padding:2px 6px;flex-shrink:0}.media-card{border:1px solid rgba(200,168,75,.4);background:rgba(200,168,75,.05)}.media-empty{background:rgba(245,158,11,.1);border:1px solid rgba(245,158,11,.3);color:#F59E0B;font-size:12.5px;padding:9px 11px;border-radius:8px;margin-bottom:12px;line-height:1.6}.media-thumb{width:36px;height:36px;border-radius:7px;object-fit:contain;flex-shrink:0;background:rgba(255,255,255,.06)}.media-thumb-vid{display:flex;align-items:center;justify-content:center;font-size:13.5px;color:#C8A84B}.media-use{flex-shrink:1;min-width:0;max-width:100%;font:inherit;font-size:11.5px;font-weight:700;color:#C8A84B;background:rgba(200,168,75,.1);border:1px solid rgba(200,168,75,.3);border-radius:7px;padding:4px 6px;cursor:pointer}.media-use option{color:#111}.media-name{flex:1 1 70px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.media-gbp{flex-shrink:0;margin-left:6px;padding:5px 9px;border-radius:7px;border:1px solid rgba(200,168,75,.45);background:rgba(200,168,75,.1);color:#C8A84B;font-size:11.5px;font-weight:700;cursor:pointer;white-space:nowrap}.media-gbp-on{cursor:default;border-color:rgba(52,211,153,.4);background:rgba(52,211,153,.08);color:#34D399}.media-del{flex-shrink:0;width:24px;height:24px;border-radius:7px;border:1px solid rgba(239,68,68,.3);background:rgba(239,68,68,.08);color:#EF4444;font-size:12.5px;cursor:pointer;font-family:inherit;line-height:1}.hdr,.nav,.main{position:relative;z-index:1}body{position:relative;min-height:100vh;overflow-x:hidden}.ambient{position:fixed;inset:0;z-index:0;pointer-events:none;overflow:hidden}.topglow{position:fixed;top:-220px;left:50%;transform:translateX(-50%);width:760px;height:440px;max-width:150vw;background:radial-gradient(ellipse at center,rgba(200,168,75,.17),transparent 70%);z-index:0;pointer-events:none}.ambient .orb{position:absolute;border-radius:50%;filter:blur(55px);will-change:transform}.ambient .o1{width:440px;height:440px;top:-150px;left:-130px;background:radial-gradient(circle,rgba(200,168,75,.22),transparent 66%);animation:orbDrift 42s ease-in-out infinite alternate}.ambient .o2{width:380px;height:380px;top:36%;right:-150px;background:radial-gradient(circle,rgba(200,168,75,.14),transparent 66%);animation:orbDrift 56s ease-in-out -12s infinite alternate-reverse}.ambient .o3{width:420px;height:420px;bottom:-190px;left:14%;background:radial-gradient(circle,rgba(180,150,90,.17),transparent 64%);animation:orbDrift 68s ease-in-out -28s infinite alternate}@keyframes orbDrift{0%{transform:translate3d(0,0,0) scale(1)}50%{transform:translate3d(50px,-36px,0) scale(1.12)}100%{transform:translate3d(-44px,44px,0) scale(.94)}}.ambient .grain{position:absolute;inset:0;opacity:.04;background-size:170px 170px;background-image:url(\"data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'170\' height=\'170\'%3E%3Cfilter id=\'n\'%3E%3CfeTurbulence type=\'fractalNoise\' baseFrequency=\'0.9\' numOctaves=\'2\' stitchTiles=\'stitch\'/%3E%3CfeColorMatrix type=\'saturate\' values=\'0\'/%3E%3C/filter%3E%3Crect width=\'100%25\' height=\'100%25\' filter=\'url(%23n)\'/%3E%3C/svg%3E\")}.card{position:relative;overflow:hidden;background:rgba(14,16,24,.5);backdrop-filter:blur(14px) saturate(1.25);-webkit-backdrop-filter:blur(14px) saturate(1.25);transition:transform .25s ease,border-color .25s ease,box-shadow .25s ease}.card::before{content:"";position:absolute;top:0;left:0;right:0;height:1px;background:linear-gradient(90deg,transparent,rgba(200,168,75,.4),transparent)}.card:hover{transform:translateY(-2px);border-color:rgba(200,168,75,.28);box-shadow:0 20px 46px -26px rgba(0,0,0,.9)}.hdr{background:rgba(13,15,22,.72);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px)}.nav{background:rgba(13,15,22,.64);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px)}.welcome{margin:6px 2px 16px}.welcome b{display:block;font-size:20px;font-weight:800;color:#F5F3ED;letter-spacing:-.01em}.welcome span{display:block;font-size:13.5px;color:#9CA3AF;margin-top:3px}.prog-hero{display:flex;align-items:center;gap:18px;padding:6px 2px 4px}.ring{position:relative;width:104px;height:104px;border-radius:50%;flex-shrink:0;background:conic-gradient(from -90deg,#C8A84B calc(var(--p,0)*1%),rgba(255,255,255,.06) 0);box-shadow:0 0 30px -8px rgba(200,168,75,.45);animation:ringGlow 3.6s ease-in-out infinite}.ring-in{position:absolute;inset:9px;border-radius:50%;background:#0B0D13;display:flex;flex-direction:column;align-items:center;justify-content:center}.ring-n{font-size:27px;font-weight:800;color:#F5F3ED;line-height:1}.ring-n span{font-size:14.5px;font-weight:600;color:#6B7280}.ring-l{font-size:9.5px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:#9C8A5A;margin-top:3px}@keyframes ringGlow{0%,100%{box-shadow:0 0 24px -8px rgba(200,168,75,.4)}50%{box-shadow:0 0 36px -4px rgba(200,168,75,.72)}}.prog-info{flex:1;min-width:0}.prog-stage{display:flex;align-items:center;gap:8px;font-size:20px;font-weight:800;color:#F5F3ED;margin-bottom:3px;letter-spacing:-.01em}.prog-stage .d{width:9px;height:9px;border-radius:50%;flex-shrink:0}.prog-tag{font-size:10.5px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#C8A84B;margin-bottom:8px}.tracker{position:relative;display:flex;justify-content:space-between;align-items:center;margin:18px 6px 2px;padding:0 4px;height:16px}.tracker::before{content:"";position:absolute;left:8px;right:8px;top:50%;height:2px;background:rgba(255,255,255,.09);transform:translateY(-50%);border-radius:2px}.tracker::after{content:"";position:absolute;left:8px;top:50%;height:2px;width:calc((100% - 16px) * var(--pf,0));background:linear-gradient(90deg,#C8A84B,#E4CE93);transform:translateY(-50%);border-radius:2px;box-shadow:0 0 9px rgba(200,168,75,.55);transition:width 1.2s cubic-bezier(.2,.7,.2,1)}.tk{position:relative;z-index:1}.tk-dot{display:block;width:10px;height:10px;border-radius:50%;background:#2A2E3A;box-shadow:0 0 0 3px #0D0F16}.tk-done .tk-dot{background:#C8A84B}.tk-cur .tk-dot{width:14px;height:14px;background:#E4CE93;animation:tkPulse 2.4s ease-in-out infinite}@keyframes tkPulse{0%,100%{box-shadow:0 0 0 3px #0D0F16,0 0 0 5px rgba(200,168,75,.18),0 0 10px rgba(200,168,75,.5)}50%{box-shadow:0 0 0 3px #0D0F16,0 0 0 8px rgba(200,168,75,.04),0 0 18px rgba(200,168,75,.85)}}@keyframes fadeUp{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}.tab-anim>*{animation:fadeUp .42s ease both}.tab-anim>*:nth-child(2){animation-delay:.06s}.tab-anim>*:nth-child(3){animation-delay:.12s}.tab-anim>*:nth-child(4){animation-delay:.18s}.tab-anim>*:nth-child(5){animation-delay:.24s}@media (prefers-reduced-motion:reduce){.ambient .orb,.ring,.tab-anim>*{animation:none!important}.card{transition:none}}@media(min-width:960px){.cwide{width:min(94vw,980px);margin-left:calc((100% - min(94vw,980px))/2)}#t-account{width:min(94vw,980px);margin-left:calc((100% - min(94vw,980px))/2)}#t-account .cwide{width:auto;margin-left:0}}/* v3 2026-10-07: the website type, results first, full width on a computer */body{font-family:Inter,-apple-system,BlinkMacSystemFont,Segoe UI,Helvetica,Arial,sans-serif;font-size:15px;-webkit-font-smoothing:antialiased;background:#07080C}.hdr{padding:14px max(16px,calc((100% - 1080px)/2))}.nav{padding:0 max(4px,calc((100% - 1080px)/2 - 12px))}.nb{font-size:11.5px;padding:15px 14px 13px;letter-spacing:.09em}@media(max-width:460px){.nb{font-size:10.5px;padding:14px 2px 12px;letter-spacing:.03em}}.main{max-width:1112px;padding:24px 16px 64px}.card{border-radius:16px;padding:18px 20px;margin-bottom:14px}.card:hover{transform:none}.lbl{font-size:11px;letter-spacing:.1em;color:#8A90A2;margin-bottom:10px}.welcome{margin:4px 2px 20px}.welcome b{font-size:clamp(25px,3.2vw,34px);font-weight:750;letter-spacing:-.035em;line-height:1.1}.welcome span{font-size:15px;margin-top:6px}.btn{border-radius:12px;padding:13px;font-size:14px}.btn.ghost{background:transparent;border-color:rgba(255,255,255,.14);color:#E5E7EB;margin-top:14px}.btn.ghost:hover{border-color:rgba(200,168,75,.55);color:#E8C96A}.inp{font-size:15px;padding:12px 14px;border-radius:10px}.cwide,#t-account{width:auto!important;margin-left:0!important}.kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;margin-bottom:14px}.kpi{position:relative;overflow:hidden;padding:18px 20px 20px;border-radius:16px;border:1px solid rgba(255,255,255,.08);background:rgba(14,16,24,.55);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px)}.kpi::before{content:"";position:absolute;top:0;left:0;right:0;height:1px;background:linear-gradient(90deg,transparent,rgba(200,168,75,.45),transparent)}.kpi-l{font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#8A90A2;line-height:1.4}.kpi-v{font-size:clamp(30px,3.4vw,42px);font-weight:750;letter-spacing:-.04em;color:#F5F3ED;margin:12px 0 8px;line-height:1;font-variant-numeric:tabular-nums}.kpi-v.g{color:#E8C96A}.kpi-s{font-size:13px;color:#9CA3AF;line-height:1.45}.ch-head{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:16px}.ch-sub{font-size:13px;color:#8A90A2;margin-top:-4px}.ch-peak{font-size:13px;color:#9CA3AF;white-space:nowrap}.ch-peak b{color:#F5F3ED}.ch{display:flex;align-items:flex-end;gap:2px;height:160px;border-bottom:1px solid rgba(255,255,255,.14);padding-top:34px}.bar{position:relative;flex:1;min-width:0;height:100%;display:flex;align-items:flex-end;outline:none}.bar::before{content:"";display:block;width:100%;height:var(--h);background:linear-gradient(180deg,#E8C96A,#C8A84B);border-radius:4px 4px 0 0;transition:filter .15s}.bar.z::before{height:2px;background:rgba(255,255,255,.12);border-radius:1px}.bar:hover::before,.bar:focus::before{filter:brightness(1.3)}.bar.z:hover::before,.bar.z:focus::before{background:rgba(255,255,255,.35)}.bar::after{content:attr(data-tip);position:absolute;bottom:calc(var(--h) + 8px);left:50%;transform:translateX(-50%);background:#F5F3ED;color:#0B0D13;font-size:12px;font-weight:650;padding:5px 9px;border-radius:7px;white-space:nowrap;opacity:0;pointer-events:none;transition:opacity .12s;z-index:3}.bar:nth-child(-n+5)::after{left:0;transform:none}.bar:nth-last-child(-n+5)::after{left:auto;right:0;transform:none}.bar:hover::after,.bar:focus::after{opacity:1}.ch-axis{display:flex;justify-content:space-between;font-size:12px;color:#8A90A2;margin-top:9px}.grid2{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:14px;align-items:start}.mini{display:flex;justify-content:space-between;align-items:baseline;gap:12px;padding:12px 0;border-top:1px solid rgba(255,255,255,.06)}.lbl+.mini{border-top:0;padding-top:2px}.mini-n{font-size:15px;font-weight:600;color:#F5F3ED;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.mini-s{font-size:12.5px;color:#8A90A2;white-space:nowrap}.q{color:#C8A84B;font-weight:700;margin-left:6px}.muted{font-size:14px;color:#9CA3AF;line-height:1.6}.rep-when{font-size:13px;color:#8A90A2;margin-bottom:8px}.rep-txt{font-size:15px;line-height:1.65;color:#D9DBE1}.rep-card{padding:26px 28px}.rep-h{font-size:13px;color:#8A90A2;margin:-4px 0 20px}.rep-body{max-width:760px}.rep-old{border-top:1px solid rgba(255,255,255,.07)}.rep-old summary{list-style:none;cursor:pointer;display:flex;justify-content:space-between;gap:12px;padding:14px 2px;font-size:14.5px;font-weight:600;color:#E5E7EB}.rep-old summary::-webkit-details-marker{display:none}.rep-d{color:#8A90A2;font-weight:500}.rep-old .rep-body{padding:2px 2px 16px}.prog-small .ring{width:80px;height:80px}.prog-small .ring-in{inset:7px}.prog-small .ring-n{font-size:22px}.prog-small .prog-stage{font-size:17px}@media(max-width:900px){.kpis{grid-template-columns:repeat(2,minmax(0,1fr))}.grid2{grid-template-columns:minmax(0,1fr);gap:0}}@media(max-width:460px){.kpis{gap:10px;margin-bottom:10px}.kpi{padding:14px 14px 16px}.kpi-v{font-size:29px;margin:10px 0 6px}.kpi-s{font-size:12px}.kpi-l{font-size:10.5px;letter-spacing:.06em}.ch{height:130px}.card{padding:16px}.rep-card{padding:20px 18px}.ch-head{flex-direction:column;gap:6px}}.lead{padding:13px 0;border-top:1px solid rgba(255,255,255,.06);min-width:0}@media(min-width:900px){.lead-list{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);column-gap:36px}}.acc{border-radius:16px}.acc .at{font-family:inherit;font-size:17px;letter-spacing:-.02em}.acc>summary{padding:18px 20px}@media (max-width:1024px),(pointer:coarse){input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=submit]):not([type=button]):not([type=hidden]),select,textarea{font-size:16px!important}}.acc-pulse{animation:accPulse 1.6s ease-in-out infinite}@keyframes accPulse{0%,100%{opacity:1}50%{opacity:.3}}@media (prefers-reduced-motion:reduce){.acc-pulse{animation:none}}';

  // ── Approvals ("Needs Your Review") — items the owner pushes for the client to
  //    approve (landing page, or anything). Client Approves / Requests Changes;
  //    decisions POST back and surface to the owner. A red badge shows the count.
  // Retired asks (a look-at-your-ads/page request from before copies replaced approvals) are history, not a to-do.
  const approvals = openAsks(cl);
  const pendingApprovals = approvals.filter((a) => a && a.status === "pending");
  const apCount = pendingApprovals.length;
  const apBadge = apCount ? ` <span style="display:inline-block;min-width:15px;height:15px;line-height:15px;padding:0 4px;border-radius:8px;background:#EF4444;color:#fff;font-size:10.5px;font-weight:800;text-align:center;vertical-align:top">${apCount}</span>` : "";
  // 🔴 AN UNSIGNED AGREEMENT WAS INVISIBLE OUTSIDE THE CONTRACT TAB. "Pending Signature"
  // lived only inside that tab, which on a phone is the last of six and off-screen until
  // you swipe. So a client who had not signed could open the portal, see nothing about it
  // anywhere, and leave. Bryson's first client went four days unsigned; that was email
  // rather than the portal, but the portal offered no nudge either. Now the Status tab
  // says so on arrival and the tab carries a dot, the same way Review does.
  // A website-only client's signature is the website agreement, not the ads contract.
  const needsSignature = webOnly ? (agreementLive(cl) && !isSigned(cl)) : (!cl.contractSigned && cl.contractStatus === "pending");
  const sigBadge = needsSignature ? ` <span style="display:inline-block;width:7px;height:7px;border-radius:50%;background:#F59E0B;vertical-align:middle;margin-bottom:1px"></span>` : "";
  // The same dot on the Agreement section header, so an unsigned contract is visible on the
  // tab AND once you are inside Account, not only on the way in.
  const sigDot = needsSignature ? '<span class="accdot"></span>' : "";
  const sigBanner = needsSignature
    ? '<div class="card" style="border-color:rgba(245,158,11,.32);background:rgba(245,158,11,.07)"><div style="font-size:14.5px;font-weight:700;color:#F59E0B;margin-bottom:5px">Your agreement is waiting for your signature</div><div style="font-size:13px;color:#9CA3AF;line-height:1.65;margin-bottom:10px">We cannot start your campaign until it is signed. You can read the whole thing and sign it here, and a copy was also emailed to you. If you cannot find that email, check your spam or promotions folder.</div><button class="btn" style="margin:0" onclick="goContract()">Read and Sign It</button></div>'
    : "";

  const apPill = (s) => s === "approved"
    ? '<span style="font-size:10.5px;font-weight:800;text-transform:uppercase;letter-spacing:.04em;color:#10B981;background:rgba(16,185,129,.1);border:1px solid rgba(16,185,129,.3);border-radius:6px;padding:2px 7px;flex-shrink:0">✓ Approved</span>'
    : s === "changes"
    ? '<span style="font-size:10.5px;font-weight:800;text-transform:uppercase;letter-spacing:.04em;color:#F59E0B;background:rgba(245,158,11,.1);border:1px solid rgba(245,158,11,.3);border-radius:6px;padding:2px 7px;flex-shrink:0">Changes sent</span>'
    : '<span style="font-size:10.5px;font-weight:800;text-transform:uppercase;letter-spacing:.04em;color:#C8A84B;background:rgba(200,168,75,.1);border:1px solid rgba(200,168,75,.3);border-radius:6px;padding:2px 7px;flex-shrink:0">Needs review</span>';
  const apCardHTML = (a) => {
    const pending = a.status === "pending";
    const preview = a.previewUrl ? `<a href="${esc(a.previewUrl)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;margin:2px 0 12px;font-size:13.5px;font-weight:700;color:#C8A84B;text-decoration:none;border-bottom:1px solid rgba(200,168,75,.4)">${esc(a.kind === "landing_page" ? "Open your landing page" : "Open preview")} &#8599;</a><div style="font-size:11.5px;color:#6B7280;margin:-6px 0 12px">Opens in a new tab.</div>` : "";
    const actions = pending
      ? `<textarea id="apnote-${esc(a.id)}" class="inp" rows="2" placeholder="Optional note. Add this if you're requesting changes…" style="margin-top:4px"></textarea><div style="display:flex;gap:8px"><button class="btn" style="margin-top:0;flex:1;background:transparent;border-color:rgba(255,255,255,.15);color:#9CA3AF" onclick="decideApproval('${esc(a.id)}','changes',this)">Request Changes</button><button class="btn" style="margin-top:0;flex:1" onclick="decideApproval('${esc(a.id)}','approved',this)">✓ Approve</button></div>`
      : (a.note ? `<div style="font-size:12.5px;color:#9CA3AF;margin-top:6px;line-height:1.5">Your note: ${esc(a.note)}</div>` : "");
    return `<div class="card" id="ap-card-${esc(a.id)}"><div style="display:flex;align-items:center;gap:8px;margin-bottom:${a.body || preview ? "8px" : "0"}"><div style="font-size:15.5px;font-weight:700;color:#F5F3ED;flex:1;min-width:0">${esc(a.title || "Approval needed")}</div>${apPill(a.status)}</div>${a.body ? `<div style="font-size:14px;color:#C7CBD9;line-height:1.65;margin-bottom:12px">${esc(a.body).replace(/\n/g, "<br>")}</div>` : ""}${preview}${actions}</div>`;
  };
  const apOrder = { pending: 0, changes: 1, approved: 2 };
  const apPanel = approvals.length
    ? (apCount ? "" : '<div class="card"><div style="font-size:14.5px;color:#9CA3AF;line-height:1.6">You\'re all caught up. Nothing needs your review right now.</div></div>')
      + approvals.slice().sort((x, y) => (apOrder[x.status] ?? 3) - (apOrder[y.status] ?? 3)).map(apCardHTML).join("")
    : '<div class="card"><div style="font-size:14.5px;color:#9CA3AF;line-height:1.6">Nothing needs your review right now. ' + esc(reviewEmpty(cl)) + '</div></div>';

  return "<!DOCTYPE html><html><head><meta charset=\"UTF-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>" + esc(cl.name) + " Portal</title><link rel=\"preconnect\" href=\"https://fonts.googleapis.com\"><link rel=\"preconnect\" href=\"https://fonts.gstatic.com\" crossorigin><link rel=\"stylesheet\" href=\"" + PORTAL_FONTS_HREF + "\"><style>" + css + PORTAL_LOOK_CSS + WEEKLY_CHART_CSS + "</style></head><body>" + '<div class="topglow" aria-hidden="true"></div><div class="ambient" aria-hidden="true"><div class="orb o1"></div><div class="orb o2"></div><div class="orb o3"></div><div class="grain"></div></div>'
    + '<div class="hdr"><img class="logo" src="/logo.png" alt="BoldLine Media"><div><div class="hb-name">BoldLine Media</div><div class="hb-sub">Client Portal</div></div><div class="hb-client">' + esc(cl.name) + "</div></div>"
    // 🔴 FOUR TABS, NOT SIX. Measured 2026-08-31 in this page's own CSS: six tabs is 451px
    // of buttons in a 390px strip, so Contract sat off-screen until you swiped the row, and
    // shortening the labels still overflowed (411px at 390, worse at 360). Four fits at both.
    // Package, Info and Contract became tap-to-open sections inside Account: they are the
    // three a client touches once at setup and then almost never, and they were already the
    // three being pushed off the edge. Stacked flat they measured 5,785px, nearly seven phone
    // screens, which is why they open on tap rather than all at once.
    // 🔴 FIVE TABS AS OF 2026-09-08, AND THE FIFTH ONLY FITS BECAUSE THE CSS CHANGED.
    // Bryson, 2026-09-08: *"i dont want the reports and lead pages combined into a leads tab
    // i want them seperate so a seperate leads and report tab between review and account"*.
    // They had been folded into one tab that morning purely because five buttons measured
    // 384px in a 360px strip and overflowed. Folding them was the wrong answer to that: a
    // client paying per lead reads his leads constantly and his written report once a week,
    // and stacking them made the leads the thing you scroll past. So the overflow got fixed
    // instead — on a phone the buttons share the strip evenly (`flex:1`) rather than sizing
    // to their text, which cannot overflow at any width because it divides what is there.
    // 🔴 A WEBSITE-ONLY CLIENT (KB website-builder) has no campaign, so no Status, Review or Reports:
    // their portal opens on the Website tab. A client with ads AND a website gets a Website tab too.
    + (webOnly
      ? `<div class="nav"><button class="nb on" onclick="show('website',this)">Website</button><button class="nb" onclick="show('leads',this)">Enquiries</button><button class="nb" onclick="show('account',this)">Account${sigBadge}</button></div>`
      : `<div class="nav"><button class="nb on" onclick="show('status',this)">Status</button><button class="nb" onclick="show('approvals',this)">Review${apBadge}</button><button class="nb" onclick="show('leads',this)">${Nouns}</button>${webHTML ? `<button class="nb" onclick="show('website',this)">Website</button>` : ""}<button class="nb" onclick="show('reports',this)">Reports</button><button class="nb" onclick="show('account',this)">Account${sigBadge}</button></div>`)
    + '<div class="main">'
    + noticeHTML + `<div id="t-status"${webOnly ? ' style="display:none"' : ""}>` + sigBanner + accessBanner + `<div class="welcome" data-k="${showResults ? "Live results" : "Campaign status"}"><b>Welcome back${firstName ? ", " + firstName : ""}</b><span>${showResults ? "Here is how your ads are doing." : "Here is where your campaign stands today."}</span></div>${resultsHTML}<div class="card cwide${showResults ? " prog-small" : ""}"><div class="lbl">Campaign Progress</div><div class="prog-hero"><div class="ring" style="--p:${prog}"><div class="ring-in"><div class="ring-n">${si >= 0 ? si + 1 : "—"}<span>/${STAGES.length}</span></div><div class="ring-l">Stage</div></div></div><div class="prog-info"><div class="prog-stage"><span class="d" style="background:${scol}"></span>${SL[si] || "—"}</div><div class="prog-tag">In Progress</div><div class="stage-cur-desc">${SD[si] || "Your campaign status will appear here."}</div></div></div><div class="tracker" style="--pf:${pf}">${trackerHTML}</div><details class="stage-list"><summary class="stage-toggle">View all steps</summary>${stageRows}</details></div>`
    + '<div class="card"><div class="lbl">Your Campaign</div><div style="display:flex;gap:8px;flex-wrap:wrap"><div class="stat"><div class="lbl">Package</div><div style="font-size:14.5px;font-weight:700;color:#E5E7EB">' + ((pkg && pkg.name) || "—") + '</div></div><div class="stat"><div class="lbl">Platform</div><div style="font-size:14.5px;font-weight:700;color:#E5E7EB">' + ((pkg && pkg.platform) || "—") + "</div></div>" + (pl ? '<div class="stat"><div class="lbl">Per ' + Noun + '</div><div style="font-size:14.5px;font-weight:700;color:#C8A84B">$' + pl + "</div></div>" : "") + "</div></div>" + (webHTML ? "" : editCardHTML(cl, editHas(cl))) + "</div>"
    + '<div id="t-approvals" style="display:none"><div class="welcome"><b>Needs Your Review</b><span>' + esc(reviewLine(cl)) + '</span></div>' + apPanel + "</div>"
    + '<div id="t-leads" style="display:none">' + leadsSection + "</div>"
    + (webHTML ? `<div id="t-website"${webOnly ? ' class="tab-anim"' : ' style="display:none"'}>${webHTML}${custPay}</div>` : "")
    + '<div id="t-reports" style="display:none">' + reportSection + "</div>"
    + '<div id="t-account" style="display:none">'
    + (webOnly ? websitePlanHTML : ('<details class="acc"><summary><div><div class="at">Your Package</div><div class="as">What you are on, and what it includes.</div></div><span class="car">&#9654;</span></summary><div class="abody">'
    + '<div><div class="card"><div class="lbl">Your Package: ' + ((pkg && pkg.name) || "—") + '</div><div style="font-size:12.5px;color:#C8A84B;margin-bottom:12px">' + ((pkg && pkg.platform) || "") + (!pkg ? "" : planOf(cl) === "complete" ? (planPrepayOf(cl) && planFeeNowOf(cl) === planFeeOf(cl)
      ? " · Complete plan, first year paid up front ($" + planPrepayOf(cl).total.toLocaleString() + "), plus " + RW.per + " billed monthly ($" + planFeeAfterTermOf(cl).toLocaleString() + "/mo after your first year)"
      : " · Complete plan, $" + planFeeNowOf(cl).toLocaleString() + "/mo plus " + RW.per + (planFeeAfterTermOf(cl) < planFeeNowOf(cl) ? " ($" + planFeeAfterTermOf(cl).toLocaleString() + "/mo after your first year)" : "")) : noMinimumTerms(cl) ? " · No monthly fee, you pay " + RW.per : " · $" + minimumOf(cl, pkg).toLocaleString() + "/mo minimum") + "</div>" + fHTML + (exclFeats.length > 0 ? '<div style="margin-top:12px;padding-top:12px;border-top:1px solid rgba(255,255,255,.06)"><div class="lbl">Unlocks As You Scale</div>' + uHTML + "</div>" : "") + "</div>" + extrasHTML + upgSection + "</div>" + "</div></details>"))
    + '<details class="acc"><summary><div><div class="at">Your Information</div><div class="as">' + (webOnly ? "Everything we build your website from. Change it any time." : "Everything we build your ads from. Your ads only say what's written here, so keep it current.") + '</div></div><span class="car">&#9654;</span></summary><div class="abody">'
    + `<div>`
    + `<div class="card"><div class="lbl">Business Details</div><input class="inp" data-key="contactName" placeholder="Contact Name" value="${esc(cl.contactName || "")}"><input class="inp" data-key="email" placeholder="Email" value="${esc(cl.email || "")}"><input class="inp" data-key="businessPhone" placeholder="Business phone number (for call forwarding)" value="${esc(cl.businessPhone || "")}"><input class="inp" data-key="businessAddress" placeholder="Business Address" value="${esc(cl.businessAddress || "")}"><input class="inp" data-key="campaignSetup.serviceArea" placeholder="Service Area" value="${esc(cs.serviceArea || "")}"></div>`
    // How customers reach them: the same switch Bryson has in the OS, showing what he set (KB landing-contact-ways).
    + (String(cl.storeUrl || "").trim() ? "" : (() => { const w = contactWaysOf(cl); return `<div class="card"><div class="lbl">How Customers Reach You</div><div style="font-size:12.5px;color:#9CA3AF;margin-bottom:10px;line-height:1.6">On your landing page${hasWebsite(cl) ? " and website" : ""}. Phone only means no form, every button calls you. Form only means your number isn't shown.</div><select class="inp" data-key="contactWays">${[["both", "Phone and form"], ["phone", "Phone only"], ["form", "Form only"]].map(([v, l]) => `<option value="${v}"${w.wanted === v ? " selected" : ""}>${l}</option>`).join("")}</select>${w.wanted === "phone" && w.mode !== "phone" ? '<div style="font-size:12px;color:#F59E0B;margin-top:-4px;line-height:1.5">Add your phone number above. Until there is one, your page keeps the form so nobody is stuck.</div>' : ""}</div>`; })())
    + (webOnly ? assistantWidget : connectSection)
    + payCard
    + (webHTML ? "" : custPay)
    + `<style>${BRAND_KIT_CSS}</style>` + brandKitCardHTML(cl)
    + `<div class="card media-card"><div class="lbl" style="color:#C8A84B;font-size:12.5px">Your Photos &amp; Video</div><div style="font-size:12.5px;color:#9CA3AF;margin-bottom:10px;line-height:1.6">This is the media we'll use in your ads and landing page. Add your logo, photos, and a short video so everything looks like you. Pick what each photo shows (your results, your team, your customers, or your building and tools) so it goes in the right place. Files upload as soon as you tap Upload (no need to press Save).</div>${PHOTO_TIPS_HTML}${mediaItems.length ? "" : '<div class="media-empty" id="media-empty">No media from you yet. Add your photos, logo, or a short video below so we can start building your ads.</div>'}<div style="font-size:11.5px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:#4B5563;margin-bottom:6px">Worth adding, if you have them</div><ul class="reco-list">${RECOMMENDED_ASSETS.map((r) => `<li>${esc(r)}</li>`).join("")}</ul><div style="font-size:11.5px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:#4B5563;margin:4px 0 6px">What are you uploading?</div><select class="inp" id="media-cat"><option value="photo:results">Photos of results or your work</option><option value="photo:team">Photos of the owner or team</option><option value="photo:customers">Photos of customers or clients</option><option value="photo:place">Photos of your building, office or tools</option><option value="logo">Logo</option><option value="video">Video</option><option value="review">Review or testimonial</option></select><input class="inp" type="file" id="media-file" accept="image/*,video/*" onchange="autoCat(this)"><button class="btn" id="media-upload-btn" onclick="uploadMedia(this)">Upload File</button><div id="media-status" style="font-size:12.5px;color:#6B7280;margin-top:6px"></div><div id="media-list" style="margin-top:10px">${mediaItems.length ? mediaItems.map((m) => `<div class="media-item" data-path="${esc(m.path)}">${m.category === "video" ? '<span class="media-thumb media-thumb-vid">▶</span>' : `<img class="media-thumb" src="${esc(m.url)}" alt="">`}${useSel(m)}<span class="media-name">${esc(m.label)}</span>${gbpBtn(m)}<button class="media-del" onclick="delMedia(this)" title="Remove">✕</button></div>`).join("") : '<div style="font-size:12.5px;color:#6B7280">No files uploaded yet.</div>'}</div></div>`
    + reviewsCard
    + (webOnly ? "" : `<div class="card"><div class="lbl">Campaign Setup</div><input class="inp" data-key="adBudget" placeholder="Monthly Ad Budget (e.g. $2,500/mo)" value="${esc(cl.adBudget || "")}"><input class="inp" data-key="campaignSetup.mainOffer" placeholder="Main service to advertise" value="${esc(cs.mainOffer || "")}"><input class="inp" data-key="campaignSetup.avgTicket" placeholder="Average job / ticket value" value="${esc(cs.avgTicket || "")}"><input class="inp" data-key="campaignSetup.targetLocations" placeholder="Target locations (cities, zip codes)" value="${esc(cs.targetLocations || "")}"><input class="inp" data-key="campaignSetup.excludedKeywords" placeholder="Anything we should avoid in your ads?" value="${esc(cs.excludedKeywords || "")}"><input class="inp" data-key="campaignSetup.leadDestination" placeholder="Where should leads be sent? (email or phone)" value="${esc(cs.leadDestination || "")}"><input class="inp" data-key="campaignSetup.crmSystem" placeholder="CRM or booking system (if any)" value="${esc(cs.crmSystem || "")}"></div>`)
    // 🔴 THE ONE BOX THAT TURNS A LEAD PAGE INTO A SHOP. Air Suds, 2026-09-16: the customer
    // buys straight from the website, so a page asking them to request a quote is the wrong
    // page entirely. Filling this in switches their landing page over on its own — the buttons
    // go to the shop, the enquiry form comes off, and the wording changes from asking for a
    // job to asking for the sale. Nobody has to tell us, and nobody has to tick anything.
    //
    // It is asked HERE, of the client, because they are the only one who knows which page they
    // want the money spent sending people to. Bryson can still set or change it from the OS.
    + (webOnly ? "" : `<div class="card"><div class="lbl">If People Buy Straight From Your Website</div><div style="font-size:12.5px;color:#9CA3AF;margin-bottom:12px;line-height:1.6">Only fill this in if customers pay you online rather than asking for a quote. Paste the page you want buyers to land on, usually the product page or the collection you are advertising. We will send every click there and add the tracking that ties an order back to the ad that paid for it. Leave it blank if you take enquiries.</div><input class="inp" onblur="blUrl(this)" data-key="storeUrl" placeholder="Where people buy (https://...)" value="${esc(cl.storeUrl || "")}"><div style="font-size:11.5px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:#4B5563;margin:16px 0 6px">Where it is made (optional)</div><div style="font-size:12.5px;color:#6B7280;margin-bottom:9px;line-height:1.55">Only if you want it used. Where a product is made is one of the strongest lines on a page selling it, and shoppers look for it. A country is enough, a state or a town is better. Leave it blank and we simply will not mention it.</div><input class="inp" data-key="brandVoice.madeIn" placeholder="e.g. Made in Colorado, or Made in the USA" value="${esc(bv.madeIn || "")}"></div>`)
    + (webOnly ? "" : `<div class="card"><div class="lbl">Your Website</div><div style="font-size:12.5px;color:#9CA3AF;margin-bottom:12px;line-height:1.6">Two quick things about your own site. We do not need access to it.</div><div style="font-size:11.5px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:#4B5563;margin-bottom:6px">Who looks after it</div><input class="inp" data-key="campaignSetup.webContact" placeholder="Name and email of whoever manages your site" value="${esc(cs.webContact || "")}"><div style="font-size:12.5px;color:#6B7280;margin:-2px 0 14px;line-height:1.55">We sometimes need one small change from them, like pointing a web address at your new landing page. It is usually five minutes of their time.</div><div style="font-size:11.5px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:#4B5563;margin-bottom:6px">If you text your leads</div><div style="font-size:12.5px;color:#6B7280;margin-bottom:9px;line-height:1.55">To send a new lead an instant text, your form has to link these three pages first. That is a phone carrier requirement, not ours. Leave them blank if you do not text your leads. Keep any .html on the end, because the shorter version often will not open.</div><input class="inp" onblur="blUrl(this)" data-key="campaignSetup.privacyUrl" placeholder="Privacy policy page (https://...)" value="${esc(cs.privacyUrl || "")}"><input class="inp" onblur="blUrl(this)" data-key="campaignSetup.termsUrl" placeholder="Terms page (https://...)" value="${esc(cs.termsUrl || "")}"><input class="inp" onblur="blUrl(this)" data-key="campaignSetup.smsOptInUrl" placeholder="Text message consent page (https://...)" value="${esc(cs.smsOptInUrl || "")}"></div>`)
    + `<div class="card"><div class="lbl">Brand Voice</div><select class="inp" data-key="brandVoice.tone">${TONES.map((t) => `<option value="${esc(t)}" ${bv.tone === t ? "selected" : ""}>${t || "How would you describe your brand?"}</option>`).join("")}</select><input class="inp" data-key="brandVoice.competitors" placeholder="Top competitors" value="${esc(bv.competitors || "")}"><input class="inp" data-key="brandVoice.differentiator" placeholder="What makes you different?" value="${esc(bv.differentiator || "")}"></div>`
    + `<button class="btn" id="savebtn" onclick="saveInfo(this)">Save My Information</button>`
    + `</div></div></details>`
    + (webOnly ? websiteAgreementSection : ('<details class="acc" id="acc-agreement"><summary><div><div class="at">' + adsAgreementTitle + sigDot + '</div><div class="as">' + (manyAgreements ? (planOf(cl) === "complete" ? "Your Complete plan: ads, website and care, in one agreement." : "Your ads agreement, readable and downloadable.") : "Your contract with us, readable and downloadable.") + '</div></div><span class="car">&#9654;</span></summary><div class="abody">'
    + '<div><div class="cwide"><div class="card"><div class="lbl">Contract Status</div><div style="font-size:14.5px;font-weight:700;color:' + (cl.contractStatus === "active" ? "#10B981" : cl.contractStatus === "pending" ? "#F59E0B" : "#EF4444") + ';margin-bottom:6px">' + (cl.contractStatus === "active" ? "Signed and Active" : cl.contractStatus === "pending" ? "Pending Signature" : "Expired") + '</div><div style="font-size:12.5px;color:#6B7280;line-height:1.6">Start: ' + (cl.contractStart || "not set") + (rolling ? (cl.contractEnd && daysUntil(cl.contractEnd) > 0 ? " · First term ends " + cl.contractEnd + ", then month to month" : " · Month to month") : " · End: " + (cl.contractEnd || "not set")) + "</div>" + contractAlert + "</div>"
    // Full agreement, always readable + downloadable by the client (same document
    // the OS renders — shared template in netlify/lib/contract-shared.cjs).
    // 🔴 WHICH OF THE TWO DOCUMENTS THE CLIENT IS LOOKING AT, SAID OUT LOUD.
    //
    // Bryson, 2026-09-16: *"make it so it only ever shows the correct version"*. The frame
    // below is BoldLine RE-RENDERING the agreement from the client record, so it moves the
    // moment a date, a fee or a package is edited. The document they actually signed is
    // frozen inside DocuSign. Before this, both were called "Your Agreement" with no
    // distinction, so an edit on our side silently changed what the client was shown as
    // their contract. That is the worst version of this bug, because they cannot check.
    + (cl.contractSigned && cl.docusignEnvelopeId
        ? '<div class="card"><div class="lbl">Your Signed Agreement</div><div style="font-size:12.5px;color:#9CA3AF;margin-bottom:10px;line-height:1.6">This is the document you signed, exactly as you signed it, with the signature certificate. It is the one that counts.</div>'
        : '<div class="card"><div class="lbl">Your Agreement</div><div style="font-size:12.5px;color:#9CA3AF;margin-bottom:10px;line-height:1.6">Your full service agreement, available here anytime. Scroll to read it, or save a copy for your records.</div>')
    // The e-signed original, straight from DocuSign: the signature mark plus the
    // Certificate of Completion. Shown only when there is genuinely one to fetch, because a
    // button that returns an error is worse than no button.
    + (cl.contractSigned && cl.docusignEnvelopeId
        ? '<a class="btn" style="display:block;text-align:center;text-decoration:none;margin:0 0 10px;box-sizing:border-box" href="/.netlify/functions/contract-pdf?token=' + encodeURIComponent(cl.portalToken || "") + '">Download the Signed Copy</a>'
          + '<div style="font-size:11.5px;color:#6B7280;margin:-4px 0 12px">The e-signed original, including the signature certificate.</div>'
        : '')
    + (cl.contractSigned && cl.docusignEnvelopeId
        ? '<div style="font-size:11.5px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:#4B5563;margin:16px 0 6px">Your terms, written out</div><div style="font-size:12.5px;color:#6B7280;margin-bottom:10px;line-height:1.55">The same agreement set out in full so it is easy to read on a phone. If anything here ever differs from your signed copy above, the signed copy is the one that applies.</div>'
        : '')
    + '<button class="btn" style="margin:0 0 10px" onclick="printContract()">Save or Print a Copy</button><div style="font-size:11.5px;color:#6B7280;margin:-4px 0 10px">Opens your print window. Choose &ldquo;Save as PDF&rdquo; to keep a copy.</div><div style="border-radius:10px;overflow:hidden;border:1px solid rgba(255,255,255,.12)"><iframe id="bl-contract-frame" title="Service Agreement" srcdoc="' + makeContractHTML(cl, pkg, "/logo.png").replace(/&/g, "&amp;").replace(/"/g, "&quot;") + '" style="width:100%;height:70vh;min-height:520px;border:none;display:block;background:#fff"></iframe></div></div></div></div>'
    + "</div></div></details>"))
    + (webOnly ? "" : websiteAgreementSection)
    + (earlier.length ? '<details class="acc" id="acc-earlier-agreements"><summary><div><div class="at">Earlier Agreements</div><div class="as">Agreements a newer one replaced, kept for your records.</div></div><span class="car">&#9654;</span></summary><div class="abody"><div><div class="cwide"><div class="card">'
      + earlier.map((h, i) => `<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;padding:10px 0;${i ? "border-top:1px solid rgba(255,255,255,.06);" : ""}"><div><div style="font-size:14px;font-weight:700;color:#F5F3ED">Ads agreement${h.signedAt ? `, signed ${longDate(h.signedAt)}` : ""}</div><div style="font-size:12.5px;color:#9CA3AF;line-height:1.5">Replaced by your current agreement. It no longer applies.</div></div><a class="btn" style="margin:0;text-decoration:none;padding:9px 14px;font-size:13px" href="/.netlify/functions/contract-pdf?which=earlier&amp;n=${i}&amp;token=${encodeURIComponent(cl.portalToken || "")}">Download</a></div>`).join("")
      + "</div></div></div></div></details>" : "")
    + "</div>"
    + `<script>var selUpgName=null;var TOKEN=${JSON.stringify(cl.portalToken || "")};var BL_PREVIEW=String(location.href).indexOf('about:')===0;${LOGO_CUTOUT_JS}function blLogoAfter(u){if(!BL_PREVIEW&&u){try{blLogoFix(TOKEN,u,function(){});}catch(e){}}}if(!BL_PREVIEW){try{localStorage.setItem('bl_portal_back',JSON.stringify({u:location.pathname+location.search,t:Date.now()}));}catch(e){}}if(BL_PREVIEW){var _blFetch=window.fetch;window.fetch=function(u,o){var m=((o&&o.method)||'GET').toUpperCase();if(m==='GET'||m==='HEAD')return _blFetch.apply(this,arguments);return Promise.reject(new Error('preview'));};window.alert=function(){};window.confirm=function(){return false;};try{var _blBar=document.createElement('div');_blBar.textContent='Preview only. Buttons here do nothing.';_blBar.style.cssText='position:sticky;top:0;z-index:999;background:#C8A84B;color:#15110A;font-size:12.5px;font-weight:700;text-align:center;padding:5px 8px;letter-spacing:.02em';document.body.insertBefore(_blBar,document.body.firstChild);}catch(e){}}function decideApproval(id,decision,btn){var noteEl=document.getElementById('apnote-'+id);var note=noteEl?noteEl.value:'';var card=document.getElementById('ap-card-'+id);var btns=card?card.querySelectorAll('button'):[];for(var i=0;i<btns.length;i++)btns[i].disabled=true;btn.textContent=decision==='approved'?'Approving…':'Sending…';fetch('/.netlify/functions/portal?token='+encodeURIComponent(TOKEN),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({approval:{id:id,decision:decision,note:note}})}).then(function(r){if(!r.ok)throw 0;return r.json();}).then(function(d){if(!d||!d.ok)throw 0;if(card){card.innerHTML=decision==='approved'?'<div style="text-align:center;padding:16px 8px"><div style="font-size:26px;margin-bottom:6px">✓</div><div style="font-size:15.5px;font-weight:700;color:#10B981">Approved, thank you!</div></div>':'<div style="text-align:center;padding:16px 8px"><div style="font-size:15.5px;font-weight:700;color:#F59E0B">Changes requested</div><div style="font-size:12.5px;color:#9CA3AF;margin-top:4px">We will take another pass and send it back to you.</div></div>';}apDecBadge();}).catch(function(){for(var j=0;j<btns.length;j++)btns[j].disabled=false;btn.textContent=decision==='approved'?'✓ Approve':'Request Changes';alert('Something went wrong. Please try again.');});}function apDecBadge(){var nav=document.querySelector('.nav');if(!nav)return;var btns=nav.querySelectorAll('.nb');for(var i=0;i<btns.length;i++){if(btns[i].textContent.indexOf('Review')===0){var span=btns[i].querySelector('span');if(span){var n=parseInt(span.textContent||'0',10)-1;if(n>0){span.textContent=n;}else{span.parentNode.removeChild(span);}}}}}function blUrl(el){var t=(el.value||'').trim();el.value=t?(/^https?:\\/\\//i.test(t)?t:'https://'+t.replace(/^\\/+/,'')):'';}function saveInfo(btn){var obj={};document.querySelectorAll('[data-key]').forEach(el=>{var path=el.getAttribute('data-key').split('.'),cur=obj;for(var i=0;i<path.length-1;i++){cur[path[i]]=cur[path[i]]||{};cur=cur[path[i]];}cur[path[path.length-1]]=el.value;});var orig=btn.textContent;btn.disabled=true;btn.textContent='Saving…';var errEl=blSaveErr(btn);errEl.textContent='';fetch('/.netlify/functions/portal?token='+encodeURIComponent(TOKEN),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({fields:obj})}).then(function(r){return r.json().catch(function(){return {};}).then(function(d){return {r:r,d:d};});}).then(function(x){var d=x.d||{};if(!x.r.ok||!d.ok){btn.disabled=false;btn.textContent=orig;errEl.textContent=d.error||'Save failed. Try again';return;}btn.textContent='✓ Saved';setTimeout(function(){btn.disabled=false;btn.textContent=orig;},1800);blNote('gads-note',d.googleNote,d.googleLink);blNote('meta-note',d.metaNote,d.metaAccess);}).catch(function(){btn.textContent=BL_PREVIEW?'Preview only, nothing saved':'Save failed. Try again';btn.disabled=false;});}function blSaveErr(btn){var e=btn.parentNode.querySelector('.save-err');if(!e){e=document.createElement('div');e.className='save-err';e.setAttribute('role','alert');e.style.cssText='font-size:12.5px;color:#F59E0B;margin-top:8px;line-height:1.5';btn.parentNode.insertBefore(e,btn.nextSibling);}return e;}function blNote(id,text,state){var n=document.getElementById(id);if(!n||!text)return;var ok=state==='already'||state==='connected';n.style.cssText='display:block;margin-top:12px;padding:12px 14px;border-radius:12px;font-size:13.5px;font-weight:700;line-height:1.55;'+(ok?'border:2px solid rgba(16,185,129,.45);background:rgba(16,185,129,.08);color:#10B981':'border:2px solid #F59E0B;background:rgba(245,158,11,.09);color:#F5D08A');n.textContent=text;try{n.scrollIntoView({block:'center',behavior:'smooth'});}catch(e){}}function goConnect(){var bs=document.querySelectorAll('.nb');for(var i=0;i<bs.length;i++){if(bs[i].textContent.indexOf('Account')===0){show('account',bs[i]);break;}}var c=document.getElementById('conn-card');if(!c)return;var d=c.closest('details');if(d)d.open=true;setTimeout(function(){try{c.scrollIntoView({block:'start',behavior:'smooth'});}catch(e){}},80);}function blScreenshot(w,h){if(!(w>0&&h>0))return false;var r=Math.max(w,h)/Math.min(w,h);return r>1.9;}function blShrink(file,category,cb){if(!file||String(file.type||'').indexOf('image/')!==0){cb(file);return;}var keepPng=category==='logo';var rd=new FileReader();rd.onerror=function(){cb(file);};rd.onload=function(e){var img=new Image();img.onerror=function(){cb(file);};img.onload=function(){try{var _sw=img.width,_sh=img.height;if(blScreenshot(_sw,_sh)){var _st=document.getElementById('media-status');if(_st){_st.style.color='#F59E0B';_st.textContent='That looks like a screenshot of your phone, not a photo. It will show the whole screen. Upload the photo itself if you can.';}}var mx=1600,w=img.width,h=img.height;if(w<=mx&&h<=mx&&file.size<900000){try{file._w=_sw;file._h=_sh;}catch(e){}cb(file);return;}if(w>mx||h>mx){if(w>=h){h=Math.round(h*mx/w);w=mx;}else{w=Math.round(w*mx/h);h=mx;}}var c=document.createElement('canvas');c.width=w;c.height=h;var ctx=c.getContext('2d');if(!keepPng){ctx.fillStyle='#FFFFFF';ctx.fillRect(0,0,w,h);}ctx.drawImage(img,0,0,w,h);c.toBlob(function(b){if(!b||b.size>=file.size){try{file._w=_sw;file._h=_sh;}catch(e){}cb(file);return;}var nm=String(file.name||'photo').replace(/\\.[^.]+$/,'')+(keepPng?'.png':'.jpg');var out;try{out=new File([b],nm,{type:b.type});}catch(err){out=b;out.name=nm;}out._w=_sw;out._h=_sh;cb(out);},keepPng?'image/png':'image/jpeg',0.85);}catch(err){cb(file);}};img.src=e.target.result;};rd.readAsDataURL(file);}function uploadMedia(btn){var fileInput=document.getElementById('media-file'),file=fileInput.files[0],status=document.getElementById('media-status'),pick=document.getElementById('media-cat').value,category=pick.split(':')[0],subject=pick.split(':')[1]||'';if(!file){status.style.color='#F59E0B';status.textContent='Choose a file first.';return;}btn.disabled=true;status.style.color='#6B7280';status.textContent='Getting your photo ready…';blShrink(file,category,function(up){status.textContent='Uploading…';fetch('/.netlify/functions/media?action=sign&token='+encodeURIComponent(TOKEN),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({filename:up.name,category:category})}).then(r=>{if(!r.ok)throw 0;return r.json();}).then(d=>fetch(d.signedUrl,{method:'PUT',headers:{'Content-Type':up.type||'application/octet-stream'},body:up}).then(r2=>{if(!r2.ok)throw 0;return d;})).then(d=>fetch('/.netlify/functions/media?action=confirm&token='+encodeURIComponent(TOKEN),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({path:d.path,category:category,subject:subject,label:up.name,w:up._w||0,h:up._h||0})})).then(r=>{if(!r.ok)throw 0;return r.json();}).then(d2=>{status.style.color='#10B981';status.textContent='✓ Uploaded';var entry=(d2.mediaLibrary&&d2.mediaLibrary[0])||{};if(category==='logo')blLogoAfter(entry.url);var mEmpty=document.getElementById('media-empty');if(mEmpty)mEmpty.style.display='none';var list=document.getElementById('media-list');if(list.textContent.indexOf('No files uploaded yet')>=0)list.innerHTML='';var item=document.createElement('div');item.className='media-item';item.setAttribute('data-path',entry.path||'');var thumb;if(category==='video'){thumb=document.createElement('span');thumb.className='media-thumb media-thumb-vid';thumb.textContent='▶';}else{thumb=document.createElement('img');thumb.className='media-thumb';thumb.src=entry.url||'';}var catSpan;if(category==='photo'||category==='logo'){var cur=category==='photo'?'photo:'+subject:'logo';catSpan=document.createElement('select');catSpan.className='media-use';catSpan.setAttribute('data-was',cur);catSpan.setAttribute('aria-label','What this picture is');catSpan.setAttribute('onchange','mediaUse(this)');[['photo:results','Results'],['photo:team','Owner or team'],['photo:customers','Customers'],['photo:place','Building or tools'],['logo','Logo'],['both','Logo and photo']].forEach(function(o){var op=document.createElement('option');op.value=o[0];op.textContent=o[1];if(o[0]===cur)op.selected=true;catSpan.appendChild(op);});}else{catSpan=document.createElement('span');catSpan.className='media-cat';catSpan.textContent=category;}var nameSpan=document.createElement('span');nameSpan.className='media-name';nameSpan.textContent=up.name;var del=document.createElement('button');del.className='media-del';del.textContent='✕';del.setAttribute('onclick','delMedia(this)');item.appendChild(thumb);item.appendChild(catSpan);item.appendChild(nameSpan);item.appendChild(del);list.insertBefore(item,list.firstChild);fileInput.value='';btn.disabled=false;}).catch(()=>{status.style.color='#EF4444';status.textContent='Upload failed. Try again.';btn.disabled=false;});});}function gbpPhoto(btn){var row=btn.closest('.media-item'),path=row&&row.getAttribute('data-path');if(!path)return;if(!confirm('Add this photo to your Google profile? It shows on Google Maps and Search, usually within a day.'))return;btn.disabled=true;btn.textContent='Sending…';fetch('/.netlify/functions/media?action=google&token='+encodeURIComponent(TOKEN),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({path:path})}).then(function(r){return r.json().catch(function(){return {ok:false};});}).then(function(d){if(d&&d.ok){var s=document.createElement('span');s.className='media-gbp media-gbp-on';s.textContent='✓ On Google';btn.replaceWith(s);}else{btn.disabled=false;btn.textContent='Add to Google';alert((d&&d.error)||(BL_PREVIEW?'Preview only, nothing sent':'That did not go through. Try again.'));}}).catch(function(){btn.disabled=false;btn.textContent='Add to Google';alert(BL_PREVIEW?'Preview only, nothing sent':'That did not go through. Try again.');});}function mediaUse(sel){var row=sel.closest('.media-item'),path=row&&row.getAttribute('data-path'),was=sel.getAttribute('data-was'),st=document.getElementById('media-status');if(!path)return;sel.disabled=true;fetch('/.netlify/functions/media?action=use&token='+encodeURIComponent(TOKEN),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(sel.value.indexOf('photo:')===0?{path:path,use:'photo',subject:sel.value.slice(6)}:{path:path,use:sel.value})}).then(function(r){return r.json().catch(function(){return {ok:false};});}).then(function(d){sel.disabled=false;if(!d||!d.ok)throw 0;sel.setAttribute('data-was',sel.value);if(sel.value==='logo'||sel.value==='both')blLogoAfter(d.brandLogo);if(st){st.style.color='#10B981';st.textContent=sel.value.indexOf('photo:')===0?'Saved. Filed under '+sel.options[sel.selectedIndex].text+'.':sel.value==='logo'?'Saved. That image is now your logo.':'Saved. That image is now your logo and one of your photos.';var blank=sel.querySelector('option[value="photo:"]');if(blank&&sel.value!=='photo:')blank.remove();}var lg=document.getElementById('bk-logo');if(lg){lg.innerHTML='';var el;if(d.brandLogo){el=document.createElement('img');el.src=d.brandLogo;el.alt='';}else{el=document.createElement('span');el.textContent='No logo yet';}lg.appendChild(el);}}).catch(function(){sel.disabled=false;sel.value=was;if(st){st.style.color='#EF4444';st.textContent=BL_PREVIEW?'Preview only, nothing saved':'That did not save. Try again.';}});}function delMedia(btn){var row=btn.closest('.media-item'),path=row&&row.getAttribute('data-path');if(!path)return;if(!confirm('Remove this file? It will no longer be available for your ads or landing page.'))return;btn.disabled=true;btn.textContent='…';fetch('/.netlify/functions/media?action=delete&token='+encodeURIComponent(TOKEN),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({path:path})}).then(r=>{if(!r.ok)throw 0;return r.json();}).then(()=>{var list=row.parentNode;row.remove();if(list&&!list.querySelector('.media-item'))list.innerHTML='<div style="font-size:12.5px;color:#6B7280">No files uploaded yet.</div>';}).catch(()=>{btn.disabled=false;btn.textContent='✕';var status=document.getElementById('media-status');if(status){status.style.color='#EF4444';status.textContent='Could not remove. Try again.';}});}function autoCat(input){var f=input.files[0];if(f&&f.type&&f.type.indexOf('video/')===0){document.getElementById('media-cat').value='video';}}function printContract(id){var f=document.getElementById(id||'bl-contract-frame');if(!f)return;try{f.contentWindow.focus();f.contentWindow.print();}catch(e){alert('Could not open the print dialog — use your browser menu to print instead.');}}function goContract(){var btns=document.querySelectorAll('.nb');for(var i=0;i<btns.length;i++){if(btns[i].textContent.indexOf('Account')===0){show('account',btns[i]);var d=document.getElementById('acc-agreement');if(d){d.open=true;setTimeout(function(){d.scrollIntoView({block:'start'});},60);}return;}}}function blStartCard(btn){var n=document.getElementById('bl-pay-note');if(BL_PREVIEW){if(n)n.textContent='Preview only. Nothing was created and no page opened.';return;}var orig=btn.textContent;btn.disabled=true;btn.textContent='Opening secure page…';if(n)n.textContent='';fetch('/.netlify/functions/portal?token='+encodeURIComponent(TOKEN),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({startCard:true})}).then(function(r){return r.json();}).then(function(d){if(!d||!d.ok||!d.url){btn.disabled=false;btn.textContent=orig;if(n)n.textContent=(d&&d.error)||'We could not open the payment page just now. Please try again in a moment.';return;}if(n)n.textContent='Taking you to Stripe…';window.location.href=d.url;}).catch(function(){btn.disabled=false;btn.textContent=orig;if(n)n.textContent='We could not open the payment page just now. Please check your connection and try again.';});}function show(n,b){document.querySelectorAll('[id^="t-"]').forEach(e=>e.style.display="none");document.querySelectorAll('.nb').forEach(e=>e.classList.remove('on'));var p=document.getElementById('t-'+n);p.style.display='block';p.classList.remove('tab-anim');void p.offsetWidth;p.classList.add('tab-anim');b.classList.add('on');}function selUpg(el,i){selUpgName=el.getAttribute('data-name');document.querySelectorAll('.uopt').forEach((e,j)=>{e.classList.toggle('sel',i===j)});var b=document.getElementById('upgbtn');if(b){b.disabled=false;b.style.opacity='1';}}function askUpg(){if(!selUpgName)return;var w=document.getElementById('upg-action');if(!w)return;w.innerHTML='<div style="font-size:13.5px;color:#9CA3AF;margin:12px 0 10px;line-height:1.55">Ask about moving up to <b style="color:#F0F2FF">'+selUpgName+'</b>? We will confirm what changes and what it costs. Nothing changes until you say yes.</div><div style="display:flex;gap:8px"><button class="btn" style="margin-top:0;flex:1;background:transparent;border-color:rgba(255,255,255,.15);color:#9CA3AF" onclick="cancelUpg()">Cancel</button><button class="btn" id="upg-confirm" style="margin-top:0;flex:1" onclick="confirmUpg()">Send Request</button></div>';}function cancelUpg(){var w=document.getElementById('upg-action');if(w)w.innerHTML='<button class="btn" id="upgbtn" onclick="askUpg()">Ask About Scaling Up</button>';}function confirmUpg(){if(!selUpgName)return;var b=document.getElementById('upg-confirm');if(b){b.disabled=true;b.textContent='Sending…';}fetch('/.netlify/functions/portal?token='+encodeURIComponent(TOKEN),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({upgrade:selUpgName})}).then(function(r){if(!r.ok)throw 0;document.getElementById('upgrade-section').innerHTML='<div style="text-align:center;padding:24px"><div style="font-size:30px;margin-bottom:10px">✓</div><div style="font-size:16px;font-weight:700;color:#F0F2FF;margin-bottom:8px">Request Sent</div><div style="font-size:13.5px;color:#6B7280">Your account manager will be in touch within 1 business day.</div></div>';}).catch(function(){if(b){b.disabled=false;b.textContent='Send Request';}alert('Something went wrong. Please try again or contact your account manager.');});}function blHelpEsc(s){var d=document.createElement('div');d.textContent=s==null?'':String(s);return d.innerHTML;}function blHelpBubble(role,text){var t=document.getElementById('bl-help-thread');if(!t)return null;var b=document.createElement('div');b.style.cssText='max-width:88%;padding:8px 11px;border-radius:12px;font-size:13.5px;line-height:1.55;'+(role==='user'?'align-self:flex-end;background:rgba(200,168,75,.14);border:1px solid rgba(200,168,75,.28);color:#F5F3ED':'align-self:flex-start;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.09);color:#D1D5DB');b.innerHTML=blHelpEsc(text).replace(/\\n/g,'<br>');t.appendChild(b);t.scrollTop=t.scrollHeight;return b;}var blHelpHistory=[],blHelpImg=null;function blHelpPickImg(input){var f=input.files&&input.files[0];if(!f)return;var rd=new FileReader();rd.onload=function(e){var img=new Image();img.onload=function(){var mx=1200,w=img.width,h=img.height;if(w>mx||h>mx){if(w>=h){h=Math.round(h*mx/w);w=mx;}else{w=Math.round(w*mx/h);h=mx;}}var c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(img,0,0,w,h);blHelpImg=c.toDataURL('image/jpeg',0.85);var ind=document.getElementById('bl-help-img');if(ind){ind.style.display='block';ind.innerHTML='Attach Screenshot attached &nbsp;<a href="#" style="color:#9CA3AF" onclick="blHelpClearImg();return false">remove</a>';}};img.src=e.target.result;};rd.readAsDataURL(f);input.value='';}function blHelpClearImg(){blHelpImg=null;var ind=document.getElementById('bl-help-img');if(ind){ind.style.display='none';ind.innerHTML='';}}function blHelpSend(){var inp=document.getElementById('bl-help-input'),btn=document.getElementById('bl-help-send');if(!inp||!btn)return;var msg=(inp.value||'').trim();if(!msg&&!blHelpImg)return;var shown=msg||'(screenshot)';blHelpBubble('user',shown+(blHelpImg?' (screenshot attached)':''));var sendImg=blHelpImg;inp.value='';blHelpClearImg();btn.disabled=true;btn.textContent='…';var think=blHelpBubble('assistant','…');fetch('/.netlify/functions/portal-assistant',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:TOKEN,message:msg,history:blHelpHistory.slice(-12),image:sendImg||undefined})}).then(function(r){return r.json();}).then(function(d){if(think&&think.parentNode)think.parentNode.removeChild(think);if(!d||!d.ok){blHelpBubble('assistant',(d&&d.error)||'Sorry, something went wrong. Please try again.');}else{blHelpBubble('assistant',d.reply);blHelpHistory.push({role:'user',text:shown});blHelpHistory.push({role:'assistant',text:d.reply});}btn.disabled=false;btn.textContent='Send';}).catch(function(){if(think&&think.parentNode)think.parentNode.removeChild(think);blHelpBubble('assistant','I could not reach the assistant. Please check your connection and try again.');btn.disabled=false;btn.textContent='Send';});}function goTab(n){var bs=document.querySelectorAll('.nb');for(var i=0;i<bs.length;i++){if((bs[i].getAttribute('onclick')||'').indexOf("'"+n+"'")>0){show(n,bs[i]);try{window.scrollTo(0,0);}catch(e){}return;}}}try{var _tt=document.querySelectorAll('time[data-ts]');for(var _i=0;_i<_tt.length;_i++){var _d=new Date(_tt[_i].getAttribute('data-ts'));if(!isNaN(_d))_tt[_i].textContent=_d.toLocaleString([],{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});}}catch(e){}try{var _ts=document.getElementById('t-status');if(_ts)_ts.classList.add('tab-anim');}catch(e){}<\/script>`
    + (webHTML ? `<script>${WEBSITE_PORTAL_JS}<\/script>` : "")
    + `<style>${EDIT_CARD_CSS}</style><script>${EDIT_CARD_JS}<\/script>`
    + `<script>${BRAND_KIT_JS}<\/script>`
    + (custPay ? `<script>${CUSTOMER_PAY_JS}<\/script>` : "")
    + `<script>${PORTAL_LOOK_JS}<\/script>`
    + "</body></html>";
};

const errorPage = (title, message) =>
  `<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><style>body{margin:0;font-family:-apple-system,sans-serif;background:#080A0F;color:#F9FAFB;display:flex;align-items:center;justify-content:center;height:100vh;text-align:center;padding:20px}div{max-width:360px}h1{font-size:18px;margin-bottom:8px}p{font-size:13px;color:#9CA3AF;line-height:1.6}</style></head><body><div><h1>${title}</h1><p>${message}</p></div></body></html>`;

const clip = (s, n = 500) => String(s == null ? "" : s).slice(0, n);

const sanitizeFields = (fields) => {
  const out = {};
  if (!fields || typeof fields !== "object") return out;
  for (const k of ["contactName", "email", "businessAddress", "adBudget", "businessPhone"]) {
    if (Object.prototype.hasOwnProperty.call(fields, k)) out[k] = clip(fields[k], k === "businessAddress" ? 300 : 200);
  }
  // Ad-account IDs the client can self-enter from the Connect Your Ad Accounts section.
  // 🔴 metaPixelId ADDED 2026-09-16, AND IT IS NOT COSMETIC. `createCampaign` reads
  // `goal: client.metaPixelId ? "leads" : "traffic"`, so a client with no dataset id on record
  // gets a campaign that buys CLICKS instead of chasing buyers — the exact failure that looks
  // like the ads working while nothing sells. Until now only Bryson could set it, from the OS
  // edit sheet, which means it was missed whenever he did not think to ask.
  for (const k of ["googleAdsCustomerId", "metaAdAccountId", "metaPageId", "metaPixelId"]) {
    if (Object.prototype.hasOwnProperty.call(fields, k)) out[k] = clip(fields[k], 60);
  }
  // 🔴 storeUrl HAS ITS OWN LINE BECAUSE OF THE 60-CHARACTER CLIP ABOVE. An ID is a short
  // number; a product link with a collection path on it is routinely longer than sixty
  // characters, and clipping one produces a link that looks saved and goes nowhere. Every
  // paid click would land on a broken address.
  if (Object.prototype.hasOwnProperty.call(fields, "storeUrl")) out.storeUrl = clip(fields.storeUrl, 500);
  // Phone only, form only, or both: only the three real choices are ever saved (KB landing-contact-ways).
  if (Object.prototype.hasOwnProperty.call(fields, "contactWays") && CONTACT_WAYS.includes(fields.contactWays)) out.contactWays = fields.contactWays;
  // 🔴 THE WHITELIST IS WHY A NEW BOX IN THE PORTAL IS NEVER JUST A NEW BOX. Anything not
  // named here is dropped on the way in, with no error, so the client presses Save, sees
  // "✓ Saved", and his words are gone. Testimonials are their own entry because they need
  // far more room than the 200-character fields above: six reviews of a sentence each.
  if (Object.prototype.hasOwnProperty.call(fields, "reviews")) out.reviews = clip(fields.reviews, 2000);
  for (const k of ["campaignSetup", "brandVoice"]) {
    if (fields[k] && typeof fields[k] === "object") {
      out[k] = Object.fromEntries(Object.entries(fields[k]).map(([fk, fv]) => [fk, clip(fv, 500)]));
    }
  }
  return out;
};

const mergeFields = (base, patch) => {
  const out = { ...base };
  for (const [k, v] of Object.entries(patch || {})) {
    out[k] = v && typeof v === "object" && base[k] && typeof base[k] === "object" ? { ...base[k], ...v } : v;
  }
  return out;
};

const handler = async (event) => {
  const token = event.queryStringParameters && event.queryStringParameters.token;
  if (!token) {
    if (event.httpMethod === "POST") return { statusCode: 400, body: JSON.stringify({ ok: false, error: "Missing token" }) };
    return { statusCode: 400, headers: { "Content-Type": "text/html" }, body: errorPage("Missing Link", "This portal link is incomplete. Please ask your account manager to resend it.") };
  }

  const supabaseAdmin = createClient(SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

  if (event.httpMethod === "POST") {
    let body;
    try {
      body = JSON.parse(event.body || "{}");
    } catch {
      return { statusCode: 400, body: JSON.stringify({ ok: false, error: "Invalid JSON" }) };
    }
    try {
      const { data, error } = await supabaseAdmin.from("clients").select("id, data").eq("data->>portalToken", token).maybeSingle();
      if (error) {
        console.error("Portal save lookup failed:", error);
        return { statusCode: 500, body: JSON.stringify({ ok: false, error: "lookup failed" }) };
      }
      if (!data) return { statusCode: 404, body: JSON.stringify({ ok: false, error: "Invalid token" }) };

      // The client's blog: read an article, edit it, hold or release it (Website tab, KB website-builder).
      // Only for a client who bought the blog, and only their own articles (the store is keyed by their id).
      if (body.blogGet || body.blogEdit || body.blogHold) {
        const cur = data.data || {};
        if (!termsOf(cur).blog) return { statusCode: 403, body: JSON.stringify({ ok: false, error: "Your plan does not include a blog." }) };
        const store = supabaseStore(supabaseAdmin);
        try {
          if (body.blogGet) {
            const post = await loadPost(store, data.id, String(body.blogGet.slug || ""));
            if (!post) return { statusCode: 404, body: JSON.stringify({ ok: false, error: "That article is not there any more." }) };
            return { statusCode: 200, body: JSON.stringify({ ok: true, post: { slug: post.slug, title: post.title, blocks: post.blocks, publishAt: post.publishAt, held: !!post.held } }) };
          }
          const at = new Date();
          const stamp = at.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/Phoenix" });
          let note;
          if (body.blogEdit) {
            const { post } = await applyEdit(store, data.id, String(body.blogEdit.slug || ""), body.blogEdit, "client");
            note = `Client edited their blog article "${post.title}" in the portal.`;
          } else {
            await setHeld(store, data.id, String(body.blogHold.slug || ""), !!body.blogHold.held);
            note = `Client ${body.blogHold.held ? "held" : "released"} a blog article in the portal.`;
          }
          await supabaseAdmin.from("clients").update({ data: { ...cur, commLog: [{ date: stamp, note, cat: "website", ts: at.getTime() }, ...(cur.commLog || [])] }, updated_at: at.toISOString() }).eq("id", data.id);
          try { await dispatchAlert({ severity: "blue", title: `${cur.name || "A client"} changed their blog`, body: note, smsText: note.slice(0, 140) }); } catch {}
          return { statusCode: 200, body: JSON.stringify({ ok: true }) };
        } catch (e) {
          return { statusCode: 400, body: JSON.stringify({ ok: false, error: String(e.message || e).slice(0, 200) }) };
        }
      }

      // A website change request (Website tab, KB website-builder). Stored on the record, logged, and
      // Bryson is alerted. Capped so a stuck finger cannot pile up hundreds.
      if (body.websiteRequest && typeof body.websiteRequest === "object") {
        // 🔴 REQUEST AN EDIT (KB edit-requests): any client, only the kinds that fit their plan; hours, contact details and
        // photos travel with it so Bryson can apply them in one tap.
        const cur = data.data || {};
        const r = cleanRequest(body.websiteRequest, cur, editHas(cur));
        if (r.error) return { statusCode: 400, body: JSON.stringify({ ok: false, error: r.error }) };
        if ((cur.websiteRequests || []).filter((x) => x && x.status !== "done").length >= 10)
          return { statusCode: 429, body: JSON.stringify({ ok: false, error: "You have 10 requests with us already. We will work through those first." }) };
        const at = new Date(r.item.at);
        const next = { ...cur, websiteRequests: [...(cur.websiteRequests || []), r.item].slice(-50),
          commLog: [{ date: at.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/Phoenix" }), note: `Edit requested in the portal. ${r.summary.slice(0, 200)}`, cat: "website", ts: at.getTime() }, ...(cur.commLog || [])] };
        const { error: ue } = await supabaseAdmin.from("clients").update({ data: next, updated_at: at.toISOString() }).eq("id", data.id);
        if (ue) return { statusCode: 500, body: JSON.stringify({ ok: false, error: "That did not save. Please try again." }) };
        const who = cur.name || "A client";
        try { await dispatchAlert({ severity: "blue", title: `${who} requested an edit: ${r.item.kindLabel}`, body: `${r.summary}${r.item.photos ? "\n\n" + r.item.photos.map((p) => p.url).join("\n") : ""}\n\nOpen them in the OS to apply it.`, smsText: `${who} requested an edit: ${r.item.kindLabel}.` }); } catch {}
        return { statusCode: 200, body: JSON.stringify({ ok: true }) };
      }

      // "What we need from you" answers (Website tab, KB website-needs). Merged over what is there, so saving one
      // box never wipes another; Bryson is told only when something actually changed.
      // Bought outright (KB demo-sites): the client downloads their own site files once it's paid in full. The address
      // is typed twice in the portal; checked again here so a typo can never become their handover.
      if (body.siteFiles && typeof body.siteFiles === "object") {
        const cur = data.data || {};
        const cl = { ...cur, id: data.id };
        if (termsOf(cl).mgmt !== "own") return { statusCode: 403, body: JSON.stringify({ ok: false, error: "Your website is hosted by us, so there are no files to download." }) };
        if (!fullyPaid(cl)) return { statusCode: 409, body: JSON.stringify({ ok: false, error: "Your files are ready the moment your payment is in." }) };
        const a = cleanDomain(body.siteFiles.domain), b = cleanDomain(body.siteFiles.confirm);
        if (!a) return { statusCode: 400, body: JSON.stringify({ ok: false, error: "Type your web address, like yourbusiness.com." }) };
        if (a.replace(/^www\./, "") !== String(b || "").replace(/^www\./, "")) return { statusCode: 400, body: JSON.stringify({ ok: false, error: "The two addresses don't match. Check them and try again." }) };
        // How their customers book and pay (own-site-setup.mjs): chosen on the card, both links opened before use, so
        // nobody downloads a site that cannot take a customer. Saved on the deal (server-owned) so the card remembers it.
        let setup;
        try { setup = cleanSetup(body.siteFiles.setup, cl); await checkLinks(setup); }
        catch (e) { return { statusCode: 400, body: JSON.stringify({ ok: false, error: String(e.message || e) }) }; }
        let out;
        try { out = await exportSiteFiles(cl, { domain: a, email: (cur.website && cur.website.publicEmail) || cur.email, setup, maxImageBytes: 2.4e6 }); }
        catch (e) { return { statusCode: 400, body: JSON.stringify({ ok: false, error: String(e.message || e) }) }; }
        const at = new Date().toISOString();
        const first = !(cur.websiteDeal && cur.websiteDeal.handedOverAt);
        const again = !first && cur.websiteDeal.handedOverTo !== out.host;
        const was = setupOf(cl);
        const switched = !first && was.saved && (was.how !== setup.how || was.link !== setup.link || was.pay !== setup.pay);
        const words = setupWords(setup, cur);
        const day = new Date(at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/Phoenix" });
        const next = { ...cur, websiteDeal: { ...(cur.websiteDeal || {}), handedOverAt: (cur.websiteDeal && cur.websiteDeal.handedOverAt) || at, handedOverTo: out.host, lastDownloadAt: at, siteSetup: { ...setup, savedAt: at } },
          commLog: [{ date: day, note: switched ? `Changed how customers book or pay and downloaded a fresh copy for ${out.host}. ${words}` : `Downloaded their website files for ${out.host} in the portal. ${words}`, cat: "website" }, ...(cur.commLog || [])].slice(0, 200) };
        await supabaseAdmin.from("clients").update({ data: next, updated_at: at }).eq("id", data.id);
        // Bryson hears about the handover itself; switching apps later is theirs to do and needs nothing from him.
        if (first || again) { try { await dispatchAlert({ severity: "green", title: `${cur.name || "A client"} downloaded their website`, body: `${cur.name || "They"} downloaded their website files for ${out.host}. ${words} The handover is done, nothing for you to do. If they want help putting it online, they can ask in their portal.`, smsText: `${cur.name || "A client"} downloaded their website files (${out.host}).` }); } catch (e) { console.error("portal: files alert failed:", e.message); } }
        return { statusCode: 200, body: JSON.stringify({ ok: true, filename: `${out.host}-website.zip`, zip: zipFiles(out.files).toString("base64"), words }) };
      }
      // "Have BoldLine host it": tells Bryson. Moving them to the monthly plan takes a new agreement, so nothing changes here.
      if (body.hostRequest === true) {
        const cur = data.data || {};
        if (termsOf(cur).mgmt !== "own") return { statusCode: 403, body: JSON.stringify({ ok: false, error: "Your website is already hosted by us." }) };
        const at = new Date();
        const next = { ...cur, websiteHostRequestAt: at.toISOString(),
          commLog: [{ date: at.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/Phoenix" }), note: "Asked BoldLine to host their website (switch to the monthly plan).", cat: "website" }, ...(cur.commLog || [])].slice(0, 200) };
        await supabaseAdmin.from("clients").update({ data: next, updated_at: at.toISOString() }).eq("id", data.id);
        try { await dispatchAlert({ severity: "green", title: `${cur.name || "A client"} wants you to host their website`, body: `${cur.name || "They"} bought their website outright and just asked for BoldLine to host it. Call them, then send a new website agreement with the Care Plan from their Website tab.`, smsText: `${cur.name || "A client"} wants you to host their website. Call them.` }); } catch (e) { console.error("portal: host alert failed:", e.message); }
        return { statusCode: 200, body: JSON.stringify({ ok: true }) };
      }

      if (body.websiteIntake && typeof body.websiteIntake === "object") {
        const cur = data.data || {};
        if (!hasWebsite(cur)) return { statusCode: 403, body: JSON.stringify({ ok: false, error: "Your plan does not include a website." }) };
        const at = new Date();
        const { intake, changed } = cleanIntake(body.websiteIntake, cur.websiteIntake, at.toISOString());
        let next = cur;
        if (changed) {
          next = { ...cur, websiteIntake: intake,
            commLog: [{ date: at.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/Phoenix" }), note: "Sent website details in the portal (What we need from you).", cat: "website", ts: at.getTime() }, ...(cur.commLog || [])] };
          const { error: ue } = await supabaseAdmin.from("clients").update({ data: next, updated_at: at.toISOString() }).eq("id", data.id);
          if (ue) return { statusCode: 500, body: JSON.stringify({ ok: false, error: "That did not save. Please try again." }) };
          const ns0 = needsStatus(next);
          try { await dispatchAlert({ severity: "blue", title: `${cur.name || "A client"} sent website details`, body: `${ns0.done} of ${ns0.total} things we need are in. Open their Website tab to see them.`, smsText: `${cur.name || "A client"} sent website details (${ns0.done} of ${ns0.total}).` }); } catch {}
        }
        const ns = needsStatus(next);
        return { statusCode: 200, body: JSON.stringify({ ok: true, done: ns.done, total: ns.total, needs: Object.fromEntries(ns.items.map((i) => [i.id, i.isDone])) }) };
      }

      // ── 🔴 THE CLIENT'S OWN BRAND KIT (Bryson, 2026-11-30: "they need to be able to add their brand colors and see all
      // the options I see"). The same card as the OS Assets tab: colours, fonts, colours read from a file (in the browser,
      // or a PDF/picture read by the AI), the logo and colour pulled from their website, and before and after pairs.
      // Everything is checked here the same way the OS checks it (lib/brand-read.mjs); the AI read and the website look
      // are ten a day each. The portal preview can never reach any of it (its fetch wrapper refuses every POST).
      if (body.brandKit || body.readBrand || body.sniffBrand || body.beforeAfter) {
        const cur = data.data || {};
        const at = new Date();
        const day = at.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/Phoenix" });
        const write = async (next) => { const { error: ue } = await supabaseAdmin.from("clients").update({ data: next, updated_at: at.toISOString() }).eq("id", data.id); return !ue; };
        const out = (code, b) => ({ statusCode: code, body: JSON.stringify(b) });
        if (body.brandKit && typeof body.brandKit === "object") {
          const c = cleanBrandKit(body.brandKit);
          if (c.error) return out(400, { ok: false, error: c.error });
          const next = { ...applyBrandKit(cur, c.kit, at.toISOString()), commLog: [{ date: day, note: "Updated their brand kit in the portal (colours and fonts).", cat: "update", ts: at.getTime() }, ...(cur.commLog || [])].slice(0, 200) };
          if (!(await write(next))) return out(500, { ok: false, error: "That did not save. Please try again." });
          try { await dispatchAlert({ severity: "blue", title: `${cur.name || "A client"} updated their brand kit`, body: `${cur.name || "A client"} saved their brand colours${c.kit.headingFont || c.kit.bodyFont ? " and fonts" : ""} in their portal. Their website, landing page and emails use them now.` }); } catch (e) {}
          return out(200, { ok: true, kit: next.brandKit });
        }
        if (body.readBrand && typeof body.readBrand === "object") {
          const cap = underDailyCap(cur, "brandRead");
          if (!cap.ok) return out(429, { ok: false, error: "That's ten files today. Type the colours in, or try again tomorrow." });
          await write({ ...cur, portalUse: cap.next });
          const r = await readBrandFile(supabaseAdmin, data.id, body.readBrand.path, body.readBrand.type);
          const { status, ...rest } = r;
          return out(status || 200, rest);
        }
        if (body.sniffBrand && typeof body.sniffBrand === "object") {
          const cap = underDailyCap(cur, "brandSniff");
          if (!cap.ok) return out(429, { ok: false, error: "That's ten looks today. Try again tomorrow." });
          const r = await sniffBrand(body.sniffBrand.url);
          const br = cur.brand || {};
          const logo = r.ok && r.brand && r.brand.logoUrl && !(cur.brandLogo || br.logoUrl) ? r.brand.logoUrl : "";
          await write({ ...cur, portalUse: cap.next, ...(r.ok ? { brand: { ...br, website: r.website, ...(logo ? { logoUrl: logo } : {}), fetchedAt: at.toISOString() }, ...(logo ? { brandLogo: logo } : {}) } : {}) });
          return out(200, r.ok ? { ok: true, color: (r.brand && r.brand.color) || "", logo } : { ok: false, error: r.error });
        }
        if (body.beforeAfter && typeof body.beforeAfter === "object") {
          const pairs = cur.beforeAfter || [];
          const lib = new Set((cur.mediaLibrary || []).map((m) => m && m.url));
          if (body.beforeAfter.remove) {
            const next = { ...cur, beforeAfter: pairs.filter((p) => p.id !== String(body.beforeAfter.remove)) };
            if (!(await write(next))) return out(500, { ok: false, error: "That did not save. Please try again." });
            return out(200, { ok: true, beforeAfter: next.beforeAfter });
          }
          const a = body.beforeAfter.add || {};
          if (!lib.has(a.before) || !lib.has(a.after)) return out(400, { ok: false, error: "Upload both photos first." });
          const caption = String(a.caption || "").replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 120);
          const next = { ...cur, beforeAfter: [...pairs, { id: Math.random().toString(36).slice(2, 10), before: a.before, after: a.after, caption, addedAt: at.toISOString() }].slice(-6),
            commLog: [{ date: day, note: "Added a before and after in the portal.", cat: "update", ts: at.getTime() }, ...(cur.commLog || [])].slice(0, 200) };
          if (!(await write(next))) return out(500, { ok: false, error: "That did not save. Please try again." });
          return out(200, { ok: true, beforeAfter: next.beforeAfter });
        }
        return out(400, { ok: false, error: "Nothing to save." });
      }

      // Approval decision from the portal (client Approves / Requests Changes on an
      // item the owner queued). Update that item in data.approvals + log it so the
      // owner sees the decision (getAlerts raises "changes" as a yellow alert).
      if (body.approval && typeof body.approval === "object" && body.approval.id) {
        const list = Array.isArray(data.data.approvals) ? data.data.approvals : [];
        const decision = body.approval.decision === "approved" ? "approved" : "changes";
        const note = clip(body.approval.note || "", 500);
        let title = "an item"; let found = false;
        const next = list.map((a) => {
          if (a && a.id === body.approval.id && a.status === "pending") {
            found = true; title = a.title || title;
            return { ...a, status: decision, note, decidedAt: new Date().toISOString() };
          }
          return a;
        });
        if (!found) return { statusCode: 200, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ok: true }) }; // already decided / gone — idempotent
        const logEntry = { date: new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }), note: `Client ${decision === "approved" ? "APPROVED" : "requested CHANGES on"} "${title}"${note ? `: ${note}` : ""}`, cat: "update", ts: Date.now() };
        let apData = { ...data.data, approvals: next, commLog: [logEntry, ...((data.data.commLog) || [])] };

        // ── 🔴 APPROVING SOMETHING MAKES IT GO LIVE ────────────────────────────
        // Bryson, 2026-09-02: *"Once something is approved by whichever party needs to
        // approve it the thing should instantly go live"*.
        //
        // Before this, a client pressing Approve recorded a decision and emailed Bryson,
        // and then nothing happened until he went and pressed a second button himself.
        // 🔴 THE CAMPAIGN CARD ALREADY PROMISED OTHERWISE IN WRITING: "Approve to launch,
        // or request changes and we'll adjust before anything spends". The client had
        // every reason to believe their ads were running. That is not a missing feature,
        // it is the product telling them something untrue.
        //
        // Failures below are contained on purpose: the DECISION is always recorded, even
        // if going live fails. Losing a client's approval because Google had a bad minute
        // would make them approve twice and trust the portal less.
        const goLive = [];
        if (decision === "approved") {
          const ap = list.find((a) => a && a.id === body.approval.id) || {};
          if (ap.kind === "landing_page") {
            // No API call, no failure mode. It is one flag on the record we are already saving.
            apData = { ...apData, landingPage: { ...(apData.landingPage || {}), published: true } };
            goLive.push("Their landing page is now live.");
          }
          if (ap.kind === "campaign" && ap.campaignId) {
            try {
              // 🔴 The platform comes from the approval when it has one, and falls back to
              // the OWNER's queued action for the same campaign id. Approvals created before
              // this change carry no platform, so the fallback is what keeps them launchable.
              const pa = (Array.isArray(apData.pendingActions) ? apData.pendingActions : [])
                .find((p) => p && p.exec && String(p.exec.campaignId) === String(ap.campaignId));
              const platform = String(ap.platform || (pa && pa.exec && pa.exec.platform) || "").toLowerCase();
              if (platform === "meta") {
                const { activateCampaign } = await import("./meta-ads.mjs");
                await activateCampaign(ap.campaignId);
              } else if (platform === "google") {
                const { getAccessToken, activateCampaign } = await import("./google-ads.mjs");
                const cid = String(apData.googleAdsCustomerId || "").replace(/[^0-9]/g, "");
                if (!cid) throw new Error("no Google Ads customer id on this client");
                const tok = await getAccessToken();
                await activateCampaign(tok, cid, `customers/${cid}/campaigns/${String(ap.campaignId).replace(/[^0-9]/g, "")}`, ap.campaignId);
              } else {
                throw new Error("could not tell which platform this campaign is on");
              }
              // 🔴 Clear the owner's copy. Bryson, 2026-08-20, about a different leftover:
              // *"if a campaign needs approve itll give me the notification but then if i
              // delete the campaign the notification is still there."* Same shape here: a
              // queue item that still says "Launch this" for something already launched.
              apData = { ...apData, pendingActions: (apData.pendingActions || []).filter((p) => !(p && p.exec && String(p.exec.campaignId) === String(ap.campaignId))) };
              goLive.push("Their campaign is now live and spending.");
            } catch (e) {
              const why = String((e && e.message) || e);
              console.error("portal approval go-live failed:", why);
              goLive.push(`🔴 COULD NOT START THE CAMPAIGN: ${why}. Start it by hand from Your Live Campaigns.`);
            }
          }
        }
        const { error: apErr } = await supabaseAdmin.from("clients").update({ data: apData, updated_at: new Date().toISOString() }).eq("id", data.id);
        if (apErr) { console.error("Portal approval save failed:", apErr); return { statusCode: 500, body: JSON.stringify({ ok: false, error: "save failed" }) }; }
        // Notify the owner IMMEDIATELY so they can follow up (email + SMS-if-enabled). Best-effort.
        try {
          const { dispatchAlert } = await import("../lib/alerts-shared.mjs");
          const who = data.data.name || "A client";
          // 🔴 The alert says what ACTUALLY HAPPENED, not what was approved. Now that
          // approving makes things go live, "approved" and "live" are two different facts,
          // and a failed activation has to look different from a successful one or Bryson
          // reads a green tick and leaves a dead campaign sitting there. A go-live that
          // failed is RED, because it is a job he now has to do by hand.
          const broke = goLive.some((g) => g.startsWith("🔴"));
          await dispatchAlert({
            title: decision !== "approved" ? `📝 ${who} requested changes: ${title}`
              : broke ? `🔴 ${who} approved "${title}" but it did NOT go live`
              : `✅ ${who} approved: ${title}`,
            body: decision === "approved"
              ? `${who} just approved "${title}" in their portal.${goLive.length ? ` ${goLive.join(" ")}` : " Nothing needed switching on."}`
              : `${who} requested changes on "${title}" in their portal.${note ? ` Their note: "${note}"` : ""} Follow up with them.`,
            severity: broke ? "red" : "yellow",
          });
        } catch (e) { console.warn("approval owner-alert failed:", e && e.message); }
        return { statusCode: 200, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ok: true }) };
      }

      // ── THE CLIENT PUTS HIS OWN CARD ON, WITHOUT WAITING FOR US ───────────────
      //
      // Bryson, 2026-09-08: *"i dont want to have to send them a link I want them to be
      // able to connect it through the client portal"*. Until this, the portal could only
      // SHOW a Stripe link that Bryson had created in the OS and pasted in, so a client
      // ready to pay at 9pm on a Sunday read "your account manager will send you a secure
      // link" and did nothing. On a results-only deal that is the difference between
      // invoicing a delivered lead and not being able to.
      //
      // 🔴 THE ONLY THING IT CAN CREATE IS A SETUP SESSION, WHICH CHARGES NOTHING. It
      // cannot take a payment, cannot start a subscription, cannot set or change a rate.
      // The most an attacker holding a portal token could do is cause a card-entry page to
      // exist for the client whose token they already hold.
      //
      // 🔴 It mints a FRESH session every press rather than reusing the stored one. A
      // Stripe checkout link expires, and a client sent to a dead page assumes we are
      // broken. Cheap to create, so always give him one that works.
      if (body.startCard === true) {
        const cl = data.data || {};
        if (cl.billingStatus === "active" || cl.billingStatus === "card_on_file" || cl.stripeSubscriptionId) {
          return { statusCode: 200, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ok: false, error: "A card is already saved on your account." }) };
        }
        if (!String(cl.email || "").trim()) {
          return { statusCode: 200, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ok: false, error: "Add your email above and press Save first, so the receipt has somewhere to go." }) };
        }
        try {
          const origin = new URL(event.rawUrl).origin;
          const returnUrl = `${origin}/portal?token=${encodeURIComponent(token)}`;
          const customerId = await ensureCustomer(cl.stripeCustomerId, {
            email: cl.email, name: cl.name, clientId: data.id,
          });
          const session = await stripe("checkout/sessions", {
            body: {
              mode: "setup",
              customer: customerId,
              payment_method_types: ["card", "us_bank_account"],
              setup_intent_data: { metadata: { clientId: data.id } },
              metadata: { clientId: data.id, saveCard: "1", source: "portal" },
              client_reference_id: data.id,
              success_url: `${returnUrl}&billing=card`,
              cancel_url: `${returnUrl}&billing=cancel`,
            },
          });
          const cardData = { ...cl, stripeCustomerId: customerId, billingCheckoutUrl: session.url,
            billingStatus: cl.billingStatus && cl.billingStatus !== "none" ? cl.billingStatus : "awaiting_card" };
          const { error: cardErr } = await supabaseAdmin.from("clients").update({ data: cardData, updated_at: new Date().toISOString() }).eq("id", data.id);
          if (cardErr) console.error("Portal card-session save failed:", cardErr); // the link still works; the record catches up on the webhook
          return { statusCode: 200, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ok: true, url: session.url }) };
        } catch (e) {
          console.error("Portal card session error:", e && e.message);
          return { statusCode: 200, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ok: false, error: "We could not open the payment page just now. Please try again in a moment." }) };
        }
      }

      // Upgrade request from the portal — record it WITHOUT touching intake, so the
      // owner gets a live alert (data.upgradeRequest drives getAlerts / notifCount).
      if (typeof body.upgrade === "string" && body.upgrade.trim()) {
        const upgData = { ...data.data, upgradeRequest: clip(body.upgrade, 120) };
        const { error: upgErr } = await supabaseAdmin.from("clients").update({ data: upgData, updated_at: new Date().toISOString() }).eq("id", data.id);
        if (upgErr) { console.error("Portal upgrade save failed:", upgErr); return { statusCode: 500, body: JSON.stringify({ ok: false, error: "save failed" }) }; }
        return { statusCode: 200, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ok: true }) };
      }

      // 🔴 NEW TESTIMONIALS ARE NEWS, and nothing else on this save is. A client typing out
      // three reviews has just handed over the single highest-converting thing on a landing
      // page, and if it lands silently in a database nobody rebuilds the page and it is
      // never used. Logged only when the text actually CHANGED, so re-saving the tab does
      // not fill the log with noise.
      const cleanFields = sanitizeFields(body.fields);
      // A new Google Ads Customer ID must be typed twice (the request goes to whoever owns the number), KB ad-account-link.
      const gPlan = planGoogleLink(data.data.googleAdsCustomerId, body.fields && body.fields.googleAdsCustomerId, body.fields && body.fields.googleAdsCustomerIdConfirm, data.data.googleLinkRequest);
      if (gPlan.error) return { statusCode: 400, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ok: false, error: gPlan.error, field: "googleAdsCustomerId" }) };
      const metaNew = metaChanged(data.data, cleanFields);
      const reviewsChanged = Object.prototype.hasOwnProperty.call(cleanFields, "reviews")
        && String(cleanFields.reviews || "").trim() !== String(data.data.reviews || "").trim()
        && String(cleanFields.reviews || "").trim() !== "";
      const nextData = { ...mergeFields(data.data, cleanFields), intakeComplete: true };
      if (reviewsChanged) {
        const n = String(cleanFields.reviews).split("\n").map((l) => l.trim()).filter(Boolean).length;
        nextData.commLog = [{
          date: new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
          note: `Client added ${n} testimonial${n === 1 ? "" : "s"} in their portal. Worth rebuilding their landing page to show them.`,
          cat: "update", ts: Date.now(),
        }, ...((data.data.commLog) || [])];
      }
      // A client switching phone/form shows up in the OS log, so Bryson isn't surprised by a page with no form (KB landing-contact-ways).
      if (cleanFields.contactWays && cleanFields.contactWays !== (data.data.contactWays || "both")) {
        const said = { both: "phone and form", phone: "phone only", form: "form only" }[cleanFields.contactWays];
        nextData.commLog = [{ date: new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/Phoenix" }),
          note: `Client changed how customers reach them to ${said} in their portal.`, cat: "update", ts: Date.now() }, ...(nextData.commLog || data.data.commLog || [])];
      }
      const { error: updateError } = await supabaseAdmin.from("clients").update({ data: nextData, updated_at: new Date().toISOString() }).eq("id", data.id);
      if (updateError) {
        console.error("Portal save failed:", updateError);
        return { statusCode: 500, body: JSON.stringify({ ok: false, error: "save failed" }) };
      }
      // Saved. Now the part the portal promises: send Google's manager request ourselves, and look whether Meta has
      // shared the ad account with us yet. Either way Bryson hears about it, and the client is told the one thing
      // left for them to do (accept the request / add us as a partner).
      const reply = { ok: true };
      if (gPlan.send || metaNew) {
        const after = { ...nextData }; const at = new Date().toISOString(); const notes = [];
        if (gPlan.send) {
          let status = "failed", why = "";
          try {
            const { getAccessToken, linkClientAccount, getClientLinkStatus } = await import("./google-ads.mjs");
            const tok = await getAccessToken();
            const st = await getClientLinkStatus(tok, gPlan.id).catch(() => ({ status: "NONE" }));
            if (st.status === "ACTIVE") status = "already";
            else if (st.status === "PENDING") status = "pending";
            else { await linkClientAccount(tok, gPlan.id); status = "sent"; }
          } catch (e) { why = String((e && e.message) || e).slice(0, 200); console.error("portal: google manager request failed:", why); }
          after.googleLinkRequest = { id: gPlan.id, status: status === "already" ? "active" : status, at, checkedAt: at, ...(status === "already" ? { activeAt: at } : {}), ...(why ? { error: why } : {}) };
          const a = googleAlertText(after.name, gPlan.id, status, why);
          notes.push(a.body);
          try { await dispatchAlert({ ...a, smsText: a.title }); } catch (e) { console.error("portal: google alert failed:", e.message); }
          reply.googleLink = status; reply.googleNote = GOOGLE_NOTE[status];
        }
        if (metaNew && digitsOnly(after.metaAdAccountId)) {
          let access = "waiting";
          try { const { getAccountHealth } = await import("./meta-ads.mjs"); await getAccountHealth(after.metaAdAccountId); access = "connected"; }
          catch (e) { console.error("portal: meta account not readable yet:", String((e && e.message) || e).slice(0, 160)); }
          // Could not tell (outage, timeout)? Still "waiting": they are mid-setup, the partner step is the right next
          // thing to show, and the next visit looks again.
          after.metaAccess = { status: access, at, checkedAt: at, ...(access === "connected" ? { connectedAt: at } : {}), adAccountId: digitsOnly(after.metaAdAccountId) };
          const a = metaAlertText(after.name, access);
          notes.push(a.body);
          try { await dispatchAlert({ ...a, smsText: a.title }); } catch (e) { console.error("portal: meta alert failed:", e.message); }
          reply.metaAccess = access; reply.metaNote = META_NOTE[access];
        }
        after.commLog = [...notes.map((note) => ({ date: new Date(at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/Phoenix" }), note, cat: "update", ts: Date.parse(at) })), ...(after.commLog || [])].slice(0, 200);
        const { error: e2 } = await supabaseAdmin.from("clients").update({ data: after, updated_at: at }).eq("id", data.id);
        if (e2) console.error("portal: saving the access result failed:", e2.message);
      }
      return { statusCode: 200, headers: { "Content-Type": "application/json" }, body: JSON.stringify(reply) };
    } catch (err) {
      console.error("Portal save error:", err);
      return { statusCode: 500, body: JSON.stringify({ ok: false, error: "save failed" }) };
    }
  }

  if (event.httpMethod !== "GET") {
    return { statusCode: 405, body: "Method not allowed" };
  }

  try {
    const { data, error } = await supabaseAdmin
      .from("clients")
      .select("id, data")
      .eq("data->>portalToken", token)
      .maybeSingle();

    if (error) {
      console.error("Supabase error:", error);
      return { statusCode: 500, headers: { "Content-Type": "text/html" }, body: errorPage("Something Went Wrong", "We couldn't load your portal right now. Please try again shortly.") };
    }
    if (!data) {
      return { statusCode: 404, headers: { "Content-Type": "text/html" }, body: errorPage("Portal Not Found", "This link is invalid or has expired. Please contact your account manager for a new one.") };
    }

    let cl = data.data;
    const pkg = findPkg(cl.packageId);
    // Waiting on the client to accept our access? LOOK again on each visit (both platforms side by side, 3.5s cap), so
    // the "one step left" reminder turns into "Connected" the moment they've done it. Look only: nothing is saved and
    // nobody is told from here, because the OS preview loads this page (KB preview-safety). The ad-access-watch job
    // records what changed and tells Bryson.
    try { cl = (await observeAccess(cl, liveAccessApi(), { timeoutMs: 3500 })).cl; } catch (e) { console.error("portal: access look skipped:", e.message); }
    // The Website tab's numbers: visits from site_visits (once the site is live) and published blog articles.
    // Each is best effort: a missing table or a storage hiccup shows "coming soon", never a broken portal.
    let site = null;
    if (hasWebsite(cl)) {
      const host = (event.headers && (event.headers.host || event.headers.Host)) || "boldlinemedia.netlify.app";
      // Their own address once it works, ours until then.
      site = { siteUrl: publicSiteUrl(cl, `https://${host}`), stats: null, posts: [] };
      const clientId = cl.id || (data.id);
      if (cl.website && cl.website.published && clientId) {
        try {
          const { data: rows, error: ve } = await supabaseAdmin.from("site_visits").select("at, path, source, device, visitor")
            .eq("client_id", clientId).gte("at", new Date(Date.now() - 31 * 864e5).toISOString()).limit(20000);
          if (!ve) site.stats = summarize(rows || []);
        } catch (e) { console.error("portal: visits read failed:", e.message); }
      }
      if (termsOf(cl).blog && clientId) {
        // The full list, scheduled and held included: the client sees what is coming and when.
        try { site.posts = await loadIndex(supabaseStore(supabaseAdmin), clientId); } catch { site.posts = []; }
      }
    }
    return { statusCode: 200, headers: { "Content-Type": "text/html" }, body: makePortalHTML(cl, pkg, (event.queryStringParameters || {}).billing || (/^(connected|cancelled|failed)$/.test(String((event.queryStringParameters || {}).pay || "")) ? "pay-" + event.queryStringParameters.pay : undefined), site) };
  } catch (err) {
    console.error("Portal function error:", err);
    return { statusCode: 500, headers: { "Content-Type": "text/html" }, body: errorPage("Something Went Wrong", "We couldn't load your portal right now. Please try again shortly.") };
  }
};

export default withLambda(handler);
export const _internal = { makePortalHTML, findPkg };
