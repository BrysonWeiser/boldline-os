// ─── WHAT'S ALREADY ONLINE, FILLED IN FOR HIM ────────────────────────────────
//
// Bryson, 2026-12-07 (on Springbok Wellness's "What we need from them" list): "for the website clients ... I want
// everything we can take from what's already online such as hours reviews etc to be taken already with an easy
// ability for me to be able to edit them".
//
// Two public sources, read only:
//   - their Google listing (Places): hours, phone, address, star rating, up to five recent reviews, the listing link
//     and the "leave a review" link.
//   - their current website, read by the AI: the services (and prices where the site shows them).
//
// 🔴 It only FILLS GAPS. Anything Bryson or the client already typed wins and is never overwritten; reviews are added
// alongside the ones already there, never in place of them. The server only looks things up and hands back a patch;
// the OS applies it to its own copy and saves, exactly as if he had typed it, so nothing here can race an open
// screen. Everything lands in the fields he already edits (Edit the website: hours, reviews, Google link; the
// services list), and the "What we need from them" card shows what came from where. KB online-facts.
//
// House rules: no dashes in anything shown (Google writes hours as "9:00 AM – 5:00 PM"), reviews credited to the
// reviewer by first name and initial, and only 4 and 5 star reviews with real words are used on the site.

import Anthropic from "@anthropic-ai/sdk";
import { fetchText } from "./brand-scrape.mjs";

const s = (v) => String(v == null ? "" : v).trim();
const digits = (v) => s(v).replace(/\D/g, "").slice(-10);
const dashless = (t) => s(t).replace(/\s*[‒–—―]\s*/g, ", ").replace(/ ,/g, ",");

// ── Hours ────────────────────────────────────────────────────────────────────
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const t12 = (t, ampm) => {
  const m = /^(\d{1,2})(?::(\d{2}))?\s*([AP]M)?$/i.exec(s(t));
  if (!m) return { text: s(t).toLowerCase(), ampm };
  const ap = (m[3] || ampm || "").toLowerCase();
  return { text: `${+m[1]}${m[2] && m[2] !== "00" ? ":" + m[2] : ""}${ap}`, ampm: ap };
};
// "9:00 AM – 12:00 PM, 3:00 – 6:00 PM" -> "9am to 12pm and 3pm to 6pm"
const rangeText = (rest) => {
  const r = s(rest).replace(/[   ]/g, " ");
  if (/closed/i.test(r)) return "closed";
  if (/24 hours/i.test(r)) return "open 24 hours";
  return r.split(/\s*,\s*/).map((part) => {
    const [a, b] = part.split(/\s*[‒–—―-]\s*/);
    if (!b) return t12(a).text;
    const end = t12(b);                         // "3:00 – 6:00 PM": the start takes the end's AM or PM
    return `${t12(a, end.ampm).text} to ${end.text}`;
  }).join(" and ");
};
const dayList = (idx) => {
  const runs = []; let cur = [idx[0]];
  for (let k = 1; k < idx.length; k++) { if (idx[k] === cur[cur.length - 1] + 1) cur.push(idx[k]); else { runs.push(cur); cur = [idx[k]]; } }
  runs.push(cur);
  const parts = runs.flatMap((r) => (r.length >= 3 ? [`${SHORT[r[0]]} to ${SHORT[r[r.length - 1]]}`] : r.map((i) => SHORT[i])));
  return parts.join(", ");
};
// Google's seven lines, as one short line a person would write: "Mon to Fri 9am to 5pm; Sat and Sun closed".
export function hoursText(weekdayDescriptions) {
  const byDay = new Array(7).fill("");
  for (const line of weekdayDescriptions || []) {
    const m = /^\s*([A-Za-z]+)\s*:\s*(.+)$/.exec(s(line));
    const i = m ? DAYS.findIndex((d) => d.toLowerCase() === m[1].toLowerCase()) : -1;
    if (i >= 0) byDay[i] = rangeText(m[2]);
  }
  if (byDay.every((x) => !x)) return "";
  const groups = [];
  byDay.forEach((v, i) => { if (!v) return; const g = groups.find((x) => x.v === v); if (g) g.days.push(i); else groups.push({ v, days: [i] }); });
  return groups.map((g) => `${dayList(g.days)} ${g.v}`).join("; ").slice(0, 300);
}

// ── Reviews ──────────────────────────────────────────────────────────────────
const cap = (w) => (w ? w[0].toUpperCase() + w.slice(1) : "");
const shortName = (n) => { const p = s(n).split(/\s+/).filter(Boolean); return p.length > 1 ? `${cap(p[0])} ${p[p.length - 1][0].toUpperCase()}.` : cap(p[0] || ""); };
export function reviewsFrom(places) {
  return (places || []).map((r) => ({
    name: shortName(r && r.authorAttribution && r.authorAttribution.displayName),
    text: dashless(((r && (r.originalText || r.text)) || {}).text).replace(/\s*\n+\s*/g, " ").slice(0, 600),
    stars: Math.round(Number(r && r.rating) || 0),
    source: "Google",
  })).filter((r) => r.name && r.stars >= 4 && r.text.length >= 20);
}

