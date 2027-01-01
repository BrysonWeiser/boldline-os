// Deal Prep research — runs as a Netlify BACKGROUND function (name ends in
// "-background" → async, returns 202, up to 15 min). Web-search research + Claude
// synthesis takes 30-90s, well past the ~10s synchronous limit, so this does the work
// and writes the result to the `deal_briefs` Supabase table; the OS polls deal-research
// (get) until status flips to done. Same owner-JWT auth as blog-write-background.
//
// POST body: { id, companyName, niche, website?, location?, notes? }
//   id = a client-generated brief id the OS also polls on.

import { createClient } from "@supabase/supabase-js";
import { humanize } from "../lib/humanize.mjs";
import Anthropic from "@anthropic-ai/sdk";
import { SUPABASE_URL } from "../lib/report-shared.mjs";
import { getNicheLeadFee, packagesPromptBlock, foundingTermsBlock, websitePromptBlock, completePromptBlock, COMPLETE_PLAN } from "../lib/pricing-shared.mjs";
import { foundingOfferActive } from "../lib/founding.mjs";
import { sendCached } from "../lib/ai-cache.mjs";

const anthropic = new Anthropic();
const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

const buildSystem = (leadFee, foundingOpen) => `You are a sharp B2B sales-intelligence analyst preparing Bryson Weiser, owner of BoldLine Media, for a sales call with a prospective client. BoldLine is a digital-marketing agency that runs managed Google and Meta ads and builds custom landing pages for businesses of any size. It works remotely and nationally, so NEVER describe its customers as "local businesses" and never imply it only serves one area. Pricing is a one-time setup fee, then a monthly MINIMUM or a per-qualified-lead fee each month, whichever is higher — never both. There is no separate retainer on top of the lead fee. The CLIENT always pays their own ad spend directly — BoldLine never fronts or holds ad spend.${foundingOpen ? " 🔴 A FOUNDING OFFER IS CURRENTLY LIVE AND IT CHANGES BOTH OF THOSE NUMBERS FOR THIS PROSPECT — the terms are set out below and they are what you must quote." : ""}
NEVER use a dash to join or interrupt a sentence. That means the em dash, the en dash, and a plain hyphen with spaces around it. All three read as machine-written, and the spaced hyphen is the most common tell of all. Write two sentences, or use a comma. Hyphens INSIDE a word are fine and expected: done-for-you, no-obligation, 24-hour.

Your job: research the specific prospect using web search, then write a tight, honest pre-call briefing that helps Bryson build rapport, diagnose their gaps, recommend the right package, and close.

BoldLine's packages (recommend ONE by id):
${packagesPromptBlock(leadFee)}

For this prospect's industry, BoldLine's per-qualified-lead fee is about $${leadFee} (service packages only; e-commerce pays a percentage of ad spend instead).
${foundingTermsBlock(foundingOpen)}
${websitePromptBlock()}
${completePromptBlock(leadFee)}

WHEN TO RECOMMEND THE HAND-OFF. If this prospect plainly cannot fund $500/mo of ad spend, recommend the h-handoff package rather than a monthly plan, and say why in plain terms: below that there is not enough data for a managed campaign to learn, so a monthly plan would take their money and underperform. Do NOT reach for it just because a prospect looks small. It is the right answer for a genuine budget problem and the wrong answer for a negotiation.

RESEARCH with web search: what the company does, size, years in business, service area, reputation (Google/Yelp reviews + rating), and their current digital presence — do they have a website, is it any good, are they visibly running Google or Meta ads, how's their SEO/reviews, any recent news or expansion. Look up typical customer/job value in their industry to ground the ROI math.

ACCURACY RULES — read carefully. Bryson sometimes personally knows these owners and will instantly lose trust if the brief states anything wrong:
- Use ONLY facts you actually found via web search this run. Do NOT guess, infer from the industry, or fill gaps with what's "typical" — if you didn't find it, write "couldn't confirm."
- NEVER invent specifics: owner or staff names, review counts or star ratings, years in business, address, phone, or whether they're running ads. Every specific fact must trace to a source you actually saw.
- Prefer RECENT sources and account for staleness: if the strongest info you find looks old (an outdated-looking site, a years-old article or review), say so and mark it "(may be outdated)" instead of presenting it as current.
- Mark anything you are not fully sure of with "(unconfirmed)" so Bryson knows to verify it live.
- Treat the "What Bryson already knows" notes as GROUND TRUTH — build on them and never contradict or overwrite them with a guess (if he gives the owner's name, use exactly that; never substitute a different name you found).
- Keep company FACTS (which must be sourced) separate from your ANALYSIS — the package fit, ROI math, and objection handling are your reasoning and are expected.

OUTPUT — respond with EXACTLY this, nothing before it:
First line, alone: RECOMMENDED: <one package id from the list above>
Second line, alone: WEBSITE: <yes | only | no>   (yes = pitch a website alongside the ads, only = pitch the website instead of ads, no = their site is fine)
Third line, alone: PLAN: <ads | complete | website>   (the ONE way to work with BoldLine you would pitch first, using the rules for Complete above; RECOMMENDED still names the ad tier, which is the ads inside Complete too)
Then a blank line, then the briefing in this markdown (bold section headers, "- " bullets, short paragraphs):

**Company Snapshot**
2-3 sentences: what they do, size/scale, location, years, and reputation (cite the review rating/count if found).

**Digital Presence & Gaps**
- Website: quality + whether it's built to convert (or missing)
- Ads: are they running Google/Meta ads now? (say what you found)
- Reviews/SEO: rating, volume, and how they show up
- The 1-2 biggest gaps BoldLine can fix

**Why They Need BoldLine**
2-4 bullets tying real findings to how managed Google Ads + a custom landing page gets them more customers.

**Talking Points to Open & Build Rapport**
- 3-4 specific, personalized hooks Bryson can say on the call (reference real details you found — owner name if known, a recent review theme, a visible gap). Make them natural, not salesy.

**Recommended Package & the Money Math**
Name the recommended plan (Ads, Complete or Website) and ad tier and WHY they fit. There is no monthly minimum on any plan: the ads are paid per qualified lead, and Complete adds a flat monthly fee on top for everything else ($${COMPLETE_PLAN.monthly} the first year, then $${COMPLETE_PLAN.monthlyAfterTerm}). Then the lead math in plain numbers: at ~$${leadFee}/lead and a realistic monthly lead volume for their spend range, what that costs vs. the value of a customer in their industry — show the ROI case Bryson can say out loud.

**Website**
- What their current site is like, from what you actually saw (or that they have none).
- Whether to pitch BoldLine's website build, and the one sentence Bryson can say to do it. If their site is fine, say so plainly.

**Likely Objections & How to Handle Them**
- 2-3 objections this specific prospect is likely to raise, each with a 1-2 sentence response.

Be specific and concrete. Bryson is reading this right before dialing — make every line useful on the call.`;

