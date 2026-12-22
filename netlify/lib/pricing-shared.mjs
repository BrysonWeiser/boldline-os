// Pricing data for the Deal Prep tool (pre-call research + package recommendation).
//
// Per-lead FEE by niche — what BoldLine charges the client per qualified lead, scaled
// to the value of a customer in that industry. The OS only had 3 niches (Roofing 75,
// Med Spa 35, Auto Detailing 15) for health scoring; this is the broader STARTER table
// the deal tool quotes from. Bryson: review + edit these — they're my estimates, not
// gospel. First keyword match wins, so order specific -> general. Anything unmatched
// falls back to DEFAULT_LEAD_FEE and the AI reasons a number in its briefing.
const LEAD_FEE_TABLE = [
  { fee: 125, kw: ["personal injury", "injury lawyer", "injury attorney", "accident attorney", "car accident", "medical malpractice", "wrongful death", "workers comp"] },
  { fee: 95,  kw: ["attorney", "lawyer", "law firm", "legal", " law", "dui", "criminal defense", "family law", "divorce", "estate planning", "bankruptcy", "immigration law"] },
  { fee: 90,  kw: ["solar", "foundation repair", "custom home", "home builder", "kitchen remodel", "bathroom remodel", "remodel", "general contractor", "pool builder", "pool construction"] },
  { fee: 75,  kw: ["roofing", "roofer", "hvac", "heating", "air conditioning", "dental implant", "cosmetic dentist", "orthodont", "plastic surgery", "cosmetic surgery", "windows", "siding", "concrete", "paving", "epoxy", "garage floor"] },
  { fee: 55,  kw: ["plumb", "electrician", "electrical", "pest control", "garage door", "fencing", "deck", "landscap", "hardscap", "tree service", "pool service", "flooring", "painting", "water damage", "restoration", "mold", "chiropract", "physical therapy", "veterinar", "dentist", "dental"] },
  { fee: 45,  kw: ["real estate", "realtor", "mortgage", "insurance", "financial advisor", "accounting", "cpa", "tax", "senior care", "home care", "assisted living", "locksmith", "moving", "movers", "junk removal", "appliance repair", "roadside", "towing"] },
  { fee: 35,  kw: ["aesthetic", "botox", "med spa", "spa", "salon", "gym", "fitness", "personal train", "cleaning", "maid", "house cleaning", "carpet clean", "pressure wash", "window cleaning", "auto repair", "mechanic", "tire", "dealership", "photograph", "wedding", "event", "catering", "tutoring", "day care", "daycare"] },
  { fee: 15,  kw: ["auto detail", "car wash", "detailing", "mobile detail"] },
];
export const DEFAULT_LEAD_FEE = 45;

// Case-insensitive keyword match against the free-text niche Bryson typed.
export const getNicheLeadFee = (niche) => {
  const n = String(niche || "").toLowerCase().trim();
  if (!n) return DEFAULT_LEAD_FEE;
  for (const row of LEAD_FEE_TABLE) {
    if (row.kw.some((k) => n.includes(k))) return row.fee;
  }
  return DEFAULT_LEAD_FEE;
};

// ─── PRICING MODEL (rewritten 2026-08-18) ────────────────────────────────────
// There is no monthly management fee any more. `price` is the monthly MINIMUM and the
// performance fee counts toward it — the client pays whichever is higher, never both.
// Bryson, 2026-08-18: "we set a monthly bottom so if we would only make $180 off of the
// leads we generated but the bottom is $200 then they pay the $200 but if we make more
// than the bottom then we take whichever is more."
// Backend copy of index.html's PACKAGES_DB. Keep the two in sync (dual-copy, same
// pattern as report-shared's PACKAGES_DB) — tests/verify-packages.mjs compares them.
export const MIN_AD_BUDGET = 500;    // hard floor to be a managed client at all
export const COMBO_MIN_BUDGET = 5000; // below this, one platform only