// The same reviews with the day each was posted, for a website set to show the most recent (KB website-reviews-mode).
export const datedReviewsFrom = (places) => (places || []).map((r) => ({ r, d: reviewsFrom([r])[0] })).filter((x) => x.d).map((x) => ({ ...x.d, at: s(x.r.publishTime) }));

// ── Their Google listing ─────────────────────────────────────────────────────
const KEY = () => s(process.env.GOOGLE_PLACES_API_KEY);
const DETAIL_FIELDS = "id,displayName,formattedAddress,nationalPhoneNumber,websiteUri,regularOpeningHours.weekdayDescriptions,rating,userRatingCount,reviews,googleMapsUri,businessStatus";
const hostOf = (u) => { try { return new URL(/^https?:\/\//i.test(s(u)) ? s(u) : "https://" + s(u)).hostname.replace(/^www\./, ""); } catch { return ""; } };
const words = (t) => s(t).toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((w) => w.length > 2 && !["llc", "inc", "the", "and", "co"].includes(w));

// Which result is THEIR business: same phone, else same website, else a name that clearly matches. Never a guess.
export function pickPlace(places, cl) {
  const list = places || [];
  const phone = digits(cl && (cl.businessPhone || cl.phone));
  const site = hostOf(cl && ((cl.brand && cl.brand.website) || cl.websiteUrl || cl.website_url));
  const byPhone = phone.length === 10 && list.find((p) => digits(p.nationalPhoneNumber) === phone);
  if (byPhone) return byPhone;
  const bySite = site && list.find((p) => hostOf(p.websiteUri) === site);
  if (bySite) return bySite;
  const want = words(cl && cl.name);
  return list.find((p) => { const got = words(p.displayName && p.displayName.text); return want.length && want.filter((w) => got.includes(w)).length >= Math.min(2, want.length); }) || null;
}

async function placesJSON(url, init, fetchImpl, ms = 12000) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms);
  try { const r = await fetchImpl(url, { ...init, signal: ctl.signal }); return r.ok ? await r.json() : null; }
  catch { return null; } finally { clearTimeout(t); }
}

export async function googleListing(cl, { fetchImpl = fetch, key = KEY() } = {}) {
  if (!key) return { ok: false, why: "Google lookups aren't switched on (no Places key)." };
  const where = s(cl && (cl.businessAddress || (cl.campaignSetup || {}).serviceArea));
  const q = `${s(cl && cl.name)} ${where}`.trim();
  if (!s(cl && cl.name)) return { ok: false, why: "No business name to look up." };
  const found = await placesJSON("https://places.googleapis.com/v1/places:searchText", { method: "POST",
    headers: { "content-type": "application/json", "X-Goog-Api-Key": key, "X-Goog-FieldMask": "places.id,places.displayName,places.formattedAddress,places.nationalPhoneNumber,places.websiteUri" },
    body: JSON.stringify({ textQuery: q, maxResultCount: 5, languageCode: "en" }) }, fetchImpl);
  const hit = pickPlace((found && found.places) || [], cl);
  if (!hit) return { ok: false, why: "Couldn't find their Google listing by name, phone or website." };
  const d = await placesJSON(`https://places.googleapis.com/v1/places/${encodeURIComponent(hit.id)}?languageCode=en`, { headers: { "X-Goog-Api-Key": key, "X-Goog-FieldMask": DETAIL_FIELDS } }, fetchImpl);
  if (!d) return { ok: false, why: "Found their listing but Google didn't send the details. Try again in a minute." };
  return { ok: true, place: {
    id: d.id || hit.id, name: s(d.displayName && d.displayName.text), address: s(d.formattedAddress), phone: s(d.nationalPhoneNumber), website: s(d.websiteUri),
    rating: typeof d.rating === "number" ? d.rating : null, count: Number(d.userRatingCount || 0), mapsUrl: /^https:\/\//.test(s(d.googleMapsUri)) ? s(d.googleMapsUri) : "",
    writeUrl: `https://search.google.com/local/writereview?placeid=${encodeURIComponent(d.id || hit.id)}`,
  }, hours: hoursText(d.regularOpeningHours && d.regularOpeningHours.weekdayDescriptions), reviews: reviewsFrom(d.reviews), dated: datedReviewsFrom(d.reviews) };
}

// ── Their current website: the services, read by the AI ──────────────────────
const pageText = (html) => s(html).replace(/<(script|style|noscript|svg)[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").slice(0, 14000);
export const SERVICES_PROMPT = `Below is the text of a business's own website. List the services it offers, exactly as the site names them, with the price only when the site shows one. Don't invent anything and don't add services the page doesn't mention. Reply with JSON only, like {"services":[{"name":"Full detail","price":"from $199"}]}. Use an empty price when there isn't one. Never use a dash in what you write. If the page lists no services, reply {"services":[]}.`;
export function parseServices(text) {
  try {
    const j = JSON.parse(s(text).replace(/^```(json)?|```$/g, "").trim());
    return (j.services || []).map((x) => ({ name: dashless(x && x.name).slice(0, 80), price: dashless(x && x.price).slice(0, 60) })).filter((x) => x.name).slice(0, 20);
  } catch { return []; }
}
export const servicesText = (list) => (list || []).map((x) => (x.price ? `${x.name}, ${x.price}` : x.name)).join("\n");
export async function websiteServices(url, { fetchImpl = fetch, anthropic } = {}) {
  if (!s(url)) return [];
  const home = await fetchText(/^https?:\/\//i.test(url) ? url : "https://" + url, { fetchImpl });
  if (!home) return [];
  // Their services page too, when the home page links to one on the same site.
  let more = "";
  const link = (home.text.match(/href="([^"#]*(service|treatment|price|menu)[^"#]*)"/i) || [])[1];
  if (link) { try { const u = new URL(link, home.url); if (hostOf(u.href) === hostOf(home.url)) { const p = await fetchText(u.href, { fetchImpl }); if (p) more = pageText(p.text); } } catch {} }
  const ai = anthropic || new Anthropic();
  for (const model of ["claude-sonnet-5-5", "claude-sonnet-5"]) {
    try {
      const msg = await ai.messages.create({ model, max_tokens: 1200, messages: [{ role: "user", content: `${SERVICES_PROMPT}\n\nHOME PAGE:\n${pageText(home.text)}\n\n${more ? `SERVICES PAGE:\n${more}` : ""}` }] });
      return parseServices((msg.content || []).filter((c) => c.type === "text").map((c) => c.text).join(""));
    } catch {}
  }
  return [];
}

// ── All of it ────────────────────────────────────────────────────────────────
export async function lookupOnline(cl, deps = {}) {
  const g = await googleListing(cl, deps);
  const site = s((cl && cl.brand && cl.brand.website) || (g.ok && g.place.website));
  const services = s(cl && cl.services) ? [] : await websiteServices(site, deps).catch(() => []);
  return { google: g, services, site };
}

// What to put on the record: only the gaps. `facts` is lookupOnline's answer. Returns { patch, filled }, where patch is
// merged over the client by the OS (website merged one level deeper).
export function onlinePatch(cl, facts, at = new Date().toISOString()) {
  const c = cl || {}, w = c.website || {}, g = (facts && facts.google) || {}, p = g.place || {};
  const patch = {}, website = {}, filled = [];
  if (g.ok) {
    if (g.hours && !s(w.hours)) { website.hours = g.hours; filled.push("hours"); }
    const have = w.reviews || [];
    const seen = new Set(have.map((r) => `${s(r && r.name).toLowerCase()}|${s(r && r.text).slice(0, 40).toLowerCase()}`));
    const add = (g.reviews || []).filter((r) => !seen.has(`${r.name.toLowerCase()}|${r.text.slice(0, 40).toLowerCase()}`));
    if (add.length && have.length < 12) { website.reviews = [...have, ...add].slice(0, 12); filled.push(`${Math.min(add.length, 12 - have.length)} Google review${add.length === 1 ? "" : "s"}`); }
    if (p.mapsUrl && !s(w.googleListingUrl)) { website.googleListingUrl = p.mapsUrl; filled.push("Google listing link"); }
    if (p.writeUrl && !s(c.googleReviewUrl)) { patch.googleReviewUrl = p.writeUrl; filled.push("leave a review link"); }
    if (p.phone && !s(c.businessPhone)) { patch.businessPhone = p.phone; filled.push("phone"); }
    if (p.address && !s(c.businessAddress)) { patch.businessAddress = p.address; filled.push("address"); }
  }
  if ((facts && facts.services || []).length && !s(c.services)) { patch.services = servicesText(facts.services); filled.push(`${facts.services.length} service${facts.services.length === 1 ? "" : "s"} from their website`); }
  if (Object.keys(website).length) patch.website = website;
  patch.onlineFacts = { at, found: !!g.ok, why: g.ok ? "" : s(g.why), placeId: s(p.id), name: s(p.name), rating: p.rating == null ? null : p.rating, count: p.count || 0,
    mapsUrl: s(p.mapsUrl), site: s(facts && facts.site), filled };
  return { patch, filled };
}
