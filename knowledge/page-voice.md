---
name: page-voice
topic: Landing Pages
task: make landing page and website wording fit the kind of business (health practice vs trade vs shop) and how it is reached (phone only, form only, both)
keywords: [page voice, wording fits business, free quote, chiropractor, health practice, appointment, steps, getting started, readyList, ctaText, HEALTHY, QUOTEY, FORMY, fits, voiceRules, generate-landing, contactWays, SMS consent health]
status: verified
summary: 2026-11-30. Bryson, on Springbok's (chiropractor) page showing "Tell us what you need / Get a fast, free quote" - "make sure that what's said on the websites and landing pages makes sense for the business". landing.mjs defaults were all written for a trade. Now a health practice (looksHealth, KB health-mode) gets visit wording - steps "Call to set up your visit / Meet us and talk it through / Get a plan made for you", button "Request an Appointment", side lines about a first visit, SMS consent about an "appointment request". A phone-only page (KB landing-contact-ways) never mentions a form. Saved or AI-written wording that contradicts either (quote/estimate on health, form/request on phone-only) is swapped for the default at render time; wording that fits is left alone. The AI writer now gets `contactWays` from all three callers and a `voiceRules` block. Websites already had no quote wording (checked).
verified: 2026-11-30
---

## Where

- `netlify/functions/landing.mjs`: `HEALTHY`, `QUOTEY`, `FORMY`, `fits()` near `readyList`; used by `readyList`, `cta`,
  `steps`, `consentDefault`. Trades with a form keep "Get a fast, free quote" (it fits them). Shops unchanged.
- `netlify/functions/generate-landing.mjs`: `ways`, `healthy`, `voiceRules` appended after `shopBlock`; the system line
  says "want to call" for phone-only pages.
- Callers send `contactWays`: both OS buttons (index.html) and `client-autobuild.mjs`.

## Tests

- `tests/verify-page-voice.mjs` (14). `verify-landing-pages` regex allows the phone-only system wording.
