// AI Lead Scout — finds and scores cold-call prospects, then feeds them to Deal Prep.
//
// Runs as a Netlify BACKGROUND function (filename ends in "-background" -> async,
// returns 202, up to 15 min). A run does live web research and takes 2-6 minutes,
// far past the ~10s synchronous limit, so it writes progress + results into Supabase
// and the OS polls lead-scout (get) until it flips to done.
//
// TWO PHASES, on purpose:
//   1. DISCOVERY  — one call finds up to N real businesses in the chosen niche + areas,
//                   explicitly told which ones Bryson already has so it hunts NEW ones.
//   2. ENRICHMENT — the new ones are researched in small batches (4 at a time, 3 batches
//                   in flight) so each business gets real focused searching for the owner's
//                   name, headcount, and whether they're running ads. One giant call that
//                   "finds and researches 20 businesses" reliably produces shallow, half-
//                   invented records; small batches don't.
//
// POST body: { id, niche, nicheGroup, nicheKind, areas[], count, filters{}, notes, pitch }
//   pitch = "ads" (the original search) or "website": businesses with no website or a weak one, checked
//   for free BEFORE any paid research so a business whose site is already fine never costs a credit.
//   KB `website-prospects`.
//   id = a client-generated run id the OS also polls on.

import { createClient } from "@supabase/supabase-js";
import Anthropic from "@anthropic-ai/sdk";
import { SUPABASE_URL } from "../lib/report-shared.mjs";
import {
  CANDIDATE_TOOL, PROSPECT_TOOL, discoverySystem, enrichSystem,
  normName, normDomain, dedupeKeyFor, areaMatches, tierFor, getNicheLeadFee, PACKAGES,
} from "../lib/scout-shared.mjs";
import { assessAffordability, buildScore } from "../lib/scout-scoring.mjs";
import { providerStatus, placesSearch, enrichFromProviders, combineAdsState } from "../lib/scout-providers.mjs";
import { checkWebsite, siteNeed, siteRank } from "../lib/site-check.mjs";
import { sendCached } from "../lib/ai-cache.mjs";

const anthropic = new Anthropic();
const MODEL = "claude-opus-5-6"; // the first rung of ATTEMPTS below
const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

const BATCH_SIZE = 4;   // businesses researched per enrichment call
const CONCURRENCY = 3;  // enrichment calls in flight at once
const MAX_COUNT = 30;

// ─── Anthropic call with the web-search server tool + a strict emit tool ─────
// The server-side search loop can return pause_turn when it hits its internal cap;
// resume by re-sending with the assistant turn appended. We stream because the
// output is large and non-streaming requests hit SDK HTTP timeouts above ~16k.
// ATTEMPT LADDER. The first live runs failed instantly on every batch, and because
// the error was only collected and never shown, it looked like "found nothing".
// Three things here differ from the known-good deal-research call (which uses
// claude-opus-4-8, no output_config, no strict tool) and any of them can be rejected
// outright by an older SDK or an account without access: the model, output_config,
// and strict tool use. Rather than guess which, each rung drops one more of them and
// the winning rung is recorded on the run so the cause is visible instead of inferred.
// 🔴 2026-12-31 ("Cut the AI costs"): the newest Opus goes first. It costs a fifth less per word than claude-opus-5 and
// rereads cached search results for less than half as much. Effort is set to high on purpose: it would default one level
// lower. If it is turned down as a request (an account without it, a setting it refuses), the next rung is the model
// that ran here before, exactly as before.
const ATTEMPTS = [
  { model: "claude-opus-5-6", effort: true, strict: true, label: "opus-5-6 + effort + strict" },
  { model: "claude-opus-5", effort: true, strict: true, label: "opus-5 + effort + strict" },
  { model: "claude-opus-5", effort: false, strict: false, label: "opus-5, no effort/strict" },
  { model: "claude-opus-4-8", effort: false, strict: false, label: "opus-4-8 fallback" },
];
const diag = { rung: "", tried: [] };

