// Every review on a website or landing page in the same clean shape: the customer's words, then their name on its own
// line (Bryson, 2026-11-30, comparing two cards: "make sure for reviews for websites and landing pages it's always a
// clean format like the Susie one and not the other one"). KB review-format.
//
// The bad card was a review pasted with its name glued on ("...truly understands healing.-Anthony N.") and a long dash
// in the middle ("caring—highly recommend"). Neither parser caught a name with no space before the dash, so the name
// sat inside the quote and the card had no name line. This runs at render time, so every review already saved is
// tidied too, and the customer's words themselves are never changed beyond punctuation.

// A name, not the end of a sentence: short, at most five words, and every word starts with a capital or is an initial
// ("Anthony N.", "Mary-Jo K.", "The Garcia Family"). "Highly recommend" and "and the price was fair" are not names.
export function looksLikeName(s) {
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
export function tidyReview(text, name = "") {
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