export const PACKAGES = [
  { id: "g-launch",      name: "Launch System",      platform: "Google Ads",    price: 400,  setup: 750,  leadFee: true,  pricingModel: "per_lead", adSpend: "$500 to $2,500/mo",   minBudget: 500, maxBudget: 2500, tier: "launch"      },
  { id: "g-growth",      name: "Growth System",      platform: "Google Ads",    price: 700,  setup: 1500, leadFee: true,  pricingModel: "per_lead", adSpend: "$2,500 to $10,000/mo", minBudget: 2500, maxBudget: 10000, tier: "growth"     },
  { id: "g-acquisition", name: "Acquisition System", platform: "Google Ads",    price: 1200, setup: 3000, leadFee: true,  pricingModel: "per_lead", adSpend: "$10,000+/mo",      minBudget: 10000, maxBudget: null, tier: "acquisition" },
  { id: "m-launch",      name: "Launch System",      platform: "Meta Ads",      price: 400,  setup: 750,  leadFee: true,  pricingModel: "per_lead", adSpend: "$500 to $2,500/mo",   minBudget: 500, maxBudget: 2500, tier: "launch"      },
  { id: "m-growth",      name: "Growth System",      platform: "Meta Ads",      price: 700,  setup: 1500, leadFee: true,  pricingModel: "per_lead", adSpend: "$2,500 to $10,000/mo", minBudget: 2500, maxBudget: 10000, tier: "growth"     },
  { id: "m-acquisition", name: "Acquisition System", platform: "Meta Ads",      price: 1200, setup: 3000, leadFee: true,  pricingModel: "per_lead", adSpend: "$10,000+/mo",      minBudget: 10000, maxBudget: null, tier: "acquisition" },
  { id: "c-growth",      name: "Full System: Growth", platform: "Google + Meta", price: 900,  setup: 2300, leadFee: true, pricingModel: "per_lead", adSpend: "$5,000 to $10,000/mo", minBudget: 5000, maxBudget: 10000, tier: "growth"     },
  { id: "c-acquisition", name: "Full System: Acquisition", platform: "Google + Meta", price: 1500, setup: 4900, leadFee: true, pricingModel: "per_lead", adSpend: "$10,000+/mo", minBudget: 10000, maxBudget: null, tier: "acquisition" },
  // One-time build, no management. $1,500 sits below managed Launch across its
  // 3-month minimum ($750 + 3 x $400 = $1,950) but above the $750 managed setup,
  // which is deliberately underpriced because it buys a recurring client.
  { id: "h-handoff",     name: "Launch & Hand Off",  platform: "Google Ads",           price: 0,    setup: 1500, leadFee: false, pricingModel: "one_time", adSpend: "Any budget", minBudget: 0, maxBudget: null, tier: "handoff" },
  { id: "e-launch",      name: "Store Launch",       platform: "Meta Ads (ecom)",      price: 400,  setup: 800,  leadFee: false, pricingModel: "ad_spend_pct", adSpendPct: 15, adSpend: "$500 to $2,500/mo",   minBudget: 500, maxBudget: 2500, tier: "launch"      },
  { id: "e-growth",      name: "Store Growth",       platform: "Meta Ads (ecom)",      price: 700,  setup: 1400, leadFee: false, pricingModel: "ad_spend_pct", adSpendPct: 15, adSpend: "$2,500 to $10,000/mo", minBudget: 2500, maxBudget: 10000, tier: "growth"     },
  { id: "e-domination",  name: "Store Domination",   platform: "Meta + Google (ecom)", price: 1200, setup: 2500, leadFee: false, pricingModel: "ad_spend_pct", adSpendPct: 12, adSpend: "$10,000+/mo",      minBudget: 10000, maxBudget: null, tier: "acquisition" },
];

// The one billing calculation — "whichever is more". Mirrors index.html's copy.
// `noMinimum` (default TRUE since 2026-11-07, KB complete-plan): a quote to a prospect today has no floor. Pass
// false only to reproduce a bill under an agreement signed before the new pricing.
export const calcMonthlyBill = (pkg, { qualifiedLeads = 0, perLeadFee = 0, adSpend = 0, noMinimum = true } = {}) => {
  if (!pkg) return { floor: 0, earned: 0, billed: 0, atFloor: false, model: "none" };
  // A one-time build has no monthly side at all.
  if (pkg.pricingModel === "one_time")
    return { floor: 0, earned: 0, billed: 0, atFloor: false, model: "one_time" };
  const floor = noMinimum ? 0 : (Number(pkg.price) || 0);
  const pctModel = pkg.pricingModel === "ad_spend_pct";
  const earned = pctModel
    ? Math.round(((Number(adSpend) || 0) * (Number(pkg.adSpendPct) || 0)) / 100)
    : Math.round((Number(qualifiedLeads) || 0) * (Number(perLeadFee) || 0));
  return { floor, earned, billed: Math.max(floor, earned), atFloor: earned < floor,
           model: pctModel ? "ad_spend_pct" : "per_lead" };
};

