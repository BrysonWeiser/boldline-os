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
// lived in two places: `cl.reviews` (typed lines: the landing page's list, the portal's "Your Reviews" box) and
// `website.reviews` ({name, text, stars}: the website editor, "What we need from them", Google). Each page read only
// one. Both now read both: the typed lines first (he chose those for the landing page), then the rest, the same review
// never twice. Returns [{ text, name, stars }].
//
// 🔴 AND HE CAN EDIT THE WEBSITE'S LIST (Bryson, 2026-12-14: "make sure any images or reviews that are added to assets are
// put into the website and I want a way to edit them like how i do for the landing pages except in the website tab").
// Once he saves the list in the website editor, `website.reviews` IS the website's list, in his order, with his edits,
// and `website.reviewsSeen` remembers which typed lines existed then. A typed line added after that (a new review in
// Assets) still joins the website by itself; one he removed stays off. A typed line he edited carries `from` (the
// original line's key) so the landing page shows the original line once, never both. Mirrored verbatim in the OS.
const reviewKey = (t) => String(t || "").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 60);
function reviewsOf(cl, max = 12, opts) {
  const c = cl || {}, w = c.website || {}, site = !!(opts && opts.site), out = [], seen = new Set();
  const add = (r) => { if (!r.text) return; const k = reviewKey(r.text); if (!k || seen.has(k)) return; seen.add(k); out.push(r); };
  const lines = String(c.reviews || "").split("\n").map((l) => l.trim()).filter(Boolean).map((l) => ({ ...parseReviewLine(l), stars: 5 }));
  lines.forEach((r) => { r.from = reviewKey(r.text); });
  const lineKeys = new Set(lines.map((r) => r.from));
  const own = (Array.isArray(w.reviews) ? w.reviews : []).filter(Boolean).map((r) => { const t = tidyReview(r.text, r.name);
    return { text: t.text, name: t.name, stars: Math.max(1, Math.min(5, Math.round(Number(r.stars) || 5))), from: String(r.from || "") }; });
  if (site && Array.isArray(w.reviewsSeen)) {
    const had = new Set(w.reviewsSeen.map(String));
    own.forEach(add);
    lines.filter((r) => !had.has(r.from)).forEach(add);
  } else {
    lines.forEach(add);
    own.filter((r) => !(r.from && lineKeys.has(r.from))).forEach(add);
  }
  return out.slice(0, max).map((r) => ({ text: r.text, name: r.name, stars: r.stars, ...(site && r.from ? { from: r.from } : {}) }));
}
// REVIEW-FORMAT-MIRROR-END
export { looksLikeName, tidyReview, parseReviewLine, reviewKey, reviewsOf };