const runToolCall = async ({ system, userText, tool, maxUses, maxTokens }) => {
  const errs = [];

  for (const attempt of ATTEMPTS) {
    // Skip rungs already proven to fail earlier in this run.
    if (diag.rung && attempt.label !== diag.rung) continue;
    try {
      const toolDef = attempt.strict ? tool : (({ strict, ...rest }) => rest)(tool);
      let messages = [{ role: "user", content: userText }];
      let response = null;
      let misses = 0;

      for (let i = 0; i < 6; i++) {
        const req = {
          model: attempt.model,
          max_tokens: maxTokens,
          thinking: { type: "adaptive" },
          system,
          tools: [{ type: "web_search_20260209", name: "web_search", max_uses: maxUses }, toolDef],
          messages,
        };
        if (attempt.effort) req.output_config = { effort: "high" };

        // Each search step rereads the results so far from the cache (lib/ai-cache.mjs, "Cut the AI costs").
        response = await sendCached((r) => anthropic.messages.stream(r).finalMessage(), req, "lead-scout");

        if (response.stop_reason === "pause_turn") {
          messages = [...messages, { role: "assistant", content: response.content }];
          continue;
        }
        // 🔴 The newest models can stop with an answer that does not match the list's shape. That answer is thrown away
        // whole, never read, and the same request is sent again (twice at most); then the next rung takes over.
        if (response.stop_reason === "schema_enforcement_failed") {
          if (++misses > 2) throw new Error("The answer did not match the list's shape, three times.");
          i--;
          continue;
        }
        break;
      }

      if (response && response.stop_reason === "refusal") {
        throw new Error("The research model declined this request. Try a different niche or wording.");
      }
      const block = ((response && response.content) || []).find((b) => b.type === "tool_use" && b.name === tool.name);
      if (!block) {
        const text = ((response && response.content) || []).filter((b) => b.type === "text").map((b) => b.text).join(" ").trim();
        throw new Error(`The model finished without returning structured results${text ? `: ${text.slice(0, 240)}` : "."}`);
      }

      if (!diag.rung) { diag.rung = attempt.label; diag.tried = errs.slice(); }
      return block.input;
    } catch (e) {
      const msg = `${attempt.label}: ${String((e && e.message) || e).slice(0, 300)}`;
      console.error("lead-scout attempt failed —", msg);
      errs.push(msg);
      // A refusal or an empty answer is about the CONTENT, not the request shape —
      // dropping parameters won't help, so don't burn the other rungs on it.
      if (/declined this request|without returning structured results/.test(String((e && e.message) || e))) throw e;
    }
  }
  throw new Error(errs.join(" | ") || "All research attempts failed.");
};

// ─── Sanitisation ────────────────────────────────────────────────────────────
// The schema guarantees the SHAPE; this guarantees the CONTENT is honest. Mostly it
// exists to stop two specific failure modes that would burn Bryson on a live call:
// a fabricated owner cell (usually the main line copied across) and a fabricated
// rating with no source.
const BLANK = /^(unknown|n\/a|na|none|null|not found|tbd|-|—|\s*)$/i;
const clean = (v) => { const s = String(v == null ? "" : v).trim(); return BLANK.test(s) ? "" : s; };
const digits = (v) => String(v || "").replace(/\D/g, "");
const list = (v, n) => (Array.isArray(v) ? v.map(clean).filter(Boolean).slice(0, n) : []);

// Last 10 digits — the comparison key for "is this the same number".
const phoneKey = (v) => { const d = digits(v); return d.length > 10 ? d.slice(-10) : d; };

// Verified provider records are added FIRST so they own the slot; the model's
// findings only fill numbers the providers didn't already supply.
const mergeContacts = (providerRows, aiRows, keyOf, cap) => {
  const out = [], seen = new Set();
  const add = (r) => {
    const k = keyOf(r);
    if (!k || seen.has(k)) return;
    seen.add(k); out.push(r);
  };
  providerRows.forEach(add); aiRows.forEach(add);
  return out.slice(0, cap);
};

