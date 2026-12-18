// A website set to show the MOST RECENT reviews (website.reviewMode "recent", Bryson 2026-12-17: "they continuously update
// to the most recent ones"). Every morning the server reads their newest Google reviews and keeps them on the record at
// cl.googleReviews = { list: [{ name, text, stars, at }], at, source } (server-owned: OS saves never overwrite it).
//   1. Their Google profile, when it is linked to the OS (the same read the review-reply bot does): every review, newest first.
//   2. Otherwise Google's public listing (the Places key "Look now" already uses): up to five at a time, so the list is
//      ADDED to day by day rather than replaced, and the newest twelve are kept.
// Only 4 and 5 star reviews with real words go on a website, the same rule every other review path follows. A refresh that
// finds nothing never empties a list that had reviews. KB website-reviews-mode.
import { reviewKey, tidyReview } from "./review-format.mjs";

export const RECENT_MAX = 12;
const shortName = (n) => { const p = String(n || "").trim().split(/\s+/).filter(Boolean); if (!p.length || /^a customer$/i.test(String(n).trim())) return ""; const c = (w) => w[0].toUpperCase() + w.slice(1); return p.length > 1 ? `${c(p[0])} ${p[p.length - 1][0].toUpperCase()}.` : c(p[0]); };

// Their Google profile's reviews (gbp.mjs listReviews) in the website's shape.
export const fromProfile = (reviews) => (reviews || []).map((r) => ({ name: shortName(r && r.reviewer), text: String((r && r.comment) || "").replace(/\s*\n+\s*/g, " ").trim().slice(0, 600), stars: Number(r && r.stars) || 0, at: String((r && r.at) || "") }));

export function mergeRecent(prev, fresh, max = RECENT_MAX) {
  const keep = (r) => r && Number(r.stars) >= 4 && String(r.text || "").trim().length >= 20;
  const byKey = new Map();
  for (const r of [...(fresh || []), ...(prev || [])].filter(keep)) {
    const t = tidyReview(r.text, r.name), k = reviewKey(t.text);
    if (!k || byKey.has(k)) continue;
    byKey.set(k, { name: t.name || "", text: t.text, stars: Math.round(Number(r.stars)), at: String(r.at || "") });
  }
  return [...byKey.values()].sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, max);
}

// Read the newest reviews for one business. deps: { profile: async (cl) => reviews|null, listing: async (cl) => dated|null }.
export async function refreshRecent(cl, deps, now = Date.now()) {
  const prev = (cl && cl.googleReviews && Array.isArray(cl.googleReviews.list)) ? cl.googleReviews.list : [];
  let fresh = null, source = "";
  if (cl && cl.gbp && cl.gbp.location && deps.profile) { try { const r = await deps.profile(cl); if (r) { fresh = fromProfile(r); source = "profile"; } } catch (e) { /* fall through to the listing */ } }
  if (!fresh && deps.listing) { try { const r = await deps.listing(cl); if (r) { fresh = r; source = "listing"; } } catch (e) { /* nothing new today */ } }
  if (!fresh) return { changed: false, googleReviews: cl && cl.googleReviews, found: 0, why: "Couldn't reach Google just now." };
  const list = mergeRecent(prev, fresh);
  const changed = JSON.stringify(list) !== JSON.stringify(prev);
  return { changed, found: list.length, googleReviews: { list, at: new Date(now).toISOString(), source } };
}