// The second header line: whether to pitch a website. Anything unexpected reads as "no" and the line
// is removed either way, so the briefing never starts with a stray machine line.
// The third header line: which of the three ways to work with BoldLine to pitch first (KB complete-plan).
export const parsePlanLine = (text) => {
  const m = String(text || "").match(/^\s*PLAN:\s*(ads|complete|website)\b[^\n]*\n?/i);
  if (!m) return { brief: text, recommendPlan: null };
  return { brief: text.slice(m[0].length).replace(/^\s+/, ""), recommendPlan: m[1].toLowerCase() };
};
export const parseWebsiteLine = (text) => {
  const m = String(text || "").match(/^\s*WEBSITE:\s*(yes|only|no)\b[^\n]*\n?/i);
  if (!m) return { brief: text, recommendWebsite: null };
  return { brief: text.slice(m[0].length).replace(/^\s+/, ""), recommendWebsite: m[1].toLowerCase() };
};

const runResearch = async (input, foundingOpen = true) => {
  const leadFee = getNicheLeadFee(input.niche);
  const userLines = [
    `Prospect company: ${input.companyName}`,
    `Industry / niche: ${input.niche}`,
    input.website ? `Website: ${input.website}` : null,
    input.location ? `Location / service area: ${input.location}` : null,
    input.notes ? `What Bryson already knows: ${input.notes}` : null,
    "",
    "Research this company with web search, then write the pre-call briefing exactly as specified.",
  ].filter((l) => l !== null);

  let messages = [{ role: "user", content: userLines.join("\n") }];
  let response;
  // Web search runs a server-side loop; if it hits the internal cap it returns
  // pause_turn — re-send with the assistant turn appended to resume. Keep max_uses
  // modest so a run reliably finishes inside the OS's polling window.
  for (let i = 0; i < 4; i++) {
    // Each search step rereads the results so far from the cache (lib/ai-cache.mjs, "Cut the AI costs").
    response = await sendCached((r) => anthropic.messages.create(r), {
      model: "claude-opus-4-8",
      max_tokens: 12000,
      thinking: { type: "adaptive" },
      tools: [{ type: "web_search_20260209", name: "web_search", max_uses: 4 }],
      system: buildSystem(leadFee, foundingOpen),
      messages,
    }, "deal-research");
    if (response.stop_reason === "pause_turn") {
      messages = [...messages, { role: "assistant", content: response.content }];
      continue;
    }
    break;
  }

  // Internal, but Bryson reads lines from this out loud on a call.
  const text = humanize((response.content || []).filter((b) => b.type === "text").map((b) => b.text).join("\n").trim(), { join: ", " });
  let recommendedPackageId = null;
  let brief = text;
  const m = text.match(/^\s*RECOMMENDED:\s*([a-z][a-z-]*)\s*/i);
  if (m) { recommendedPackageId = m[1].trim().toLowerCase(); brief = text.slice(m[0].length).replace(/^\s+/, ""); }
  const parsed = parseWebsiteLine(brief);
  const plan = parsePlanLine(parsed.brief);
  return { brief: plan.brief, recommendedPackageId, recommendWebsite: parsed.recommendWebsite, recommendPlan: plan.recommendPlan, nicheLeadFee: leadFee };
};