// Compact catalog block for the research prompt. The wording matters: a model told
// "$400/mo management + $45/lead" will quote a retainer plus a fee on a live sales
// call, which is exactly the structure a prospect already turned down.
// ─── THE FOUNDING OFFER ───────────────────────────────────────────────────────
// 🔴 WHILE THIS IS TRUE, EVERY QUOTE TO A NEW PROSPECT IS DIFFERENT FROM THE PRICES ABOVE.
//
// Found 2026-09-07. Deal Prep produced a briefing for Scottsdale Roofing that told Bryson to
// quote "$750 one-time setup, then $400/mo minimum or $75 per qualified lead". Both halves
// were wrong for a prospect he would actually sign today: the setup fee is WAIVED for the
// founding clients, and they pay for RESULTS ONLY with no monthly minimum at
// all. He was one call away from reading a materially worse offer than the one he is giving,
// off a screen he built to help him.
//
// 🔴 THE PART THAT COSTS THE DEAL: "you owe $400 whether it works or not" and "you owe
// nothing unless I deliver" are not a small difference in price, they are different products.
// The second one is the entire answer to the objection Deal Prep itself predicts most often,
// which is "I got burned by a marketing company before".
//
// 🔴 NO SWITCH ANY MORE. It started as a hand-flipped constant, which is still a thing to
// forget on the one day it matters: the day the third client signs, the site would go on
// advertising a free build worth $1,500 to $4,900 and Bryson would find out when somebody
// asked for it. `netlify/lib/founding.mjs` counts the signed clients instead, so the offer's
// state IS reality rather than a description of it. Callers pass the answer in.
export { FOUNDING_CLIENT_COUNT } from "./founding.mjs";
// 🔴 AND IMPORTED, NOT JUST RE-EXPORTED, because the prompt below quotes the figure out loud.
// It used to say "first 3 clients" in two hardcoded places, which is the drift this whole file
// exists to prevent: the day the number changes, a model would have gone on telling prospects
// the old one while the code enforced the new one.
import { FOUNDING_CLIENT_COUNT } from "./founding.mjs";

// What a founding prospect is actually offered, written for a model to read and repeat.
// `active` comes from the live client count; falsey means the block disappears entirely.
export const foundingTermsBlock = (active = true) =>
  !active ? "" : `
🔴 FOUNDING CLIENT OFFER — THIS OVERRIDES THE SETUP FEE ABOVE.
BoldLine is signing its first ${FOUNDING_CLIENT_COUNT} clients on founding terms, and this prospect would be one of them. Quote THESE terms, not the standard prices:
- The one-time setup fee is WAIVED entirely. Not reduced, waived. Say the normal figure so they know what it is worth, then say it is free for them.
- A CLOSER BRYSON MAY USE, NOT PART OF THE OFFER: if the prospect hesitates, he can waive their FIRST MONTH OF LEAD FEES (no fee for qualified leads in the first 30 days after the ads go live). It is NOT advertised on the website, so never lead with it and never present it as standard. Suggest it only in the objection handling, as something he can offer if needed. Their ad spend is still theirs, so NEVER call the service itself "free" or "a free month". Never attach a deadline to it.
- Everything else is the standard deal. There is NO monthly minimum: they pay ONLY the per-qualified-lead fee, in arrears, after the leads are delivered. If BoldLine delivers nothing in a month, they owe nothing that month. The client keeps their own ad account in their own name, pays their ad spend directly to Google or Meta, and BoldLine never holds or fronts it.
Lead with the risk reversal, because it is the whole point: they pay only for results, so there is no way for them to lose money on a month that does not work. It is also the honest reason the offer is limited: BoldLine wants the case studies.
DO NOT invent a deadline or a countdown. If asked how many places are left, the honest answer is that the offer covers the first ${FOUNDING_CLIENT_COUNT} clients.
`;

