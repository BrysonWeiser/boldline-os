---
name: review-format
topic: Landing Pages
task: make every review card on a website or landing page show the customer's words then their name on its own line, with no long dashes
keywords: [reviews, testimonials, review card, name line, who, tidyReview, looksLikeName, review-format.mjs, glued name, em dash, reviewList, realReviews]
status: verified
summary: 2026-11-30. Bryson compared two Springbok review cards - "make sure for reviews for websites and landing pages it's always a clean format like the Susie one and not the other one". The bad one had the name glued to the end of the words ("...understands healing.-Anthony N.") and a long dash inside ("caring—highly"), so it had no name line. New `tidyReview(text, name)` in netlify/lib/review-format.mjs runs at render time in BOTH landing.mjs (cl.reviews lines, after the old split) and site-render.mjs (`realReviews`, website.reviews), so every saved review is fixed with no data change.
verified: 2026-11-30
---

## Rules it applies

- A name glued to the end, after sentence punctuation (`healing.-Anthony N.`) or a spaced dash (`great - Mary-Jo K.`),
  moves to the name line. It only counts as a name if `looksLikeName`: at most 40 chars and 5 words, every word starts
  with a capital, no trailing `!?,;:`. So "and the price was fair" / "Highly recommend" stay in the words.
- If the review already has a separate name (websites), a glued copy of the same name is just removed.
- Long dashes inside the words become a comma; after a full stop they become a space; `3–4` becomes `3 to 4`.
  The customer's words are otherwise never changed.
- A website review with no name field but a glued name now shows (it used to be dropped for having no name).

## Tests

- `tests/verify-review-format.mjs` (12). `verify-portal-leads` lifts the landing parser, so it passes `tidyReview` in.
