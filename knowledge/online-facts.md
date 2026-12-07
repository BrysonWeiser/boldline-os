---
name: online-facts
topic: Website
task: fill a website client's hours, reviews, rating, phone, address, Google links and services from what's already online (Google listing + their current website), and edit them in the OS
keywords: [online facts, google listing, places details, hours from google, google reviews, rating, review link, writereview, services from website, auto fill, what we need from them, check again, onlineFacts, onlinePatch, lookupOnline]
status: verified
summary: Website clients' "What we need from them" card (OS) fills itself once per client from their Google listing (Places API New: hours as one dash-free line, up to 5 recent 4 and 5 star reviews credited "First L.", rating and count, phone, address, listing link, leave-a-review link) and the services on their current website (read by the AI, prices only where shown). Only gaps are filled; nothing typed is overwritten; reviews are added alongside, max 12. Server is read-only (site.mjs action online-facts returns a patch); the OS applies it to its own copy. Hours and services editable in place, any review removable; "Check again" re-looks.
verified: 2026-12-07
---

**Ask (Bryson, 2026-12-07, screenshot of Springbok's "What we need from them", hours and reviews unticked):** "for the website clients like springbok wellness I want everything we can take from what's already online such as hours reviews etc to be taken already with an easy ability for me to be able to edit them".

**Where it lands (the fields he already edits):** `website.hours`, `website.reviews` (`source: "Google"`), `website.googleListingUrl`, `googleReviewUrl`, `businessPhone`, `businessAddress`, `services` (the builder reads it). Plus `onlineFacts` { at, found, why, placeId, name, rating, count, mapsUrl, site, filled[] } for the card's summary line.

**Finding THEIR listing (`pickPlace`):** same phone, else same website host, else at least two name words match. Otherwise "Couldn't find their Google listing", never a guess.

**Files:** `netlify/lib/online-facts.mjs` (hoursText, reviewsFrom, pickPlace, googleListing, websiteServices, lookupOnline, onlinePatch); `site.mjs` action `online-facts` (owner only, no writes); OS `WebsiteNeedsCard` (auto once per client per session via `wnOnlineTried`, Check again, inline edit). `brand-scrape.mjs` now exports `fetchText`. Website Contact page shows hours up to 300 characters.

**Env:** uses the existing `GOOGLE_PLACES_API_KEY` (Places API New: Text Search, then Place Details). Details with reviews bill at Google's higher Places tier, about 2 to 3 cents a lookup; one per client.

**Caveat worth knowing:** Google allows showing its reviews with credit to the reviewer; we credit by first name and initial and mark them as from Google. The fully clean source for ALL their reviews is their own Business Profile once linked (KB google-listing); Places gives up to five.

**Test:** `tests/verify-online-facts.mjs` (32).

**2026-12-07 follow-up (Bryson, screenshot: services unticked with no button, "How do I add or edit these such as the services"):** every typed item on the OS card now has "+ Add it yourself" when empty and "Edit" when filled, writing the field the website reads: services -> `services`, what makes you different -> `brandVoice.differentiator`, where you work -> `campaignSetup.serviceArea`, hours -> `website.hours`, phone and email -> `businessPhone` + `website.publicEmail` (and `email` only if empty). The client's own portal answer is the starting text. Reviews get "+ Add a review" (name, words, stars, max 12) beside the ✕ on each. The summary line no longer says "Nothing was missing" when services are still empty: it says their website doesn't list services clearly, or they have no website to read.
