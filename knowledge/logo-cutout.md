---
name: logo-cutout
topic: Client sites
task: remove the plain background from a client's logo so it never sits in a white box on a landing page, website, email or portal
keywords: [logo background, white box, rectangle, transparent logo, see-through, cutout, logoClean, keep its background, blCutout, blLogoFix, logo-clean folder, cleanLogo]
status: verified
summary: Every client logo is cleaned once, in the browser (the OS in the background, the portal right after a logo upload). A plain near-white, cream or light grey background that runs in from the edges is removed, the margin trimmed, and a see-through PNG saved to the client's logo-clean folder. The server records it in logoClean against the ORIGINAL address (server-owned); landing pages, all four website designs, business emails and the portal brand kit show the cleaned copy. Coloured or dark panels, photos and already see-through logos are left alone. OS Brand kit has "Keep its background" per logo.
verified: 2026-12-07
---

**Ask (Bryson, 2026-12-07, Springbok's landing page: the logo in a white rectangle on a cream header):** "make sure the logo is never like that where its a clear rectangle. it should just be the logo with no background even if they upload one with a background (unless the background is meant to be with the logo)".

**Why it runs in the browser:** adding image packages to the server was blocked by the session's permission rules, and the browser can already read every image format. Supabase public storage sends `access-control-allow-origin: *` (checked 2026-12-07), so a canvas can read the pixels.

**How it decides (`blCutout`, netlify/lib/logo-cutout.mjs):**
- Edge pixels: if over half are already see-through, nothing to do (`clear`). If under 75% match one colour, it's a photo (`busy`).
- The edge colour must be light and neutral (brightness 205+, channel spread 45 or less). Anything else, a navy or red panel, counts as part of the design (`designed`) and is left alone.
- Flood fill from the edges only, so white INSIDE the logo (the middle of a ring, inside letters) stays.
- The rim is blended from its nearest solid neighbour, so there's no white halo; the margin is trimmed with 2% room.

**Who runs it:**
- OS (index.html, App): a sweep over every client's logo addresses (`blLogoUrls`: landing page logo, brandLogo, library logos, brand.logoUrl, siteBrand.logo), once each per session, one at a time. This is what fixed existing logos (Springbok).
- Portal: `blLogoAfter` after a logo upload, a switch to Logo or Both, and the Brand kit upload. Never in the portal preview.
- Pages that render NEVER run it (no writes from a preview, KB preview-safety). They only read `logoClean` through `cleanLogo`.

**Server:** `media?action=logoclean` (`applyLogoClean`): only this client's own current logos, only paths in `<rowId>/logo-clean/`, keeps the Keep choice across re-cleans, deletes the superseded copy, tidies records for logos that are gone. `logoClean` is in the OS `SERVER_OWNED_KEYS`.

**Keep its background:** OS client, Brand kit card, under the logo. The tile shows a checkerboard when the cleaned copy is in use.

**Mirror:** the functions between `LOGO-CUTOUT-MIRROR-START/END` are copied into index.html and must match exactly. `tests/helpers/portal-script.mjs` imports `LOGO_CUTOUT_JS` because the portal literal interpolates it.

**Test:** `tests/verify-logo-cutout.mjs` (51 checks): the pixel rules, the server record, every page using the cleaned copy, who may run it, and an end-to-end run in a real browser (white background cleaned and uploaded; navy panel left alone).

## Websites too, and the logo fits its header (2026-12-09)
**Ask (Bryson, Springbok's website, Showcase design, logo in a white box on a dark photo header):** "Remember for not only the
landing pages but websites to that the logo shouldn't have a background and needs to fit in with the site and the look".
- **Bug 1:** the website ran `httpsUrl()` (which rewrites spaces to %20) BEFORE `cleanLogo`, so the lookup against the
  original address missed and the boxed original showed. `cleanLogo` now matches raw, URL-normalised and decoded forms.
- **Bug 2:** landing page and website picked the logo in a different order (website: library first). Both now use
  `logoSourceOf(cl, logoEntryOf(cl))`: landingPage.logo > brandLogo > library > brand.logoUrl > siteBrand.logo.
- **Fit (`logoFitJS` + `LOGO_FIT_CSS`, both renderers):** in the visitor's browser a hidden crossOrigin copy is measured
  (the visible img never asks for CORS, so a host without it can't blank the logo). Only acts on a see-through logo
  (8%+ clear pixels): 25%+ dark ink on a header whose text is light -> flat white (`lg-w`); 25%+ light ink on a header with
  dark text -> near black (`lg-k`). Rechecked on header class changes, scroll, transitions, and at 0.3/0.9/2s. A wide logo
  (2.2:1+) hides the typed name beside it on websites (`lg-wide`), as the landing page already shows logo only.
- Gotcha hit while building: regex escapes inside a template-literal script need `\\d`, not `\d` (it silently became `d`).
- Test: tests/verify-logo-fit.mjs (44, browser: all four website designs x light/dark, kept-background logo untouched,
  landing light/dark). verify-landing-motion excuses `.lg-wide>span` (script-only class).
