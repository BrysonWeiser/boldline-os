// THE AI ALSO JUDGES THE LANDING PAGE (Bryson, 2026-12-04: "when the ai bots for the ai evaluate everything i not only
// want them to look at the copy but also the landing page and if they deem it that the landing page is the reason we
// arent converting then I need to know").
//
// Ads and the page fail in different places, and the numbers say which. People not CLICKING is the ad's job (the words
// and the picture). People clicking and then NOT asking is the page's job. So the weekly briefing now gets both: the
// click rate (ad), the share of clicks that became a lead (page), and the page itself as a visitor reads it. The model
// writes a Landing Page section with a one-word verdict, and when that verdict is the page, Bryson gets an alert and the
// OS shows it on the client's landing page tab. KB landing-review.
//
// Pure functions here; the render and the send live in report-shared (processWeekly), so this file can be tested with
// no network, no database and no model.

export const MIN_CLICKS = 60;          // 30 days of clicks before the page can be judged at all
export const CTR_OK = 0.01;            // 1%+ of people who see the ad click it: the ad is doing its job
export const PAGE_RATE_LOW = 0.03;     // under 3% of clicks becoming a lead: well under a normal service page (5 to 10%)
export const MIN_IMPRESSIONS_FOR_ADS = 2000;

// The numbers alone. Leads are the larger of the OS's own count and what the ad platforms counted, so a call the
// platform saw but the OS did not is never read as the page failing.
export function landingNumbers(cl, leads30 = 0) {
  const t = ((cl && cl.adPerf) || {}).totals || {};
  const clicks = Number(t.clicks || 0), impressions = Number(t.impressions || 0);
  const leads = Math.max(Number(leads30 || 0), Math.round(Number(t.conversions || 0)));
  const ctr = impressions > 0 ? clicks / impressions : 0;
  const rate = clicks > 0 ? leads / clicks : 0;
  let hint = "too-early";
  if (clicks >= MIN_CLICKS && ctr >= CTR_OK && rate < PAGE_RATE_LOW) hint = "page";
  else if (impressions >= MIN_IMPRESSIONS_FOR_ADS && ctr < CTR_OK) hint = "ads";
  else if (clicks >= MIN_CLICKS) hint = "fine";
  return { clicks, impressions, leads, ctr, rate, hint };
}

const pct = (x, d = 1) => `${(x * 100).toFixed(d)}%`;
const text = (h) => String(h || "").replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ")
  .replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&[a-z#0-9]+;/gi, " ").replace(/\s+/g, " ").trim();

// What a visitor actually gets, read off the rendered page.
export function pageFacts(html, cl) {
  const h = String(html || "");
  const lp = (cl && cl.landingPage) || {};
  const form = (h.match(/<form id="lf"[\s\S]*?<\/form>/) || [""])[0];
  const fields = (form.match(/<(input|select|textarea)\b(?![^>]*type="(hidden|checkbox|submit)")[^>]*>/g) || []).length;
  return {
    published: !!lp.published,
    headline: text((h.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [])[1]),
    cta: String(lp.ctaText || ""),
    phone: /href="tel:/.test(h),
    form: !!form,
    fields,
    reviews: (h.match(/class="rev[ "]/g) || []).length,
    photos: (h.match(/<img\b/g) || []).length,
    team: /class="ppl/.test(h),
    faqs: (h.match(/<details/g) || []).length,
    words: text(h).split(" ").length,
    excerpt: text(h).slice(0, 2600),
  };
}

// The block the model reads, after the ad numbers. Plain words, the way the rest of the data block is written.
export function landingBlock(n, f, offer = "") {
  if (!f || !f.published) return "Landing Page: not published yet, so the ads are not sending anyone to it.";
  return `Landing Page (what people see after they click an ad):
Click rate on the ads (last 30 days): ${n.impressions ? pct(n.ctr, 2) : "no data yet"} (${n.clicks} clicks from ${n.impressions} views)
Clicks that became a lead: ${n.clicks ? pct(n.rate) : "no clicks yet"} (${n.leads} leads from ${n.clicks} clicks). A healthy service page turns 5 to 10% of clicks into leads.
What the numbers point to: ${({ page: "people click the ad, then leave the page without asking, so the PAGE is the likely problem", ads: "few people click the ad at all, so the AD is the likely problem, not the page", fine: "the page is converting about as well as it should", "too-early": "too few clicks yet to judge the page" })[n.hint]}
The offer the ads lead on: ${offer || "not set"}
Page headline: ${f.headline || "none"} | Button: ${f.cta || "default"}
Ways to reach them: ${[f.phone && "a phone number", f.form && `a form with ${f.fields} field${f.fields === 1 ? "" : "s"}`].filter(Boolean).join(" and ") || "NONE, there is no way to get in touch"}
${f.form ? "" : "Careful: this page takes phone calls only. If calls are not being counted as leads, the lead number above is too low, so do not call the page the problem on that number alone.\n"}On the page: ${f.reviews} review${f.reviews === 1 ? "" : "s"}, ${f.photos} photo${f.photos === 1 ? "" : "s"}, ${f.team ? "a team section, " : ""}${f.faqs} FAQ${f.faqs === 1 ? "" : "s"}, about ${f.words} words
The page as a visitor reads it: ${f.excerpt}`;
}

// The extra section the owner briefing writes. The verdict line is read back by code, so its wording is fixed.
export const LANDING_SECTION = `- **Landing Page**: start with exactly one line, "Verdict: PAGE", "Verdict: ADS", "Verdict: BOTH", "Verdict: FINE" or "Verdict: TOO EARLY", saying whether the landing page is the reason this account is not turning clicks into leads. PAGE means people click the ads and then leave the page; ADS means too few people click at all. Judge it from the numbers AND the page text: does the headline match the offer the ads lead on, is it obvious what to do next, is there enough proof (reviews, photos, the people), is the form short. Then give the reasons and up to three specific changes to the page. Do not call the page the problem on too little data.`;

// Reads the verdict back out of the briefing. Falls back to what the numbers say if the model left the line out.
export function verdictOf(briefing, hint = "too-early") {
  const m = String(briefing || "").match(/Verdict:\s*\**\s*(PAGE|ADS|BOTH|FINE|TOO EARLY)/i);
  const v = m ? m[1].toLowerCase().replace(" ", "-") : hint;
  return v;
}

// Just the Landing Page section, for the alert and the OS.
export function landingSection(briefing) {
  const s = String(briefing || "");
  const at = s.search(/\*\*Landing Page\*\*/i);
  if (at < 0) return "";
  const rest = s.slice(at).replace(/^\*\*Landing Page\*\*:?\s*/i, "");
  const end = rest.search(/\n\s*\*\*[^*\n]+\*\*/);
  return (end < 0 ? rest : rest.slice(0, end)).trim();
}

export const pageIsTheProblem = (v) => v === "page" || v === "both";