// The website service (KB `website-builder`). One price list for the OS defaults, the website
// agreement, Deal Prep and the marketing site, so a quote can never disagree with the contract.
// Bryson, 2026-10-06: $1,500 build + care plan, sold to anyone, cross-sold both ways with ads.
// 2026-10-07: care $99 -> $100 and blog $149 -> $150 (round numbers, like every other price we quote).
export const WEBSITE_OFFER = { build: 1500, care: 100, pages: 5, carePlanEdits: 2, revisionRounds: 2,
  // Add-ons (Bryson, 2026-10-06: "if a client wants to add extra pages such as a blog page ... charge an
  // extra for blog page creation and then ai blog post creations"). Defaults; each is editable per client.
  extraPage: 200, blogSetup: 300, blogMonthly: 150, blogPostsPerMonth: 4,
  // Business email on their own domain (Bryson, 2026-10-09). Connecting the domain itself is part of every build.
  emailSetup: 99,
  // Hosting only, no management (Bryson, 2026-10-11: "a version for each variation ... regular website with
  // management, website without management, custom"): kept online and secure, every change quoted. Editable per client.
  hosting: 25,
  // Bought outright (Bryson, 2026-10-20: "lets do $2500 but if they want to include the $100/month for us to host it
  // and do everything then itll be $1500 then the monthly"): they get the site files and host and manage it
  // themselves, no monthly. $1,000 more than the build, about ten months of the Care Plan. KB demo-sites.
  buyout: 2500 };
// The premium tier (Bryson, 2026-10-09: "add the new premium package", after "add the option for a fully custom
// build website instead of paying for one of the templates that way it allows for an upsell"). Same engine, shaped
// around their brand: their typefaces and colours, sections and layout made for them with the AI editor, eight
// pages, three rounds of changes, and a bigger care plan. KB `site-editor`.
export const WEBSITE_SIGNATURE = { build: 3500, care: 150, pages: 8, includedExtraPages: 3, carePlanEdits: 4, revisionRounds: 3 };
// Google Business Profile care, an add-on with any ad plan or website (Bryson, 2026-10-27: "lets do $130"). Every new
// review answered and a post every week, drafted by the OS and approved by Bryson (KB google-listing). The client keeps
// owning the profile and adds BoldLine as a manager. Monthly, no setup fee.
export const GOOGLE_PROFILE = { monthly: 130 };

// ─── THE NEW PRICING (decided by Bryson, Sat 2026-11-07, KB `complete-plan`) ─────────────────────────────────
// 1. No monthly minimum for anyone: ads are paid per qualified lead only (stores: a share of ad spend, no minimum).
// 2. The first five clients get their first month of LEAD FEES free (their ad spend is still theirs).
// 3. Every agreement starts with a 3-month term; Complete starts with 12 (it pays back the free website build).
// 4. After the first term it runs month to month, no renewal to sign, and either side ends it with 30 days' notice.
// The marketing site reads these; the agreement, Deal Prep and billing follow in the same build.
export const TERMS = { adsFirstTermMonths: 3, completeFirstTermMonths: 12, noticeDays: 30, afterFirstTerm: "month_to_month" };
// The Complete plan: one monthly price for everything that is always on, plus the ad lead fee per qualified lead.
// $500 with the blog included (without the blog it would cost more than the parts bought separately).
// One ad platform; Google AND Meta together still needs COMBO_MIN_BUDGET of ad budget, the same as Combined.
// The Standard website build is waived on the 12-month first term; leaving early pays the rest of the build,
// pro-rated by the months left (build / 12 a month).
// 🔴 After the 12-month first term it steps down to monthlyAfterTerm (Bryson, 2026-11-10): the $125 a month that paid
// back the free build comes off, so from year two Complete ($375) is never dearer than the same pieces ($380 + $0
// booking/emails). Mirrored in contract-shared (planFeeAfterTermOf), billed by billing-watch at month 13.
export const COMPLETE_PLAN = { id: "complete", name: "Complete", monthly: 500, platforms: 1,
  websiteBuildWaived: WEBSITE_OFFER.build, earlyExitPerMonthLeft: Math.round(WEBSITE_OFFER.build / 12),
  monthlyAfterTerm: 500 - Math.round(WEBSITE_OFFER.build / 12),
  blogPostsPerMonth: WEBSITE_OFFER.blogPostsPerMonth,
  // Pay the first year up front for 10% off the plan fee (Bryson, 2026-11-17). Lead fees still monthly. Mirrored in
  // contract-shared (planPrepayOf); billed as one payment, then $375 a month starts by itself at month 13.
  prepayDiscountPct: 10, prepayYear: Math.round(500 * 12 * 0.9) };
