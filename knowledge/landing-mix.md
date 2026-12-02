---
name: landing-mix
topic: Landing Pages
task: the landing page style library - better-designed versions of each section mixed automatically per business, tried in the OS preview and put live by hand
keywords: [landing mix, style library, new design, shuffle the look, put this design live, mixSeed, mixLive, liveMixSeed, pickMix, mixCss, liveLanding, LandingMixRow, proof band, quote, photorows, bento, statement, mosaic, strip, timeline, bignum, look crisp soft bold]
status: verified
summary: 2026-12-01. Bryson - "the landing pages we are making need to look better right now they don't live up to the standard we have for our ads and the websites" then "what if we have a collection of a bunch of different landing page styles that are automatically mixed and matched that way no landing is ever really the same and is high quality". Built netlify/lib/landing-mix.mjs + wiring in landing.mjs. Slots - hero (overlay / split / centered / capture), proof under the hero (big quote of their best review, or their real rating as a band with two short reviews), benefits (photo rows / bento with a big photo card / editorial statement list / numbered), gallery (grid / mosaic 3 or 5 / swipeable strip), steps (timeline / big outlined numbers / cards), look (crisp / soft / bold). Picked per page from a seed of the slug + `landingPage.mixSeed`, ONLY from versions that suit what the business has (no photos: no photo designs; no reviews: no quote; phone only: never the form up top). OFF unless `landingPage.mix === true`; the classic page is byte-identical without it.
verified: 2026-12-01
---

## Live vs preview (important)

- A published landing page renders its current settings, so a toggle would have changed a client's real page on tap.
  The OS preview and the approval link (`?preview=`) render `mix` / `mixSeed`; the public page and saved copies render
  `liveLanding(cl)`, i.e. `mixLive` / `liveMixSeed`, which only "Put this design live" sets (with a confirm).
- OS: `LandingMixRow` on the Landing Page card: Try the new design / Shuffle the look / Put this design live / Back to
  the old design (confirm if live). Placed just above `// ─── HOME SCREEN` in index.html because several checks lift
  slices near ContactWaysRow and the landing gate.

## Rules kept

- Nothing said twice: a quoted review is removed from the reviews below; the hero rating chip is dropped when the band
  shows the rating. A lone remaining review is centred.
- No comments in the shipped CSS; no dashes, emojis, relative or BoldLine links (checked over 120 combos).
- Gallery phone rule (two by two) still applies to grid/mosaic; the strip scrolls sideways instead.

## Next

- Bryson to try it on Springbok (OS > Springbok > Landing Page > Try the new design > Shuffle > Put this design live).
  Once approved, flip the default to on for every page (then update the classic-pinned checks).
- Tests: `tests/verify-landing-mix.mjs` (14, includes a browser run at 390/768/1280/1600). Lifted-slice checks repointed:
  verify-portal-leads, verify-landing-target, verify-publish-vs-approval, verify-no-ios-zoom (`mixStyle` variable).
