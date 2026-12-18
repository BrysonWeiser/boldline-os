// Every review on a website or landing page in the same clean shape: the customer's words, then their name on its own
// line (Bryson, 2026-11-30, comparing two cards: "make sure for reviews for websites and landing pages it's always a
// clean format like the Susie one and not the other one"). KB review-format.
//
// The bad card was a review pasted with its name glued on ("...truly understands healing.-Anthony N.") and a long dash
// in the middle ("caring—highly recommend"). Neither parser caught a name with no space before the dash, so the name
// sat inside the quote and the card had no name line. This runs at render time, so every review already saved is
// tidied too, and the customer's words themselves are never changed beyond punctuation.

// REVIEW-FORMAT-MIRROR-START
// A name, not the end of a sentence: short, at most five words, and every word starts with a capital or is an initial
// ("Anthony N.", "Mary-Jo K.", "The Garcia Family"). "Highly recommend" and "and the price was fair" are not names.
function looksLikeName(s) {
  const t = String(s || "").trim();
  if (!t || t.length > 40 || /[!?,;:]$/.test(t) || /\.\s+[a-z]/.test(t)) return false;
  const words = t.split(/\s+/);
  return words.length <= 5 && words.every((w) => /^[A-Z0-9(]/.test(w));
}

const sameName = (a, b) => {
  const f = (s) => String(s || "").toLowerCase().replace(/[^a-z ]/g, "").trim();
  const x = f(a), y = f(b);
  return !!x && !!y && (x === y || x.split(" ")[0] === y.split(" ")[0]);
};

// Returns { text, name }. `name` is the name stored with the review (websites keep it separately); landing pages pass "".
function tidyReview(text, name = "") {
  let q = String(text == null ? "" : text).replace(/\s+/g, " ").trim().replace(/^[-–—~\s]+/, "");
  let who = String(name == null ? "" : name).replace(/\s+/g, " ").trim().replace(/^[-–—~\s]+/, "");

  // A name glued to the end: after sentence-ending punctuation ("healing.-Anthony N.") or after a spaced dash
  // ("great work - Anthony N."). The LAST such dash wins, so a dash inside the quote is left alone.
  const tail = q.match(/^(.*[.!?"”'’)])\s*[-–—~]+\s*([^–—~]+)$/) || q.match(/^(.*\S)\s+[-–—~]+\s*([^–—~]+)$/);
  if (tail && looksLikeName(tail[2])) {
    const glued = tail[2].trim();
    if (!who) { who = glued; q = tail[1]; }
    else if (sameName(glued, who)) q = tail[1];
  }

  q = q.trim()
    .replace(/(\d)\s*[–—]\s*(\d)/g, "$1 to $2")          // "3–4 visits" reads as "3 to 4 visits"
    .replace(/([.!?])\s*[—–]\s*/g, "$1 ").replace(/([.!?])\s+-\s+/g, "$1 ")   // a dash after a full stop is just a gap
    .replace(/\s*[—–]\s*/g, ", ")                         // house rule: no long dashes anywhere a visitor reads
    .replace(/\s+-\s+/g, ", ")                            // a spaced hyphen used as a dash
    .replace(/,\s*([,.!?])/g, "$1").replace(/\s+([,.!?])/g, "$1")
    .replace(/^["'“”‘’]+|["'“”‘’]+$/g, "")
    .replace(/[,\s]+$/, "")
    .trim();
  who = who.replace(/^["'“”]+|["'“”]+$/g, "").replace(/[—–]/g, "-").trim();
  return { text: q, name: who };
}

// One typed line ("quote - Name", "quote — Name", "quote | Name", or just the quote) as { text, name }. Moved here from
// landing.mjs (2026-12-09) so the landing page and the website read the same list the same way.
// A plain hyphen counts as the split only when spaced and followed by something that looks like a name, so
// "they came out same day - and the price was fair" is never credited to a customer called "and the price was fair".
function parseReviewLine(line) {
  const l = String(line || "").trim();
  let m = l.match(/^(.*\S)\s+[—–|]\s+([^—–|]+)$/);
  if (!m) {
    const h = l.match(/^(.*\S)\s+-\s+([^-]+)$/);
    const tail = h ? h[2].trim() : "";
    const nameish = tail.length <= 40 && tail.split(/\s+/).length <= 5 && /^[A-Z0-9]/.test(tail) && !/[!?,;:]$/.test(tail);
    if (h && nameish) m = h;
  }
  const q = (m ? m[1] : l).replace(/^["'“]+|["'”]+$/g, "").trim();
  return tidyReview(q, m ? m[2].trim() : "");
}

// 🔴 EVERY REVIEW HE HAS, ON BOTH PAGES (Bryson, 2026-12-09, Springbok's website Reviews page empty: "even when reviews
// are added there isnt any showing please fix that and make sure its fixed for real live websites as well"). Reviews
// live in THREE places: `cl.reviews` (typed lines: the landing page's list, the portal's "Your Reviews" box),
// `websiteIntake.reviews` (what the client pasted into "Your reviews" on the website checklist, the box that ticks the
// item off) and `website.reviews` ({name, text, stars}: the website editor, "+ Add a review", Google). Every page reads
// all three, the same review never twice. Returns [{ text, name, stars }].
//
// 🔴 2026-12-15 (Bryson: "the reviews still arent showing"): the pasted box was read by NOTHING, so a checklist item could
// show done while the website said "We'd love to hear about your experience". And the first editable version hid every
// typed line that existed when the editor saved (`reviewsSeen`), so a save made while the editor's copy was stale could
// switch every review off. Now hiding is only ever explicit: `website.reviewsHidden` holds the keys of the reviews he
// pressed Remove on, nothing else. `reviewsSeen` is ignored. Pinned by tests/verify-website-reviews-sources.mjs.
//
// 🔴 AND HE CAN EDIT THE WEBSITE'S LIST (Bryson, 2026-12-14). Once he saves the list in the website editor,
// `website.reviews` holds it in his order with his edits; a review he edited that came from a typed or pasted line
// carries `from` (that line's key) so the original is not shown as well. A review added in Assets later joins the end by
// itself. Mirrored verbatim in the OS.
const reviewKey = (t) => String(t || "").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 60);
const RATING_ONLY = /^[\s★☆*⭐]*(\d(\.\d)?\s*(\/\s*5|stars?|out of 5)?)?[\s★☆*⭐]*$/i;
const NOT_A_REVIEW = /https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|co|gl|app)\/|\b(our|my|the)\s+(google\s+)?reviews?\s+(link|page)\b|\breviews?\s+(on|at)\s+google\b|\bgoogle\s+(link|page|profile)\b/i;
// The client's own paste: blocks split by blank lines are one review each; otherwise one per line, where a line that
// is only a name ("- Anthony N.") belongs to the review above it. Links, star ratings and notes about the Google page
// are not reviews and are skipped.
function pastedReviews(text) {
  const t = String(text || "").replace(/\r\n/g, "\n").trim();
  if (!t) return [];
  const keep = (l) => l && !RATING_ONLY.test(l) && !NOT_A_REVIEW.test(l);
  const bare = (l) => l.replace(/^[-–—~\s]+/, "").trim();
  const out = [];
  if (/\n\s*\n/.test(t)) {
    t.split(/\n\s*\n/).forEach((blk) => {
      const ls = blk.split("\n").map((l) => l.trim()).filter(keep);
      if (!ls.length) return;
      const last = bare(ls[ls.length - 1]);
      const r = ls.length > 1 && looksLikeName(last) ? tidyReview(ls.slice(0, -1).join(" "), last) : parseReviewLine(ls.join(" "));
      if (r.text.length >= 8) out.push(r);
    });
  } else {
    t.split("\n").map((l) => l.trim()).filter(keep).forEach((l) => {
      const prev = out[out.length - 1];
      if (prev && !prev.name && /^[-–—~]/.test(l) && looksLikeName(bare(l))) { prev.name = bare(l); return; }
      if (prev && !prev.name && looksLikeName(l) && l.split(/\s+/).length <= 3 && l.length <= 24) { prev.name = l; return; }
      const r = parseReviewLine(l);
      if (r.text.length >= 8) out.push(r);
    });
  }
  return out.map((r) => ({ text: r.text, name: r.name, stars: 5 }));
}
// Every review that came from Assets (typed or pasted), each with `from`: the key the editor and the hidden list use.
function sourceReviews(cl) {
  const c = cl || {};
  const typed = String(c.reviews || "").split("\n").map((l) => l.trim()).filter(Boolean).map((l) => ({ ...parseReviewLine(l), stars: 5 }));
  const pasted = pastedReviews(((c.websiteIntake && typeof c.websiteIntake === "object") ? c.websiteIntake : {}).reviews);
  return typed.concat(pasted).filter((r) => r.text).map((r) => ({ ...r, from: reviewKey(r.text) }));
}
// 🔴 "MOST RECENT" (Bryson, 2026-12-17: "show either specific ones the client wants shown or just the most recent ones and
// they continuously update to the most recent ones"). website.reviewMode "recent" shows their newest Google reviews, which
// the server refreshes every morning into cl.googleReviews (server-owned, 4 and 5 stars with words only). Until the first
// refresh has found any, the website keeps showing the ones he picked, so the page is never left empty. KB website-reviews-mode.
function recentReviews(cl) {
  const g = cl && cl.googleReviews && Array.isArray(cl.googleReviews.list) ? cl.googleReviews.list : [];
  return g.filter((r) => r && r.text).slice().sort((a, b) => String(b.at || "").localeCompare(String(a.at || "")))
    .map((r) => { const t = tidyReview(r.text, r.name); return { text: t.text, name: t.name, stars: Math.max(1, Math.min(5, Math.round(Number(r.stars) || 5))), at: String(r.at || "") }; })
    .filter((r) => r.text);
}
function reviewsOf(cl, max = 12, opts) {
  const c = cl || {}, w = c.website || {}, site = !!(opts && opts.site), out = [], seen = new Set();
  const add = (r) => { if (!r.text) return; const k = reviewKey(r.text); if (!k || seen.has(k)) return; seen.add(k); out.push(r); };
  const src = sourceReviews(c);
  const own = (Array.isArray(w.reviews) ? w.reviews : []).filter(Boolean).map((r) => { const t = tidyReview(r.text, r.name);
    return { text: t.text, name: t.name, stars: Math.max(1, Math.min(5, Math.round(Number(r.stars) || 5))), from: String(r.from || "") }; });
  const ownFrom = new Set(own.map((r) => r.from).filter(Boolean));
  if (site && w.reviewMode === "recent") {
    const rec = recentReviews(c);
    if (rec.length) { rec.forEach(add); return out.slice(0, max).map((r) => ({ text: r.text, name: r.name, stars: r.stars, ...(r.at ? { at: r.at } : {}) })); }
  }
  if (site) {
    // Before he saves the list in the website editor, Assets comes first (the order he chose for the landing page); after,
    // his saved list leads in his order. A save always writes `reviewsHidden`, even empty, which is how the two are told apart.
    const edited = Array.isArray(w.reviewsHidden), hidden = new Set((edited ? w.reviewsHidden : []).map(String));
    const rest = src.filter((r) => !hidden.has(r.from) && !ownFrom.has(r.from));
    if (edited) { own.forEach(add); rest.forEach(add); } else { rest.forEach(add); own.forEach(add); }
  } else {
    src.forEach(add);
    own.filter((r) => !(r.from && src.some((x) => x.from === r.from))).forEach(add);
  }
  return out.slice(0, max).map((r) => ({ text: r.text, name: r.name, stars: r.stars, ...(site && r.from ? { from: r.from } : {}) }));
}
// REVIEW-FORMAT-MIRROR-END
export { looksLikeName, tidyReview, parseReviewLine, reviewKey, reviewsOf, pastedReviews, sourceReviews, recentReviews };
