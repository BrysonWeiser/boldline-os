---
name: landing-contact-ways
topic: Landing Pages
task: choose whether a client's landing page and website offer phone only, form only, or both; make landing pages use the colours and logo from the client's own published website or portal brand kit
keywords: [contact ways, contactWays, phone only, form only, call only, no form, call card, callCardHTML, contactWaysOf, shownPhoneOf, osContactWays, ContactWaysRow, intakeOf, landing colours, siteBrand, siteBrandTried, site-brand-watch, brandFromSite, currentSiteOf, brand colour fallback]
status: verified
summary: 2026-11-30. Bryson - "for landing pages we have the option (same for websites) to only have a phone number to call and not just a phone number and a form there needs to be the option to have both or just one or the other. The landing pages also need to take the colors from any existing websites or branding they have published and put into their client portal". New per-client setting `contactWays` (both | phone | form), one switch in the OS shared by the landing page and the website. Phone only swaps the form for a call card and every button calls (landing page rings the TRACKING number so calls are counted). Form only removes every number. Phone only with no number on record quietly falls back to both. Landing page colour now falls back to the client's own website colours (siteBrand) before the generator's guess; a new daily job reads every client's own site so ads-only clients get their colours too.
verified: 2026-11-30
---

## What he asked (2026-11-30)

- "We need to make sure for landing pages we have the option (same for websites) to only have a phone number to call
  and not just a phone number and a form there needs to be the option to have both or just one or the other."
- "The landing pages also need to take the colors from any existing websites or branding they have published and put
  into their client portal."

## The setting

- `cl.contactWays`: `"both"` (default, what every page did before), `"phone"`, `"form"`.
- One source of truth: `contactWaysOf(cl)` in `netlify/lib/booking.mjs` returns `{ mode, wanted, phone, form }`.
  `"phone"` with neither `businessPhone` nor `callTrackingNumber` falls back to `"both"`, so a page is never left with
  no way in. `shownPhoneOf(cl)` is the number a website shows (empty in form mode).
- `intakeOf` applies it: phone mode forces the main button to `call`; form mode blanks the phone, so `call` falls back
  to `quote`.
- The OS mirrors it as `osContactWays` (index.html, pinned equal to the server by `verify-contact-ways`).
- **Where Bryson sets it:** the `ContactWaysRow` switch ("Phone and form" / "Phone only" / "Form only") sits in the
  client's **Landing Page** card (hidden for shop clients with a storeUrl) and in the website's **How customers book**
  card. Same field, so the two always agree.

## Landing page (netlify/functions/landing.mjs)

- Hand-off pages (HO) and shop pages (storeUrl) ignore the setting (they keep `both`).
- Phone mode: `callCardHTML` replaces the form card, every CTA is `tel:` the **call tracking number** (falls back to
  their own number only if no tracking number exists), the duplicate ghost "Call" buttons are hidden, bottom section
  says "Give us a call". Form mode: zero `tel:` links anywhere.
- Checked in all four layouts (split / centered / overlay / capture).

## Website (netlify/lib/site-render.mjs)

- Every number goes through `shownPhoneOf` (header, footer, home, contact, book page, JSON-LD telephone).
- Phone mode: the Contact page's `<form id="sf">` becomes a call panel; buttons call. Form mode: no number anywhere.
  Checked in cinematic / aurora / editorial.

## Landing page colours

- `landingTheme` colour order: brandKit.primary > brandColor > brand.color > **siteBrand.primary** > landingPage.brandColor
  > default. So: anything typed in the OS or the client's portal Brand kit wins (the portal save writes brandKit,
  brand.color and brandColor, KB brand-kit), then the colours read off their own website, then the generator's guess.
- Logo falls back the same way, ending with `siteBrand.logo`.
- Before this, `siteBrand` was only read when BoldLine built a website or demo, so an ads-only client with a good site
  got a default colour. **New scheduled job `site-brand-watch`** (netlify.toml `17 13 * * *` = 6:17am Phoenix): reads
  any client with a current site of their own (`currentSiteOf`, now also checks `brand.website`; never social profiles
  or directories), at most 8 a morning, again every 30 days. An empty read is remembered as `siteBrandTried` so it is
  not refetched daily. `siteBrandTried` and `portalUse` were added to `SERVER_OWNED_KEYS` (appended at the end; order
  is pinned by older tests).

## Tests

- `tests/verify-contact-ways.mjs` (48 checks). `verify-booking` lifts `osContactWays` alongside `osIntake`;
  `verify-complete-prepay`'s SERVER_OWNED_KEYS check no longer requires completePrepay to be last.

## Website contact page: call only = no form (2026-12-09)
Bryson: "make sure that if a website is set to call only that in the contact page there isnt a form someone can fill out".
`contactBody` (site-render.mjs) drops the form for a big call button when contactWays is phone OR intake.how is "call"
(main buttons call), provided there is a number. Quote/book/link keep the form. verify-booking's old "form stays whatever is
picked" check was narrowed accordingly. Test: tests/verify-site-call-only.mjs (16, all four designs).
