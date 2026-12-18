import Anthropic from "@anthropic-ai/sdk";
import { humanizeDeep } from "../lib/humanize.mjs";
import { SUPABASE_URL } from "../lib/report-shared.mjs";
import { getLocalConditions } from "../lib/local-conditions.mjs";
import { planOptions, resolveBrand, DEFAULT_COUNT, MAX_VARIANTS } from "../lib/landing-variants.mjs";
import { looksHealth } from "../lib/health-mode.mjs";
import { AREA_RULE } from "../lib/service-areas.mjs";
import { NO_NAMES_RULE } from "../lib/no-names.mjs";

const anthropic = new Anthropic();

const json = (body, status) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

const LANDING_COPY_TOOL = {
  name: "landing_page_copy",
  description: "Submit the finished copy for a local-business ad landing page.",
  input_schema: {
    type: "object",
    properties: {
      headline: { type: "string", description: "Punchy headline, under 60 characters. No business name needed — it appears separately." },
      subheadline: { type: "string", description: "One supporting sentence, under 120 characters." },
      bullets: { type: "array", items: { type: "string" }, description: "3-4 short benefit bullets, each under 60 characters." },
      ctaText: { type: "string", description: "Lead-form button text, e.g. 'Get My Free Quote'. Under 30 characters." },
      heroIndex: { type: "integer", description: "Optional. Number of the ONE asset from AVAILABLE MEDIA to feature as the hero image — pick the strongest photo of real work/results, or the logo only if no photo fits. Use -1 if none of the assets would strengthen the page. Never pick a video." },
      brandColor: { type: "string", description: "The business's primary BRAND accent color as a 6-digit hex (e.g. '#C21807'). If a logo or photos are attached, derive it from the dominant brand color you SEE in them. 🔴 IF THERE IS NOTHING TO DERIVE IT FROM — no logo, no photos, no website signal — RETURN AN EMPTY STRING. Do NOT choose a color that would 'fit the industry'. An invented accent is a random color on a real client's page, and the page has a sensible default for exactly this case. Never return gold/tan near #C8A84B (that is another company's color); avoid pure black/white and near-greys, which are the page background rather than a brand." },
      theme: { type: "string", enum: ["light", "dark"], description: "The overall page theme (background + surfaces), chosen to MATCH the client's EXISTING brand aesthetic — their logo, photos, and what a business like this typically looks like on its website/social. Use 'dark' when the brand reads dark, premium, luxury, bold, or automotive/nightlife, or when the logo/branding you see is on a dark background. Use 'light' when the brand is clean, bright, medical, or approachable. Do NOT default to light — a dark-branded business should get a DARK page (with their accent color), not a bright one. Judge from the actual branding, not a generic template." },
      steps: { type: "array", items: { type: "string" }, description: "Exactly 3 very short 'how it works' steps (each under ~34 characters) describing the customer's path to becoming a lead for THIS business — e.g. ['Request your free quote','We reach out fast','Get it done right']. Action-oriented, no fabricated specifics." },
      faqs: { type: "array", items: { type: "object", properties: { question: { type: "string" }, answer: { type: "string" } }, required: ["question", "answer"] }, description: "3-4 honest FAQs that overcome common objections for this service. Question short; answer 1-2 sentences, general and truthful. Do NOT invent specific prices, stats, awards, or guarantees the business didn't state." },
      design: {
        type: "object",
        description: "DESIGN DIRECTIVES that shape this page's LAYOUT and feel so it fits THIS business and does NOT look like a clone of other clients' pages. Choose each to match the brand's personality — and deliberately VARY your choices from business to business; do not default to the same combo every time.",
        properties: {
          layout: { type: "string", enum: ["split", "centered", "overlay", "capture"], description: "Overall page layout. 'split' = hero copy beside a photo; 'centered' = centered copy with a wide photo banner below; 'overlay' = full-bleed photo hero with text on top (premium/visual brands with a strong photo); 'capture' = the lead form sits IN the hero above the fold (highest-converting for lead-gen; great when there's no strong photo or the goal is maximum form fills)." },
          font: { type: "string", enum: ["modern", "elegant", "bold"], description: "Type mood. 'modern' clean sans; 'elegant' serif headings (spa/luxury/legal/wellness); 'bold' heavy sans (trades/fitness/automotive)." },
          motion: { type: "string", enum: ["up", "down", "alt"], description: "Entrance motion. All three are vertical: content rises, settles from above, or alternates." },
          background: { type: "string", enum: ["glowgrid", "mesh", "dots", "clean"], description: "Hero background treatment." },
          benefits: { type: "string", enum: ["cards", "list", "numbered"], description: "How the 'why choose us' points are laid out." },
          shape: { type: "string", enum: ["rounded", "soft", "sharp"], description: "Corner style. 'rounded' friendly/approachable; 'sharp' modern/premium." },
          order: { type: "string", enum: ["a", "b", "c", "d"], description: "Section order variant (arranges benefits / how-it-works / gallery / offer differently; 'c' leads with the offer as a hook)." },
        },
      },
    },
    required: ["headline", "subheadline", "bullets", "ctaText"],
  },
};

