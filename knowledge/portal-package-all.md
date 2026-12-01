---
name: portal-package-all
topic: Client Portal
task: make the client portal's "Your Package" section list everything the client has - ads package, website (own plan or included in Complete) and signed add-ons like Google profile care
keywords: [your package, portal package, website in package, complete website included, google profile care, add-ons, agreedAddOns, websitePlanCard, extrasHTML, pkgCard, completeWebCard, ADDON_WORDS]
status: verified
summary: 2026-12-01. Bryson - "for the clients portal make sure under 'your package' it also shows any other things they have like if they also have a website". An ads client's Your Package used to show only the ads package. Now it also shows (1) a Website card for anyone with a website agreement sent or signed (same card website-only clients get: pages, rounds, hosting, monthly), (2) "Website, included in your Complete plan" for a signed Complete client, (3) one card per add-on in a SIGNED agreement (agreedAddOns, KB addon-billing), e.g. "Google Profile Care, $130/mo, billed on its own". Website-only clients' "Your Website Plan" also lists their add-ons.
verified: 2026-12-01
---

## Where

- `netlify/functions/portal.mjs`: `hasWebDeal`, `websitePlanCard` (the old website-only card, now reusable),
  `pkgCard`, `completeWebCard`, `ADDON_WORDS` (add a row here when a new add-on exists, or it won't show), `addOnCards`,
  `extrasHTML`. Ads clients: appended inside the Your Package accordion before the upgrade section. Website-only:
  inside Your Website Plan.
- Complete wording mirrors the OS ("built free and looked after inside their plan"); it shows only once signed.

## Tests

- `tests/verify-portal-package-all.mjs` (9).