// Complete for ONLINE STORES (Bryson, 2026-11-07): $300 a month plus the store's share of ad spend (15%, 12% at the top
// tier). Ads, shop landing pages, emails that bring past buyers back, Google profile care if they have a location.
// No website (BoldLine doesn't build online stores), so no 12-month lock: 3 months, then month to month.
export const COMPLETE_STORE = { id: "complete-store", name: "Complete for online stores", monthly: 300, termMonths: 3 };
// Ads (and the store Complete) cancellation fee: leaving in the first 3 months pays back the setup fee BoldLine waived,
// less a third for each month they stayed. A client who paid their setup owes nothing extra (Bryson, 2026-11-07).
export const SETUP_PAYBACK = { months: 3 };

export const websitePromptBlock = () => `
BoldLine ALSO BUILDS WEBSITES, sold to anyone, with or without ads:
- A ${WEBSITE_OFFER.pages}-page website (Home, Services, About, Reviews, Contact) with modern motion and design, three designs for them to choose from, a contact form that sends them every enquiry, and ${WEBSITE_OFFER.revisionRounds} rounds of changes before launch.
- $${WEBSITE_OFFER.build.toLocaleString("en-US")} to build. They can pay it all up front, or half now and half before it goes live. Nothing is built until they sign and pay, and it does not go live until it is paid in full.
- Then $${WEBSITE_OFFER.care}/mo care plan from launch: hosting, security, and up to ${WEBSITE_OFFER.carePlanEdits} small edits a month. They own their domain.
- Add-ons: extra pages beyond the five at $${WEBSITE_OFFER.extraPage} each (for example service areas, a gallery, pricing), and a blog: $${WEBSITE_OFFER.blogSetup} to add it, then $${WEBSITE_OFFER.blogMonthly}/mo for about ${WEBSITE_OFFER.blogPostsPerMonth} new articles a month written for them. Mention the blog when they care about showing up on Google over time.
- Business email setup add-on: $${WEBSITE_OFFER.emailSetup} once. BoldLine sets up email on their own domain (like hello@theirbusiness.com) with the provider they choose, paid by them directly to that provider. Connecting their domain to the website is always included in the build, never charged for.
- Premium tier, the Signature website: $${WEBSITE_SIGNATURE.build.toLocaleString("en-US")} to build, designed around their own brand (their logo, colours and typefaces, sections and layout made for them rather than one of the three designs), ${WEBSITE_SIGNATURE.pages} pages, ${WEBSITE_SIGNATURE.revisionRounds} rounds of changes, then $${WEBSITE_SIGNATURE.care}/mo care with up to ${WEBSITE_SIGNATURE.carePlanEdits} small edits a month. Pitch it to a business that cares how it looks next to competitors or has a strong brand already; the standard site is the default.
- Bought on its own it is a separate agreement from the ads. A client who wants ads AND a website is usually better served by the Complete plan below, where the build is free.
WHEN TO PITCH IT. Pitch a website when their current site is missing, broken, slow, outdated, not mobile friendly, or plainly not built to turn a visitor into a call. Say what you actually saw. Pitch it ALONE (no ads) only if they plainly cannot fund $${MIN_AD_BUDGET}/mo of ad spend but their site is the bigger problem. Do NOT pitch it when their site is genuinely good: say so, because recommending something they do not need costs Bryson the trust he needs for the ads.
`;