const sanitize = (p, ctx) => {
  const { verified = {}, providerPhones = [], providerEmails = [], nicheGroup = "", kind = "service", providerSources = [], pitch = "ads", siteCheck = null } = ctx || {};
  const tri = (v) => (["yes", "likely", "no", "unknown"].includes(String(v)) ? String(v) : "unknown");
  // A tracking tag on their own site is real evidence, so it can upgrade an
  // "unknown" to "likely" — but it must never downgrade a confirmed sighting, and
  // absence of a tag can never produce a "no".
  const adsState = (aiVal, tagVal) => {
    const ai = tri(aiVal);
    if (ai === "yes" || ai === "no") return ai;
    return tagVal === "likely" ? "likely" : ai;
  };
  const conf = (v) => (["high", "medium", "low"].includes(String(v)) ? String(v) : "medium");

  // ── Contact block ────────────────────────────────────────────────────────
  const aiPhones = (Array.isArray(p.phones) ? p.phones : []).map((x) => ({
    number: clean(x && x.number),
    kind: ["main", "direct", "mobile", "secondary", "toll_free", "unknown"].includes(String(x && x.kind)) ? String(x.kind) : "unknown",
    whose: ["business", "owner", "unknown"].includes(String(x && x.whose)) ? String(x.whose) : "unknown",
    label: clean(x && x.label),
    source: clean(x && x.source) || "AI research",
    confidence: conf(x && x.confidence),
  })).filter((x) => phoneKey(x.number).length >= 7);

  const aiEmails = (Array.isArray(p.emails) ? p.emails : []).map((x) => ({
    address: clean(x && x.address).toLowerCase(),
    whose: ["business", "owner", "unknown"].includes(String(x && x.whose)) ? String(x.whose) : "unknown",
    source: clean(x && x.source) || "AI research",
    confidence: conf(x && x.confidence),
  })).filter((x) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x.address));

  const phones = mergeContacts(
    providerPhones.map((x) => ({ ...x, label: x.label || (x.whose === "owner" ? "owner" : "main office") })),
    aiPhones, (r) => phoneKey(r.number), 6);
  const emails = mergeContacts(providerEmails, aiEmails, (r) => r.address, 4);

  // The primary business line is what Bryson dials first, so it gets its own field.
  const businessPhone = (phones.find((x) => x.whose === "business" && x.kind === "main")
    || phones.find((x) => x.whose === "business")
    || phones.find((x) => x.whose === "unknown") || null);
  const bizKey = businessPhone ? phoneKey(businessPhone.number) : "";
  // A "direct owner line" identical to the switchboard is not a direct owner line —
  // this is the single most common way a record gets padded to look complete.
  const ownerPhoneRow = phones.find((x) => x.whose === "owner" && phoneKey(x.number) !== bizKey) || null;
  const businessEmail = emails.find((x) => x.whose === "business") || emails.find((x) => x.whose === "unknown") || null;
  const ownerEmailRow = emails.find((x) => x.whose === "owner") || null;

  // ── Verified provider values override the model everywhere they exist ────
  const pick = (v, ai) => (v !== undefined && v !== null && v !== "" ? v : ai);
  const ratingRaw = pick(verified.rating, clean(p.rating));
  const ratingNum = Number(ratingRaw);
  const rating = ratingRaw && !Number.isNaN(ratingNum) && ratingNum > 0 && ratingNum <= 5 ? String(ratingNum) : "";
  const employeesEstimate = Math.max(0, Math.round(Number(pick(verified.employeesEstimate, p.employees_estimate)) || 0));
  const revenueEstimate = pick(verified.revenueEstimate, clean(p.revenue_estimate));
  const websiteRaw = pick(verified.website, clean(p.website));

  const out = {
    name: clean(p.name),
    dba: clean(p.dba),
    city: pick(verified.city, clean(p.city)),
    state: pick(verified.state, clean(p.state)),
    postal: pick(verified.postal, clean(p.postal)),
    address: pick(verified.address, clean(p.address)),
    area_match: clean(p.area_match),
    website: normDomain(websiteRaw),
    websiteRaw,
    mapsUrl: verified.mapsUrl || "",

    phones, emails,
    phone: businessPhone ? businessPhone.number : "",
    phoneLabel: businessPhone ? businessPhone.label : "",
    phoneSource: businessPhone ? businessPhone.source : "",
    ownerPhone: ownerPhoneRow ? ownerPhoneRow.number : "",
    ownerPhoneKind: ownerPhoneRow ? ownerPhoneRow.kind : "",
    ownerPhoneSource: ownerPhoneRow ? ownerPhoneRow.source : "",
    email: businessEmail ? businessEmail.address : "",
    ownerEmail: ownerEmailRow ? ownerEmailRow.address : "",

    ownerName: pick(verified.ownerName, clean(p.owner_name)),
    ownerTitle: pick(verified.ownerTitle, clean(p.owner_title)),
    ownerLinkedin: verified.ownerLinkedin || "",
    companyLinkedin: verified.companyLinkedin || "",
    ownerSource: verified.ownerName ? "Apollo" : clean(p.owner_source),
    contactConfidence: ["high", "medium", "low", "none"].includes(String(p.contact_confidence)) ? String(p.contact_confidence) : "none",

    employees: clean(p.employees) || (employeesEstimate ? String(employeesEstimate) : ""),
    employeesEstimate,
    yearsInBusiness: clean(p.years_in_business) || (verified.founded ? `since ${verified.founded}` : ""),
    revenueEstimate,
    rating,
    reviewCount: Math.max(0, Math.round(Number(pick(verified.reviewCount, p.review_count)) || 0)),
    reviewSource: rating ? (verified.rating ? "Google" : clean(p.review_source)) : "",

    // Google's own ad record, when it answered, beats both the model and the website tags.
    googleAds: combineAdsState(adsState(p.google_ads), verified.adTech && verified.adTech.googleAds, verified.googleAdsRecord),
    googleAdsLastSeen: (verified.googleAdsRecord && verified.googleAdsRecord.lastShown) || "",
    googleAdsNote: (verified.googleAdsRecord && verified.googleAdsRecord.note) || "",
    googleAdsCheckedAt: verified.googleAdsRecord && verified.googleAdsRecord.state !== "unknown" ? new Date().toISOString() : "",
    metaAds: adsState(p.meta_ads, verified.adTech && verified.adTech.metaAds),
    adsEvidence: [clean(p.ads_evidence), (verified.adTech && verified.adTech.reachable && verified.adTech.evidence.length) ? `Site tags: ${verified.adTech.evidence.join("; ")}` : ""].filter(Boolean).join(" · "),
    adLibraryUrl: verified.adLibraryUrl || "",
    instagram: (verified.adTech && verified.adTech.instagram) || "",
    adTechNote: (verified.adTech && verified.adTech.note) || "",
    seoNote: clean(p.seo_note),
    // The free website check beats the model wherever it SAW something: no site is "none", a dead one is
    // "poor", and a real problem (no mobile layout, no padlock) cannot be called "decent".
    websiteQuality: (() => {
      const ai = ["none", "poor", "dated", "decent", "strong", "unknown"].includes(String(p.website_quality)) ? String(p.website_quality) : "unknown";
      if (siteCheck && siteCheck.state === "none") return "none";
      if (siteCheck && siteCheck.state === "broken") return "poor";
      if (siteCheck && siteCheck.state === "weak" && (siteCheck.problems || []).some((x) => x.strong) && ["decent", "strong", "unknown", "none"].includes(ai)) return "dated";
      return ai;
    })(),
    siteCheck: siteCheck || null,
    // Complete is stored as "both" (ads AND a website), the label Outreach already had for it (KB complete-plan).
    pitch: pitch === "website" ? "website" : pitch === "complete" ? "both" : "ads",
    services: list(p.services, 6),
    gaps: list(p.gaps, 4),

    verdict: clean(p.verdict),
    whyContact: list(p.why_contact, 4),
    whyNot: list(p.why_not, 3),
    bestHook: clean(p.best_hook),
    recommendedPackageId: clean(p.recommended_package_id).toLowerCase(),
    dataNotes: clean(p.data_notes),
    sources: list(p.sources, 6),
    verifiedBy: providerSources,
  };

  // ── The money math + the score, computed here rather than guessed ────────
  const aff = assessAffordability({ employeesEstimate: out.employeesEstimate, revenueEstimate: out.revenueEstimate, nicheGroup, kind, pitch });
  const scored = buildScore(p.score_factors, aff, pitch === "website" || pitch === "complete" ? { site: siteNeed(siteCheck) } : {});
  out.affordability = aff;
  out.scoreFactors = scored.factors;
  out.scoreSubtotal = scored.subtotal;
  out.scoreCappedFrom = scored.cappedFrom;
  out.capReason = scored.capReason;
  out.score = scored.score;
  out.tier = tierFor(scored.score).id;

  // Website mode recommends a website, never an ads package, and never the Signature one to a business
  // the math says can only carry the Standard.
  if (pitch === "website") {
    if (!["w-standard", "w-signature"].includes(out.recommendedPackageId)) out.recommendedPackageId = "w-standard";
    if (out.recommendedPackageId === "w-signature" && aff.known && aff.affordableId !== "w-signature") {
      out.packageDowngradedFrom = "w-signature";
      out.recommendedPackageId = "w-standard";
    }
  }
  // Never let him pitch above what the math says they can carry.
  else if (aff.known && aff.affordableId && out.recommendedPackageId) {
    const rec = PACKAGES.find((x) => x.id === out.recommendedPackageId);
    const afford = PACKAGES.find((x) => x.id === aff.affordableId);
    // By ad budget, not by the catalog's old minimum (there is none since 2026-11-07).
    if (rec && afford && (Number(rec.minBudget) || 0) > (Number(afford.minBudget) || 0)) {
      out.packageDowngradedFrom = rec.id;
      out.recommendedPackageId = afford.id;
    }
  }

  // How much of the "need to know" set actually came back — shown in the UI so a thin
  // record looks thin instead of quietly looking complete.
  const wanted = [out.ownerName, out.phone, out.website, out.employees, out.rating,
    out.googleAds !== "unknown" ? "y" : "", out.yearsInBusiness, out.ownerPhone || out.ownerEmail || out.email];
  out.completeness = Math.round((wanted.filter(Boolean).length / wanted.length) * 100);
  return out;
};