export default async (req) => {
  if (req.method !== "POST") return json({ ok: false, error: "Method not allowed" }, 405);
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return json({ ok: false, error: "Missing SUPABASE_SERVICE_ROLE_KEY" }, 500);

  const authHeader = req.headers.get("authorization") || "";
  const jwt = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
  if (!jwt) return json({ ok: false, error: "Not authenticated" }, 401);
  const supabase = createClient(SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
  const { data: userData, error: authErr } = await supabase.auth.getUser(jwt);
  if (authErr || !userData || !userData.user) return json({ ok: false, error: "Invalid session" }, 401);

  let body;
  try { body = JSON.parse((await req.text()) || "{}"); }
  catch { return json({ ok: false, error: "Invalid JSON" }, 400); }

  const id = String(body.id || "").trim();
  const companyName = String(body.companyName || "").trim();
  const niche = String(body.niche || "").trim();
  if (!id || !companyName || !niche) return json({ ok: false, error: "id, companyName and niche are required" }, 400);
  const input = { companyName, niche, website: String(body.website || "").trim(), location: String(body.location || "").trim(), notes: String(body.notes || "").trim() };

  // Mark pending so the poller shows progress immediately.
  await supabase.from("deal_briefs").upsert({ id, status: "pending", input, result: null, error: null, updated_at: new Date().toISOString() });

  // 🔴 IS THE FOUNDING OFFER STILL OPEN? Read from the clients, not from a constant, so the
  // briefing stops quoting a waived setup fee the moment the third client signs. A failed
  // lookup falls back to the STANDARD prices: quoting more than the offer is a conversation,
  // quoting a giveaway that no longer exists is a promise he then has to break.
  let foundingOpen = false;
  try {
    const { data: clientRows } = await supabase.from("clients").select("data");
    foundingOpen = foundingOfferActive((clientRows || []).map((r) => r.data).filter(Boolean));
  } catch (e) { console.error("deal-research: founding check failed, quoting standard prices:", e && e.message); }

  try {
    const result = await runResearch(input, foundingOpen);
    await supabase.from("deal_briefs").update({ status: "done", result, updated_at: new Date().toISOString() }).eq("id", id);
    return json({ ok: true, id });
  } catch (e) {
    const msg = String((e && e.message) || e);
    console.error("deal-research failed:", msg);
    await supabase.from("deal_briefs").update({ status: "error", error: msg, updated_at: new Date().toISOString() }).eq("id", id);
    return json({ ok: false, error: msg }, 500);
  }
};
