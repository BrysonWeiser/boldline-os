---
name: website-reviews-mode
topic: Websites
task: choose whether a client's website shows the reviews Bryson picks or their most recent Google reviews, refreshed every day
keywords: [most recent reviews, recent reviews, reviewMode, googleReviews, auto update reviews, Check Google now, site-reviews-refresh, picked reviews, google reviews website]
status: verified
summary: 2026-12-17. Bryson - "for the reviews areas if I had the option to show either specific ones to client wants shown or just the most recent ones and they continuously update ot the most recent ones". Reviews tab of the website editor - "The ones I pick" (the old list) or "The most recent, always up to date" (website.reviewMode "recent"). The server keeps cl.googleReviews {list,at,source} (server-owned) - every morning 8:51am Phoenix (site-reviews-refresh, 15:51 UTC) and on "Check Google now" (site-tools action recent-reviews). Source - their linked Google profile if linked, else the public listing via the Places key (5 at a time, so the list accumulates, newest 12 kept). Only 4-5 stars with 20+ characters. Until any arrive the site keeps the picked list. Website only; landing page unchanged. Pitch preview follows it.
verified: 2026-12-17
---

## Pieces
- Render: `recentReviews` + the recent branch of `reviewsOf` (site mode only) in netlify/lib/review-format.mjs (mirrored into index.html).
- Refresh logic: netlify/lib/recent-reviews.mjs (`fromProfile`, `mergeRecent`, `refreshRecent`). A failed read never empties the list.
- Job: netlify/functions/site-reviews-refresh.mjs (`recentDeps`, `refreshAndSave` = fresh read + write only googleReviews), netlify.toml schedule "51 15 * * *".
- Places reviews with dates: `datedReviewsFrom` / `googleListing().dated` in online-facts.mjs (needs GOOGLE_PLACES_API_KEY; Google returns at most 5 "most relevant" per call, not strictly the newest).
- `googleReviews` is in SERVER_OWNED_KEYS so an OS save never wipes it.
- Editor: Reviews tab choice, list with dates, "Check Google now", "Last checked". Save writes `website.reviewMode` (normal and pitch).

## Limits to tell him if asked
Without the Google profile linked to the OS, Google only hands over 5 reviews per look, so the very newest can lag a day
or two. Linking their profile (Google listing card) gives every review, newest first.