// ─── Small promise pool ──────────────────────────────────────────────────────
const pool = async (items, limit, worker) => {
  const out = new Array(items.length);
  let next = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (true) {
      const i = next++;
      if (i >= items.length) return;
      try { out[i] = await worker(items[i], i); }
      catch (e) { out[i] = { __error: String((e && e.message) || e) }; }
    }
  });
  await Promise.all(runners);
  return out;
};

// ─── The run ─────────────────────────────────────────────────────────────────
const doRun = async (supabase, id, input) => {
  const { niche, nicheGroup, nicheKind, areas, count, filters, notes } = input;
  const pitch = ["website", "complete"].includes(input.pitch) ? input.pitch : "ads";
  // Complete hunts for a weak website too, so it shares the free website check (only the money math and the brief differ).
  const website = pitch === "website" || pitch === "complete";
  const complete = pitch === "complete";
  const leadFee = getNicheLeadFee(niche);
  const setProgress = (progress) =>
    supabase.from("scout_runs").update({ progress, updated_at: new Date().toISOString() }).eq("id", id);

  // What Bryson already has, so we never hand him the same business twice.
  const { data: known } = await supabase
    .from("scout_prospects").select("dedupe_key, domain, name, city").limit(4000);
  const knownKeys = new Set((known || []).map((r) => r.dedupe_key).filter(Boolean));
  const knownDomains = new Set((known || []).map((r) => r.domain).filter(Boolean));
  const excludeNames = (known || [])
    .filter((r) => areaMatches({ city: r.city, area_match: "" }, areas))
    .map((r) => (r.city ? `${r.name} (${r.city})` : r.name));

  // ── Phase 1: discovery ─────────────────────────────────────────────────────
  const prov = providerStatus();
  const providerNotes = [];
  await setProgress({ stage: "searching", message: prov.places ? `Pulling ${niche} businesses from Google Places…` : `Searching for ${niche} businesses…`, found: 0, enriched: 0, total: 0 });

  let rawCandidates = [];
  let coverageNote = "";

  // Google Places first when it's configured: it returns real addresses and real
  // phone numbers, which makes both the area filter and the main business line
  // authoritative instead of a model's best guess.
  if (prov.places && (areas || []).length) {
    for (const area of areas) {
      const res = await placesSearch({ niche, area, maxResults: 20 });
      if (!res.ok) { if (!res.off) providerNotes.push(`Google Places failed for ${area}: ${res.error}`); continue; }
      res.results.forEach((r) => rawCandidates.push({ ...r, area_match: area, evidence: `Google Places listing (${r.category || niche})` }));
    }
    if (rawCandidates.length) coverageNote = `${rawCandidates.length} businesses pulled from Google Places across ${areas.length} area${areas.length === 1 ? "" : "s"}.`;
  }

  // AI discovery fills in when Places is off, can't be used (online brands have no
  // storefront to find), or came back thin. Website mode can call it a second time, below.
  let aiRan = false;
  const aiDiscover = async (n, already) => {
    aiRan = true;
    await setProgress({ stage: "searching", message: complete ? `Searching the web for ${niche} businesses that need their marketing handled…` : website ? `Searching the web for ${niche} businesses that need a website…` : `Searching the web for more ${niche} businesses…`, found: rawCandidates.length, enriched: 0, total: 0 });
    const discovery = await runToolCall({
      system: discoverySystem({ niche, nicheGroup, kind: nicheKind, areas, count: n, exclude: excludeNames.concat(already), filters, pitch }),
      userText: `Find up to ${n} ${niche} businesses${complete ? " with a good reputation but no website or a weak one" : website ? " that have no website or a weak one" : ""}${(areas || []).length ? ` in: ${areas.join(" | ")}` : " (online brands, any location)"}.${notes ? `\n\nExtra context from Bryson: ${notes}` : ""}\n\nSearch the web now, then call emit_candidates.`,
      tool: CANDIDATE_TOOL, maxUses: 14, maxTokens: 20000,
    });
    coverageNote = [coverageNote, clean(discovery.coverage_note)].filter(Boolean).join(" ");
    return Array.isArray(discovery.candidates) ? discovery.candidates : [];
  };
  if (rawCandidates.length < count) {
    (await aiDiscover(count - rawCandidates.length, rawCandidates.map((c) => `${c.name} (${c.city})`))).forEach((c) => rawCandidates.push(c));
  }

  // Dedupe + strict area enforcement happen HERE, in code, before we spend money
  // enriching anything.
  const stats = { found: rawCandidates.length, duplicates: 0, outOfArea: 0 };
  const seenThisRun = new Set();
  const accept = (list) => {
    const out = [];
    for (const c of list) {
      const name = clean(c.name);
      if (!name) continue;
      const cand = { name, city: clean(c.city), state: clean(c.state), postal: clean(c.postal), address: clean(c.address),
        area_match: clean(c.area_match), website: clean(c.website), phone: clean(c.phone),
        // The research said outright that they have no site. Kept apart from `website` so nothing downstream
        // mistakes the word "none" for an address (the ad lookups would spend a paid search on it).
        saidNone: /^none$/i.test(String(c.website || "").trim()),
        placeId: c.placeId || "", rating: c.rating || "", reviewCount: c.reviewCount || 0, mapsUrl: c.mapsUrl || "", source: c.source || "" };
      if (!areaMatches(cand, areas)) { stats.outOfArea++; continue; }
      const key = dedupeKeyFor(cand);
      const domain = normDomain(cand.website);
      if (!key || seenThisRun.has(key) || knownKeys.has(key) || (domain && knownDomains.has(domain))) { stats.duplicates++; continue; }
      seenThisRun.add(key);
      if (domain) knownDomains.add(domain);
      out.push(cand);
    }
    return out;
  };
  let candidates = accept(rawCandidates);

  // ── Website mode: check every website FIRST, for free ────────────────────
  // Reading a homepage costs nothing; researching a business costs real money. So a business whose
  // website already does the job is dropped here, before a cent is spent on it, and the rest are
  // researched worst website first. If that leaves too few, the web search runs (again) asking
  // specifically for businesses without a decent site.
  const checkSites = (list) => pool(list, 8, async (c) => {
    c.siteCheck = await checkWebsite(c.saidNone ? "none" : c.website, { from: c.source === "Google Places" ? "places" : "research" }).catch(() => null);
  });
  if (website) {
    const cap = Math.min(60, Math.max(20, count * 3));
    const first = candidates.slice(0, cap);
    await setProgress({ stage: "searching", message: `Checking ${first.length} websites (free) to find the ones that need replacing…`, found: first.length, enriched: 0, total: 0 });
    await checkSites(first);
    const needs = (c) => !c.siteCheck || c.siteCheck.state !== "ok";
    let needy = first.filter(needs);
    stats.siteChecked = first.length;
    stats.goodSite = first.length - needy.length;
    if (needy.length < count && !aiRan) {
      const extra = await aiDiscover(count - needy.length, rawCandidates.map((c) => `${clean(c.name)} (${clean(c.city)})`));
      stats.found += extra.length;
      const more = accept(extra);
      await checkSites(more);
      const moreNeedy = more.filter(needs);
      stats.siteChecked += more.length;
      stats.goodSite += more.length - moreNeedy.length;
      needy = needy.concat(moreNeedy);
    }
    candidates = needy.sort((a, b) => siteRank(a.siteCheck) - siteRank(b.siteCheck));
  }

  // "How many to find" is a promise, not a suggestion. Google Places returns up to 20
  // per area, so without this trim a 6-count run over one area researched 16
  // businesses — roughly 3x the time and 3x the spend Bryson asked for, and close to
  // the 15-minute background-function ceiling.
  if (candidates.length > count) { stats.trimmed = candidates.length - count; candidates.length = count; }

  if (!candidates.length) {
    return {
      prospects: [], stats, coverageNote, providers: prov, providerNotes, pitch,
      message: website && stats.goodSite
        ? `Checked ${stats.siteChecked} websites and every one already does the job, so nothing was researched or charged. Try another area or niche.`
        : stats.found
        ? `Found ${stats.found} businesses but none were new and inside your areas (${stats.duplicates} already on your list, ${stats.outOfArea} outside the areas). Try different areas or a wider niche.`
        : "No businesses matched. Try a broader niche or a larger area.",
    };
  }

  // ── Phase 1.5: verified provider data ──────────────────────────────────────
  // Apollo gives the decision-maker + headcount + revenue; Places already gave the
  // real phone and address. This runs BEFORE the AI so the model is handed facts to
  // build on instead of numbers to guess at.
  // Runs unconditionally: ad-tech detection only needs their public homepage, so it
  // works with no API keys at all.
  await setProgress({ stage: "enriching", message: `Checking contact data and ad tracking for ${candidates.length} businesses…`, found: candidates.length, enriched: 0, total: candidates.length });
  // The website check rides along here in ads mode too: it is free, and it turns "website: dated" from
  // the model's opinion into the specific things Bryson can see for himself.
  const enrichments = await pool(candidates, 4, async (c) => {
    const [e, sc] = await Promise.all([
      enrichFromProviders(c),
      c.siteCheck !== undefined ? Promise.resolve(c.siteCheck) : checkWebsite(c.saidNone ? "none" : c.website, { from: c.source === "Google Places" ? "places" : "research" }).catch(() => null),
    ]);
    c.siteCheck = sc;
    return e;
  });
  candidates.forEach((c, i) => {
    const e = enrichments[i];
    c.provider = (e && !e.__error) ? e : { phones: [], emails: [], sources: [], verified: {}, notes: [] };
  });
  // Roll the per-prospect provider notes up into a few distinct lines on the run, so
  // a bad Apollo key or an empty credit balance announces itself instead of just
  // producing blank owner fields.
  if (prov.apollo) {
    const seen = new Set();
    candidates.forEach((c) => (c.provider.notes || []).forEach((n) => {
      const generic = n.replace(/for .*$/, "").trim();
      if (/failed|threw|credits|paid plan/i.test(n) && !seen.has(generic)) { seen.add(generic); providerNotes.push(n); }
    }));
    const withOwner = candidates.filter((c) => c.provider.verified && c.provider.verified.ownerName).length;
    providerNotes.push(`Apollo matched a named decision-maker for ${withOwner} of ${candidates.length} businesses.`);
  }

  // ── Phase 2: AI enrichment, in small batches ───────────────────────────────
  const batches = [];
  for (let i = 0; i < candidates.length; i += BATCH_SIZE) batches.push(candidates.slice(i, i + BATCH_SIZE));

  await setProgress({ stage: "enriching", message: `Found ${candidates.length} new businesses — researching each one…`, found: candidates.length, enriched: 0, total: candidates.length });

  // What the free website check saw, in one line, for the model to treat as fact.
  const siteLine = (sc) => {
    if (!sc) return "";
    if (sc.state === "none" || sc.state === "broken") return `WEBSITE CHECK (BoldLine read it): ${sc.reason}`;
    if (sc.state === "weak") return `WEBSITE CHECK (BoldLine read their homepage): ${(sc.problems || []).map((x) => x.label).join("; ")}`;
    if (sc.state === "ok") return "WEBSITE CHECK (BoldLine read their homepage): it works on phones, has a padlock and nothing is obviously out of date";
    return sc.note ? `WEBSITE CHECK: ${sc.note}` : "";
  };
  // What the providers already proved, handed to the model as ground truth.
  const verifiedBlock = (c) => {
    const v = (c.provider && c.provider.verified) || {};
    const rows = [
      c.phone ? `main phone ${c.phone}` : "",
      v.address ? `address ${v.address}` : "",
      v.ownerName ? `owner ${v.ownerName}${v.ownerTitle ? `, ${v.ownerTitle}` : ""}` : "",
      v.employeesEstimate ? `~${v.employeesEstimate} employees` : "",
      v.revenueEstimate ? `revenue ${v.revenueEstimate}` : "",
      v.rating ? `${v.rating}★ from ${v.reviewCount || "?"} reviews` : "",
      v.founded ? `founded ${v.founded}` : "",
      v.adTech && v.adTech.reachable && v.adTech.evidence.length
        ? `AD TECH on their website: ${v.adTech.evidence.join("; ")} (a tag means they are SET UP to advertise = "likely", not proof of a live campaign)`
        : v.adTech && !v.adTech.reachable ? `website could not be fetched (${v.adTech.note}) — no ad-tech read` : "",
      v.googleAdsRecord && v.googleAdsRecord.state !== "unknown"
        ? `GOOGLE'S OWN AD RECORD: ${v.googleAdsRecord.note} (this is authoritative: google_ads must be "${v.googleAdsRecord.state}")` : "",
      (c.provider.phones || []).filter((p) => p.whose === "owner").map((p) => `owner ${p.kind} ${p.number}`).join(", "),
      (c.provider.emails || []).map((e) => `${e.whose} email ${e.address}`).join(", "),
      siteLine(c.siteCheck),
    ].filter(Boolean);
    return rows.length ? `\n   VERIFIED FACTS (${(c.provider.sources || []).join(" + ") || "provider"}) — treat as ground truth: ${rows.join("; ")}` : "";
  };

  // Persist as each batch lands rather than all at once at the end. A run that hits
  // the 15-minute ceiling used to lose everything; now the batches that finished are
  // already in the call list.
  const save = async (rows) => {
    if (!rows.length) return;
    const { error } = await supabase.from("scout_prospects").upsert(rows, { onConflict: "dedupe_key", ignoreDuplicates: true });
    if (error) throw new Error(error.message);
  };

  const prospects = [];
  const errors = [];
  let doneCount = 0, startedCount = 0;

  await pool(batches, CONCURRENCY, async (batch) => {
    // Report on batch START too — with 3 calls in flight and minutes per call, a bar
    // that only moves on completion looks frozen.
    startedCount += batch.length;
    await setProgress({ stage: "enriching", message: `Researching ${Math.min(startedCount, candidates.length)} of ${candidates.length} businesses…`, found: candidates.length, enriched: doneCount, total: candidates.length });

    const userText = `Research these ${batch.length} businesses and return one record each, in this order:\n\n${batch
      .map((c, i) => `${i + 1}. ${c.name} — ${[c.city, c.state].filter(Boolean).join(", ")}${c.website ? ` — ${c.website}` : ""}${c.phone ? ` — ${c.phone}` : ""}\n   (found in requested area: ${c.area_match || c.city})${verifiedBlock(c)}`)
      .join("\n")}\n\nSearch the web for each one now, then call emit_prospects.`;

    const out = await runToolCall({
      system: enrichSystem({ niche, kind: nicheKind, leadFee, areas, pitch }),
      userText,
      tool: PROSPECT_TOOL,
      maxUses: 5 * batch.length,
      maxTokens: 32000,
    });

    const rows = [];
    const outList = Array.isArray(out.prospects) ? out.prospects : [];
    // The research sometimes finds a website the listing never linked. Check THAT one too, rather than
    // telling Bryson they have none. Anything it says is "broken" is ignored, because an address only the
    // research came up with may be the wrong one, and the listing's word stands.
    const checks = await Promise.all(outList.map(async (raw, i) => {
      const c = batch[i] || {}, sc = c.siteCheck || null;
      const found = normDomain(clean(raw && raw.website)), had = normDomain(c.website);
      if (!found || had || (sc && !["none", "unknown"].includes(sc.state))) return sc;
      const again = await checkWebsite(raw.website, { from: "research", listingMissing: c.source === "Google Places" }).catch(() => null);
      return again && again.state !== "broken" && !(again.state === "unknown" && sc && sc.state === "none") ? again : sc;
    }));
    outList.forEach((raw, i) => {
      const fallback = batch[i] || {};
      const fp = fallback.provider || { phones: [], emails: [], sources: [], verified: {} };
      const p = sanitize(
        { ...raw, name: clean(raw.name) || fallback.name, city: clean(raw.city) || fallback.city },
        { verified: fp.verified, providerPhones: fp.phones, providerEmails: fp.emails, providerSources: fp.sources, nicheGroup, kind: nicheKind, pitch, siteCheck: checks[i] || null });
      if (!p.name) return;
      // Re-check the area after enrichment — the deep research often corrects the city.
      if (!areaMatches({ city: p.city, state: p.state, postal: p.postal, area_match: p.area_match }, areas)) { stats.outOfArea++; return; }
      const key = dedupeKeyFor(p);
      if (!key || knownKeys.has(key)) { stats.duplicates++; return; }
      knownKeys.add(key);
      prospects.push({ key, data: p });
      rows.push({
        run_id: id, dedupe_key: key, name: p.name, domain: p.website || null, niche,
        area: p.area_match || [p.city, p.state].filter(Boolean).join(", "),
        score: p.score, tier: p.tier, status: "new", data: p, updated_at: new Date().toISOString(),
      });
    });

    // onConflict on the unique dedupe_key means a race or a re-run can never create a
    // second copy of a business — the insert is simply skipped.
    await save(rows);

    doneCount += batch.length;
    await setProgress({ stage: "enriching", message: `Researched ${Math.min(doneCount, candidates.length)} of ${candidates.length} — ${prospects.length} saved so far…`, found: candidates.length, enriched: Math.min(doneCount, candidates.length), total: candidates.length });
  }).then((rs) => (rs || []).forEach((r) => { if (r && r.__error) errors.push(r.__error); }));

  prospects.sort((a, b) => b.data.score - a.data.score);

  return {
    // 🔴 THE DEDUPE KEY TRAVELS WITH EACH RESULT, and dropping it was a real bug. The results
    // screen renders these straight from the run, so without a way back to the saved row it
    // invented ids like "new-0" — and then Delete and the status dropdown both silently did
    // nothing, because no row has that id. These rows ARE already saved: every batch is written
    // to `scout_prospects` as it lands. The key is how the screen addresses them.
    prospects: prospects.map((p) => ({ ...p.data, dedupeKey: p.key })),
    stats: { ...stats, kept: prospects.length },
    coverageNote, providers: prov, providerNotes, pitch,
    errors: errors.slice(0, 3),
    engine: diag.rung || "",
    // A run that researched businesses and produced nothing is either a genuine
    // no-match or a broken research step. Say which — the first version reported
    // both as "everything was a duplicate", which sent us hunting in the wrong place.
    message: prospects.length
      ? `${prospects.length} new ${website ? "website " : ""}prospect${prospects.length === 1 ? "" : "s"} added to your list.${website && stats.goodSite ? ` ${stats.goodSite} already had a website that does the job, so they were skipped before any research was paid for.` : ""}${stats.trimmed ? ` (${stats.trimmed} more were found — raise "how many to find" to research them too.)` : ""}`
      : errors.length
        ? `The research step failed on every batch, so nothing could be saved. ${errors[0]}`
        : "Everything found was either already on your list or outside your areas.",
  };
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
  const niche = String(body.niche || "").trim();
  if (!id || !niche) return json({ ok: false, error: "id and niche are required" }, 400);

  const areas = Array.isArray(body.areas)
    ? [...new Set(body.areas.map((a) => String(a || "").trim()).filter(Boolean))].slice(0, 12)
    : [];
  const input = {
    niche,
    nicheGroup: String(body.nicheGroup || "").trim(),
    nicheKind: body.nicheKind === "ecom" ? "ecom" : "service",
    areas,
    count: Math.max(3, Math.min(MAX_COUNT, Math.round(Number(body.count) || 12))),
    notes: String(body.notes || "").trim().slice(0, 800),
    pitch: ["website", "complete"].includes(body.pitch) ? body.pitch : "ads",
    filters: {
      websiteState: ["any", "has", "none"].includes(body.filters && body.filters.websiteState) ? body.filters.websiteState : "any",
      adsState: ["any", "running", "not"].includes(body.filters && body.filters.adsState) ? body.filters.adsState : "any",
      minEmployees: Math.max(0, Math.min(500, Math.round(Number(body.filters && body.filters.minEmployees) || 0))),
    },
  };

  // Fail fast if the tables aren't there. Without this check the run would go on to
  // spend several minutes of API budget researching businesses it can never save.
  const { error: initErr } = await supabase.from("scout_runs").upsert({
    id, status: "running", niche: input.niche, niche_group: input.nicheGroup,
    areas: input.areas, options: { count: input.count, filters: input.filters, nicheKind: input.nicheKind, notes: input.notes, pitch: input.pitch },
    progress: { stage: "starting", message: "Starting the search…" },
    result: null, error: null, updated_at: new Date().toISOString(),
  });
  if (initErr) {
    console.error("lead-scout could not write scout_runs:", initErr.message);
    return json({ ok: false, error: initErr.message }, 500);
  }

  try {
    const result = await doRun(supabase, id, input);
    await supabase.from("scout_runs").update({
      status: "done", result,
      progress: { stage: "done", message: result.message, found: result.stats.found, enriched: result.stats.kept || 0, total: result.stats.found },
      updated_at: new Date().toISOString(),
    }).eq("id", id);
    return json({ ok: true, id });
  } catch (e) {
    const msg = String((e && e.message) || e);
    console.error("lead-scout failed:", msg);
    await supabase.from("scout_runs").update({ status: "error", error: msg, updated_at: new Date().toISOString() }).eq("id", id);
    return json({ ok: false, error: msg }, 500);
  }
};