const clip = (s, n) => String(s || "").slice(0, n);

// Fetch the client's real website and pull branding SIGNALS (accent color candidates,
// theme-color, light/dark hint) so the AI grounds brandColor + theme in reality instead
// of guessing. Best-effort with a hard timeout — never throws, returns null on any issue.
async function scrapeBrand(url) {
  try {
    let u = String(url || "").trim();
    if (!u) return null;
    if (!/^https?:\/\//i.test(u)) u = "https://" + u;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 6000);
    const r = await fetch(u, { signal: ctrl.signal, redirect: "follow", headers: { "user-agent": "Mozilla/5.0 (compatible; BoldLineBot/1.0; +https://boldlinemedia.com)" } }).catch(() => null);
    clearTimeout(timer);
    if (!r || !r.ok) return null;
    const text = (await r.text().catch(() => "")).slice(0, 500000);
    if (!text) return null;
    const themeColor = (text.match(/<meta[^>]+name=["']theme-color["'][^>]+content=["']([^"']+)["']/i) || [])[1] || "";
    const hexes = (text.match(/#[0-9a-fA-F]{6}\b/g) || []).map((h) => h.toLowerCase());
    const counts = {};
    for (const h of hexes) counts[h] = (counts[h] || 0) + 1;
    const rgbOf = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
    const isGray = (h) => { const [r, g, b] = rgbOf(h); return Math.max(r, g, b) - Math.min(r, g, b) < 18; };
    const lumOf = (h) => { const [r, g, b] = rgbOf(h); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; };
    const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    const accents = sorted.filter(([h]) => !isGray(h) && lumOf(h) > 0.06 && lumOf(h) < 0.94).slice(0, 6).map(([h, c]) => `${h} (x${c})`);
    // light/dark hint: among the most-used colors, are the bulk dark or light?
    const top = sorted.slice(0, 12);
    let darkVotes = 0, lightVotes = 0;
    for (const [h, c] of top) { if (isGray(h) || lumOf(h) < 0.2 || lumOf(h) > 0.8) { (lumOf(h) < 0.5 ? (darkVotes += c) : (lightVotes += c)); } }
    const themeHint = darkVotes > lightVotes * 1.3 ? "dark" : lightVotes > darkVotes * 1.3 ? "light" : "unclear";
    // Pull the client's real logo + main image so the page can look on-brand automatically.
    const abs = (href) => { try { return href ? new URL(href, u).href : ""; } catch { return ""; } };
    const ogImage = abs((text.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) || [])[1]);
    const apple = abs((text.match(/<link[^>]+rel=["'][^"']*apple-touch-icon[^"']*["'][^>]+href=["']([^"']+)["']/i) || [])[1]);
    const logoTag = (text.match(/<img[^>]*(?:class|id|alt|src)=["'][^"']*logo[^"']*["'][^>]*>/i) || [""])[0];
    const logoImg = abs((logoTag.match(/src=["']([^"']+)["']/i) || [])[1]);
    return { url: u, themeColor, accents, themeHint, logo: logoImg || apple || "", ogImage: ogImage || "" };
  } catch { return null; }
}

export default async (req) => {
  if (req.method !== "POST") return json({ ok: false, error: "Method not allowed" }, 405);

  let body;
  try {
    body = JSON.parse(await req.text() || "{}");
  } catch {
    return json({ ok: false, error: "Invalid JSON" }, 400);
  }

  const name = clip(body.name, 200) || "this business";
  const niche = clip(body.niche, 100);
  // 🔴 THE PAGE POINTS THE OTHER WAY WHEN THIS IS SET, AND GETTING IT BACKWARDS IS THE WHOLE
  // RISK. Everything below was written for a local service business selling to consumers. An
  // AUDIENCE page is BoldLine selling ad management TO the owner of that trade, so passing
  // "Roofers" as the niche would have produced a page selling roofing to homeowners, under
  // Bryson's own domain, pointed at by his own ads. Absent, nothing about this file changes.
  const audience = clip(body.audience, 100);
  // 🔴 THE PAGE ASKS FOR THE SALE, NOT FOR AN ENQUIRY. A client with a shop link gets a page
  // with no form on it at all (see `shopping` in landing.mjs), so copy written around "fill in
  // the form and we will get back to you" is copy pointed at something that is not on the page.
  // Bryson closed Air Suds on 2026-09-16 and their customer buys a bottle off Shopify: asking
  // them to request a quote is not a slightly-off page, it is a page for a different business.
  //
  // Only the presence of the link is used. The address itself never reaches the model, because
  // a model handed a URL will happily write the URL into the copy.
  const shop = !!clip(body.storeUrl, 500);
  // Words that fit the business (Bryson, 2026-11-30: "make sure that what's said on the websites and landing pages makes
  // sense for the business"). A health practice books visits and never quotes; a phone-only page is reached by calling.
  // The page renderer swaps out wording that contradicts either; this makes the first draft right. KB page-voice.
  const ways = ["both", "phone", "form"].includes(body.contactWays) ? body.contactWays : "both";
  const healthy = !shop && !clip(body.audience, 100) && looksHealth({ niche: body.niche, name: body.name });
  const voiceRules = shop ? "" : [
    healthy ? `\n\n🔴 THIS IS A HEALTH PRACTICE. People come in for a visit or an appointment; nobody asks a health practice for a quote, an estimate or a bid, so never use those words. ctaText is an appointment button ("Request an Appointment", "Book Your First Visit"). The 3 steps are the path to a first visit, for example ["Call to set up your visit","Meet us and talk it through","Get a plan made for you"]. Never promise an outcome or a cure, and never suggest the reader has a condition.` : "",
    ways === "phone" ? `\n\n🔴 THIS PAGE HAS NO FORM. Every button calls the business. Never mention a form, filling anything in, sending a request or a message. The first step is calling.` : "",
    ways === "form" ? `\n\nThis page shows no phone number, only a form. Never ask the visitor to call.` : "",
  ].join("");
  // How many options to write. 1 keeps the original single-page behaviour byte for byte, which
  // matters because the autobuild bot and the existing Generate button both call it that way.
  const count = Math.min(MAX_VARIANTS, Math.max(1, Number(body.count) || 1));
  // A plain-English rewrite instruction, built by blendPrompt() from options that already
  // exist. Clipped hard: it is free text that reaches a model prompt.
  const blend = clip(body.blend, 4000);
  // 🔴 VARIETY NEEDS SOMETHING THAT MOVES. Without a seed the plan is a pure function of the
  // option number and every press returns the identical three shapes. The caller passes the
  // clock; falling back to it here means a caller that forgets still gets variety rather than
  // silently getting the same page three times forever.
  const seed = Number(body.seed) || Date.now();
  // What is already on the client, so "write three more" explores new ground instead of
  // handing back the three he is currently looking at.
  const exclude = (Array.isArray(body.exclude) ? body.exclude : []).slice(0, 24)
    .map((e) => ({ angle: clip(e && e.angle, 40), layout: clip(e && e.layout, 40) }));
  const cs = body.campaignSetup || {};
  const bv = body.brandVoice || {};
  const media = (Array.isArray(body.mediaLibrary) ? body.mediaLibrary : [])
    .slice(0, 30)
    .map((m) => ({ category: clip(m && m.category, 30), label: clip(m && m.label, 200), path: clip(m && m.path, 300), url: clip(m && m.url, 500) }));

  // Ground brandColor + theme in the client's ACTUAL website when we have a URL.
  const website = clip(body.website, 300);
  const scrape = website ? await scrapeBrand(website) : null;
  const websiteBlock = scrape
    ? `\n\nWEBSITE BRANDING SIGNALS (scraped from the client's real site ${scrape.url} — trust these OVER a guess for brandColor + theme):\n- theme-color meta: ${scrape.themeColor || "none"}\n- most-used non-neutral colors (likely brand accents): ${scrape.accents.length ? scrape.accents.join(", ") : "none detected"}\n- overall light/dark feel of the site: ${scrape.themeHint}\nUse the dominant accent above as brandColor when it clearly reads as the brand color, and set theme to match the site's light/dark feel.`
    : (website ? `\n\n(Client website ${website} was provided but could not be read — infer brandColor + theme from the logo/photos/industry.)` : "");

  // Images the model can actually look at: our own storage only, no videos, capped to bound cost
  const viewable = media
    .map((m, i) => ({ ...m, index: i }))
    .filter((m) => m.category !== "video" && m.url.startsWith(`${SUPABASE_URL}/`))
    .slice(0, 10);

  const dataBlock = audience ? `Business writing the page: ${name} (a digital marketing agency)
WHO THE VISITOR IS: the owner of a ${audience} business. They are the CUSTOMER here, not the
business being advertised. The page sells ${name}'s service TO them.
What ${name} sells them: Google and Meta ads managed end to end, plus the landing page, call
tracking and lead follow-up behind the ads. The client keeps and pays for their own ad account;
${name} never holds or marks up their ad spend.
Brand tone: ${clip(bv.tone, 50) || "Direct, plain-spoken, no hype"}
Things to avoid mentioning: ${clip(cs.excludedKeywords, 300) || "None"}` : `Business: ${name}
Niche: ${niche || "Not specified"}
Main offer: ${clip(cs.mainOffer, 300) || "Not specified"}
Average job/ticket value: ${clip(cs.avgTicket, 100) || "Not specified"}
Service area: ${clip(cs.targetLocations, 200) || clip(cs.serviceArea, 200) || "Not specified"}
Brand tone: ${clip(bv.tone, 50) || "Professional"}
Top competitors: ${clip(bv.competitors, 300) || "Not specified"}
What makes them different: ${clip(bv.differentiator, 300) || "Not specified"}${bv.madeIn ? `
Where the product is made (the client volunteered this, so it may be used as a trust line; say it plainly and NEVER invent or extend it): ${clip(bv.madeIn, 120)}` : ""}
Things to avoid mentioning: ${clip(cs.excludedKeywords, 300) || "None"}`;

  const mediaBlock = media.length
    ? `\n\nAVAILABLE MEDIA (uploaded by the client — using any of it is OPTIONAL; pick only what makes the page stronger, never feel obligated to use everything):\n${media.map((m, i) => `${i}. [${m.both ? "logo and photo" : m.category || "photo"}${m.subject ? `, shows ${({ results: "results of their work", team: "the owner or team", customers: "customers", place: "their building, office or tools" })[m.subject] || "their business"}` : ""}] ${m.label || "untitled"}`).join("\n")}${viewable.length ? "\n\nThe images themselves are attached to the user message, each preceded by its asset number. Judge them VISUALLY when picking heroIndex: choose the sharpest, best-lit photo that shows real work or results (a logo only if no photo is strong enough). Skip anything blurry, dark, cluttered, or off-topic — picking nothing (-1) is better than picking a weak image. Videos are never attached and can never be the hero." : ""}`
    : "";

  // The page must lead on the same thing the ads do, or the click is wasted. "landing" mode
  // gives the durable framing (season, recurring pattern) rather than today's alert, because
  // this page sits at the same URL for months.
  // Skipped for an audience page: it speaks to a trade nationally rather than to one service
  // area, so there is no location to look conditions up for and the call would be spent on an
  // empty string.
  const cond = audience ? { block: "" } : await getLocalConditions({
    locations: cs.targetLocations || cs.serviceArea || "",
    mode: "landing",
  });

  const audienceSystem = `You are writing the on-page copy for a single-page ad landing page for a DIGITAL MARKETING AGENCY. The visitor is the OWNER of a ${audience} business, and the page is selling them the agency's ad management service. You are NOT writing a page that advertises ${audience} services to the public. Everything on the page speaks to a ${audience} owner about getting more customers for their own business.

Write like one business owner talking to another. Lead with the problem they actually feel (quiet months, leads that never answer, money spent on ads with nothing to show), then what the service does about it. Be specific to ${audience}: the jobs they sell, the seasons they have, what a good customer is worth to them.

🔴 NEVER invent results, numbers, case studies, client names, testimonials, star ratings or "X businesses served". The agency is new and has almost no track record, so a fabricated proof point is both a lie and instantly checkable. Sell the approach and the honesty, never fake evidence. Do not promise specific lead volumes or a guaranteed return.
NEVER use a dash to join or interrupt a sentence. That means the em dash, the en dash, and a plain hyphen with spaces around it. All three read as machine-written. Write two sentences, or use a comma. Hyphens INSIDE a word are fine: done-for-you, no-obligation, 24-hour.

Also write 3-4 honest FAQs (faqs) answering what a ${audience} owner would actually ask: what it costs, who owns the ad account, how long before it works, what happens if it does not. Keep answers to 1-2 sentences and truthful. The honest answer to "how fast" is that paid ads compound and the first weeks are mostly learning.

BUSINESS DATA:
${dataBlock}${mediaBlock}

Fill in the DESIGN directives (layout, font, motion, background, benefits, shape, order). The page is ALWAYS rendered in the agency's own gold on a dark ground, applied in code, so do not set brandColor or theme and do not try to change them. Choose the remaining directives to suit a dark, premium, gold-accented page, and vary them between audiences so two pages do not read as the same template.

Call the landing_page_copy tool with your finished copy. Do not write any other text.`;

  const shopBlock = shop ? `

🔴 THIS BUSINESS SELLS ONLINE, AND THE PAGE HAS NO FORM ON IT.
The visitor buys straight from the client's own shop, and every button on this page takes them
there. So do not ask for a quote, an enquiry, a callback, an estimate or a consultation, and do
not say anything about getting back to them. There is nobody to get back to them. Write the page
to get someone to buy: what the product is, what it does for them, why it is worth the money, and
what happens after they order (delivery, how long it lasts, whether they can cancel).
- ctaText is a BUYING button. "Shop Now", "Buy a bottle", "Order yours", "Get the kit". Never "Get My Free Quote".
- The 3 steps are the BUYING path, not a lead path. Something like ["Pick what you need","Check out in a minute","It turns up at your door"].
- FAQs are a shopper's questions: what it costs, how fast it ships, whether it works on their thing, what if they do not like it, can they cancel a subscription.
- Never claim a price, a shipping time, a guarantee or a returns policy that you were not given. If you do not know, write about it generally or leave it out.` : "";

  const system = audience ? audienceSystem : `You are writing the on-page copy for a single-page ad landing page for a ${shop ? "business that sells its product online" : "local service business"}. This page is the destination for paid Google/Meta ad clicks — visitors should immediately understand the offer and ${shop ? "want to go and buy" : ways === "phone" ? "want to call" : "want to fill out the lead form"}. Write in the business's brand tone. Never mention AI, bots, or automation. Never invent specific facts (awards, years in business, exact pricing) that were not provided — stay general if data is missing. NEVER fabricate customer reviews, testimonials, quotes, star ratings, or "X happy customers" numbers — those come only from real data the owner supplies, never from you. Avoid anything listed under "Things to avoid mentioning."
NEVER use a dash to join or interrupt a sentence. That means the em dash, the en dash, and a plain hyphen with spaces around it. All three read as machine-written, and the spaced hyphen is the most common tell of all. Write two sentences, or use a comma. Hyphens INSIDE a word are fine and expected: done-for-you, no-obligation, 24-hour.
${AREA_RULE}
${NO_NAMES_RULE}

Also write 3-4 honest FAQs (faqs) that overcome common objections for this kind of service — pricing approach, timing, what to expect, guarantees ONLY if the business actually offers them. Keep answers to 1-2 sentences, general and truthful. If the client's website logo/main image is attached, use it to judge the real brand colors + theme.

BUSINESS DATA:
${dataBlock}${mediaBlock}${websiteBlock}${shopBlock}${voiceRules}

Match the page to the client's OWN brand identity — set brandColor and theme (light/dark) from their actual logo, photos and website. If you cannot SEE a brand color in what you were given, leave brandColor empty rather than inventing one. A dark, premium, or bold brand should get a dark page with their accent color; a clean, bright brand should get a light one. Never impose a default bright/white theme on a brand that isn't bright.

Also fill in the DESIGN directives (layout, font, motion, background, benefits, shape, order) so this page's STRUCTURE and feel suit THIS business specifically. Two different clients should end up with visibly different pages, not the same template recolored — so vary these choices to fit each brand's personality (e.g. an elegant med spa: overlay or centered layout, elegant serif type, soft shapes; a bold roofing company: split layout, bold type, sharp shapes, cards). Reuse good ideas, but do not pick the same combination every time.

WHAT IS HAPPENING IN THE SERVICE AREA RIGHT NOW:
${cond.block}

Call the landing_page_copy tool with your finished copy. Do not write any other text.`;

  // Attach the actual images so the model judges the pixels, not just filenames —
  // including the client's real website logo/main image scraped above.
  const scrapedImgs = [];
  if (scrape) {
    if (scrape.logo) scrapedImgs.push({ label: "The client's website LOGO (judge the brand colors from this):", url: scrape.logo });
    if (scrape.ogImage && scrape.ogImage !== scrape.logo) scrapedImgs.push({ label: "The client's website main image:", url: scrape.ogImage });
  }
  const visionContent = [
    ...scrapedImgs.flatMap((m) => [{ type: "text", text: m.label }, { type: "image", source: { type: "url", url: m.url } }]),
    ...viewable.flatMap((m) => [
      { type: "text", text: `Asset ${m.index} — [${m.both ? "logo and photo" : m.category || "photo"}${m.subject ? `, shows ${({ results: "results of their work", team: "the owner or team", customers: "customers", place: "their building, office or tools" })[m.subject] || "their business"}` : ""}] ${m.label || "untitled"}:` },
      { type: "image", source: { type: "url", url: m.url } },
    ]),
    { type: "text", text: "Write the landing page copy." },
  ];

  // 🔴 ONE SCRAPE, ONE SET OF IMAGES, N CALLS. Everything above this line is the expensive
  // part (fetching the client's site, attaching their photos), and it is identical for every
  // option. Doing it per option would triple the cost and the wait for no benefit.
  const callModel = (content, extra = "") => anthropic.messages.create({
    model: "claude-opus-4-8",
    max_tokens: 600,
    system: extra ? `${system}\n\n${extra}` : system,
    messages: [{ role: "user", content }],
    tools: [LANDING_COPY_TOOL],
    tool_choice: { type: "tool", name: "landing_page_copy" },
  });

  // Shapes and clamps ONE model result into a landing page object. Extracted from the single
  // path it used to be inlined in, so every option in a multi-option run gets identical
  // validation. A second copy of this shaping is exactly how a variant ends up with an
  // unvalidated layout token or a colour that is not a colour.
  function shape(input) {
    // 🔴 A LANDING PAGE IS THE MOST-READ THING WE WRITE and it had no dash cleaning at
    // all, only a line in the prompt. Prose join: a page reads worse chopped into stubs.
    const { headline, subheadline, bullets, ctaText, heroIndex, brandColor, theme, steps, design, faqs } = humanizeDeep(input, { join: ", " });
    if (!String(headline || "").trim()) return null;
    const dIn = design || {};
    const keep = (v, arr) => (arr.includes(v) ? v : undefined);
    const designOut = {};
    const dm = {
      layout: ["split", "centered", "overlay", "capture"], font: ["modern", "elegant", "bold"], motion: ["up", "down", "alt"],
      background: ["glowgrid", "mesh", "dots", "clean"], benefits: ["cards", "list", "numbered"], shape: ["rounded", "soft", "sharp"], order: ["a", "b", "c", "d"],
    };
    for (const k of Object.keys(dm)) { const v = keep(dIn[k], dm[k]); if (v) designOut[k] = v; }
    const chosen = Number.isInteger(heroIndex) && heroIndex >= 0 && heroIndex < media.length && media[heroIndex].category !== "video"
      ? media[heroIndex]
      : null;
    const bcRaw = String(brandColor || "").trim();
    const brandHex = /^#?[0-9a-fA-F]{6}$/.test(bcRaw) ? `#${bcRaw.replace(/^#/, "").toLowerCase()}` : "";
    return {
      headline: clip(headline, 100),
      subheadline: clip(subheadline, 200),
      bullets: Array.isArray(bullets) ? bullets.slice(0, 5).map((b) => clip(b, 100)) : [],
      ctaText: clip(ctaText, 50) || (shop ? "Shop Now" : "Get My Free Quote"),
      heroPath: chosen ? chosen.path : "",
      brandColor: brandHex,
      theme: String(theme).toLowerCase() === "dark" ? "dark" : "light",
      steps: Array.isArray(steps) ? steps.slice(0, 3).map((s) => clip(s, 60)) : [],
      design: designOut,
      faqs: Array.isArray(faqs) ? faqs.map((f) => ({ q: clip(f && f.question, 140), a: clip(f && f.answer, 320) })).filter((f) => f.q && f.a).slice(0, 5) : [],
      logo: scrape && scrape.logo ? clip(scrape.logo, 500) : "",
      heroUrl: scrape && scrape.ogImage ? clip(scrape.ogImage, 500) : "",
    };
  }

  // One option, start to finish: call the model, then shape and clamp what comes back.
  // Returns null rather than throwing, so one failed option out of three does not lose the
  // other two. Bryson asked for several to choose from; handing back none because the third
  // timed out would be the worst reading of that.
  const oneOption = async (extra) => {
    let response;
    try {
      response = await callModel(visionContent, extra);
    } catch (visionErr) {
      // A broken or unfetchable image (uploaded OR scraped) fails the whole request, so
      // degrade to text-only rather than erroring out.
      console.error("Vision generation failed, retrying text-only:", visionErr);
      try {
        response = await callModel("Write the landing page copy.", extra);
      } catch (e2) {
        console.error("Text-only generation also failed:", e2 && e2.message);
        return null;
      }
    }
    const toolUse = response.content.find((b) => b.type === "tool_use");
    if (!toolUse) return null;
    return shape(toolUse.input);
  };

  try {
    // 🔴 SEVERAL OPTIONS MEANS SEVERAL ARGUMENTS, NOT SEVERAL REWORDINGS. Asking one model
    // for "three versions" reliably returns one idea phrased three ways. Each option gets a
    // distinct ANGLE instead, so choosing between them is a real choice.
    if (count > 1) {
      // 🔴 THE STRUCTURE IS ASSIGNED, NOT REQUESTED, AND IT VARIES EVERY TIME. Asked nicely,
      // the model converges and returns three headlines on the same page. And a plan indexed
      // off the option number returns the SAME three shapes on every press, for every client,
      // which is the same failure one step later. `overlay` is excluded when the client has no
      // usable photo, because the renderer refuses it without a hero and would silently fall
      // back, turning two "different" options into the same page.
      const plan = planOptions(count, { hasPhoto: viewable.length > 0, seed, exclude });
      const results = await Promise.all(
        Array.from({ length: count }, (_, i) => {
          const d = plan[i];
          const a = { key: d.angle, label: d.angleLabel, nudge: d.nudge };
          const extra = `THIS VERSION'S ANGLE: ${a.nudge}\n\n`
            + `THIS VERSION'S LAYOUT IS ALREADY DECIDED: "${d.layout}". Write copy that SUITS it. `
            + (d.layout === "capture" ? "The lead form sits in the hero, so the headline must earn the form fill on its own with no scrolling. " : "")
            + (d.layout === "overlay" ? "The copy sits on top of a full-bleed photo, so keep it short and high contrast. " : "")
            + (d.layout === "split" ? "The copy sits beside a photo, so it can carry a little more detail. " : "")
            + (d.layout === "centered" ? "The copy is centred above a wide banner, so lead with the single clearest sentence. " : "")
            + `Still choose font, colour, background and corner style to fit this brand.`;
          // 🔴 And the layout is OVERWRITTEN after the fact, not merely asked for. A model that
          // ignores the instruction would otherwise hand back three identical structures, which
          // is the exact complaint this fixes.
          // 🔴 THE WHOLE DESIGN IS REPLACED, not merged over the model's. Merging left the five
          // tokens it did supply (typeface, background, card style, corners, motion) intact,
          // and the model converges on those, so three options shared one look with the hero
          // moved around. Colour and light/dark are NOT here: those are brand identity and are
          // resolved once per client below.
          return oneOption(extra).then((lp) => (lp
            ? { ...lp, design: { ...d.design }, angle: a.key, angleLabel: a.label }
            : null));
        }),
      );
      const built = results.filter(Boolean);
      if (!built.length) return json({ ok: false, error: "No copy generated" }, 500);
      // 🔴 ONE BRAND COLOUR AND ONE THEME FOR ALL OF THEM. Each option is its own model call,
      // so left alone the same business gets a blue page, a red page and a green page. Layout
      // and copy are what should differ between options; brand identity never is.
      const brand = resolveBrand({ client: body, scrape, picks: built });
      const options = built.map((o) => ({ ...o, brandColor: brand.brandColor, theme: brand.theme, brandSource: brand.source }));
      return json({ ok: true, options, brand }, 200);
    }

    // A plain-English blend of options that already exist.
    if (blend) {
      const lp = await oneOption(`REWRITE INSTRUCTION FROM THE ACCOUNT MANAGER. Follow it exactly.\n\n${blend}`);
      if (!lp) return json({ ok: false, error: "No copy generated" }, 500);
      const b = resolveBrand({ client: body, scrape, picks: [lp] });
      const out = { ...lp, brandColor: b.brandColor, theme: b.theme, brandSource: b.source };
      return json({ ok: true, landingPage: out, options: [out], brand: b }, 200);
    }

    const single = await oneOption("");
    if (!single) return json({ ok: false, error: "No copy generated" }, 500);
    const b1 = resolveBrand({ client: body, scrape, picks: [single] });
    const one = { ...single, brandColor: b1.brandColor, theme: b1.theme, brandSource: b1.source };
    return json({ ok: true, landingPage: one, options: [one], brand: b1 }, 200);
  } catch (err) {
    console.error("Landing copy generation failed:", err);
    return json({ ok: false, error: "AI request failed" }, err.status || 500);
  }
};

// Kept below the handler purely for readability; hoisted, so order does not matter.