// The Complete plan, for the sales prompt (KB complete-plan). Every figure from the price list.
export const completePromptBlock = (leadFee) => `
THE COMPLETE PLAN, for a business that wants BoldLine to handle ALL its marketing:
- $${COMPLETE_PLAN.monthly} a month PLUS the same per-qualified-lead fee as the ads (about $${leadFee} for this niche). The lead fee is on top of the $${COMPLETE_PLAN.monthly}, never inside it.
- Includes: their ads on ONE platform (Google or Meta; both platforms still needs $${COMBO_MIN_BUDGET.toLocaleString("en-US")}/mo of ad budget, same as Combined), a ${WEBSITE_OFFER.pages}-page website BUILT FREE (normally $${WEBSITE_OFFER.build.toLocaleString("en-US")}), hosting and care, Google Business Profile care (normally $${GOOGLE_PROFILE.monthly}/mo), a blog with about ${COMPLETE_PLAN.blogPostsPerMonth} articles a month (normally $${WEBSITE_OFFER.blogMonthly}/mo), emails that bring past customers back, and online booking with deposits.
- 12 months to start (that is what pays for the free website), then month to month at a LOWER $${COMPLETE_PLAN.monthlyAfterTerm} a month (the build is paid back), either side can stop with ${TERMS.noticeDays} days' notice. Leaving early: they pay the rest of the build, $${COMPLETE_PLAN.earlyExitPerMonthLeft} for each month left, and keep the website.
- OPTION, pay the first year up front: $${COMPLETE_PLAN.prepayYear.toLocaleString("en-US")} once instead of 12 x $${COMPLETE_PLAN.monthly} (saves $${(COMPLETE_PLAN.monthly * 12 - COMPLETE_PLAN.prepayYear).toLocaleString("en-US")}). Lead fees are still billed monthly. Not refunded if they leave early, and nothing more is owed for the build. Suggest it only to an established business with cash on hand, as a closer; most small owners will pay monthly.
- Never quote a total "value" figure. If asked what it is worth, list the parts and their normal prices.
FOR AN ONLINE STORE there is a store version: $${COMPLETE_STORE.monthly} a month plus their share of ad spend (15%, 12% at $10,000+), with the ads, shop landing pages, emails that bring past buyers back, and Google profile care if they have a location customers visit. No website (BoldLine does not build online stores), so 3 months, then month to month.
SETUP IS FREE on Ads and the store version (Bryson, 2026-12-22): nothing up front. The one catch, said plainly every time you say setup is free: if THEY end the agreement during the first 3 months, the plan's standard setup fee is due in full then. After the first 3 months it is never owed.
WHEN TO RECOMMEND COMPLETE: they need ads AND their website is weak, missing or not built to convert, or they want one team and one bill for everything. Recommend plain ADS when their website is genuinely good and they only need more leads. Recommend WEBSITE alone only when they cannot fund $${MIN_AD_BUDGET}/mo of ad spend but their site is the bigger problem.
`;

export const packagesPromptBlock = (leadFee) =>
  PACKAGES.map((p) =>
    p.pricingModel === "one_time"
      ? `- ${p.id} — "${p.name}" (${p.platform}): $${p.setup} ONCE and nothing after that. No monthly fee, no per-lead fee, no contract term. BoldLine builds the campaign and the landing page in the client's own account, runs two optimization passes over the first 30 days, hands over a written playbook and a training call, and then it is entirely theirs to run. This is the option for a business below the $${MIN_AD_BUDGET}/mo ad-budget floor, or one that wants the build without the monthly.`
      // 🔴 Since 2026-11-07 (KB complete-plan) there is NO monthly minimum for anyone. A model told "$400/mo
      // minimum" would quote it on a live call, against the agreement the client then signs.
      : `- ${p.id} — "${p.name}" (${p.platform}): setup FREE (standard $${p.setup}, due in full only if they end the agreement in the first 3 months), and NO monthly fee: ${
          p.leadFee ? `$${leadFee} per qualified lead, and nothing in a month with no leads` : `${p.adSpendPct}% of that month's ad spend, no minimum`
        }. 3 months to start, then month to month. Client ad budget: ${p.adSpend} (the budget decides the tier).`
  ).join("\n");

// Which package an ad budget qualifies for. `family` is "g" | "m" | "c" | "e".
// Combined is a deliberate budget unlock: below COMBO_MIN_BUDGET it returns null rather
// than a smaller combined tier, because no such tier exists on purpose.
export const packageForBudget = (budget, family = "g") => {
  const n = Number(budget) || 0;
  // Below the floor there is no MANAGED plan, which is exactly when the hand-off is the
  // right answer. Callers asking for the hand-off family get it at any budget.
  if (family === "h") return PACKAGES.find((p) => p.id.startsWith("h-")) || null;
  if (n < MIN_AD_BUDGET) return null;
  const inFamily = PACKAGES.filter((p) => p.id.startsWith(family + "-"));
  return inFamily.find((p) => n >= p.minBudget && (p.maxBudget === null || n < p.maxBudget)) || null;
};
