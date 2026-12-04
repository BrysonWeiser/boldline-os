---
name: service-areas
topic: Client sites
task: make sure every place a client serves is listed whenever service areas are named on a landing page or website
keywords: [service area, apache junction, towns, cities, serving, partial list, areaList, completeAreas, AREA_RULE, targetLocations, serviceArea]
status: verified
summary: netlify/lib/service-areas.mjs reads the client's service area into a clean list of places (drops states, zips, "and surrounding areas") and, at render time, rewrites any line that lists two or more of the places but not all of them so it names every one ("Serving Gilbert, Mesa, Chandler & Tempe" gains "& Apache Junction"). Applied to every AI-written line on the landing page and the website. One town named is not a list and is left alone. The landing page and website AI writers are also told AREA_RULE. The website no longer cuts the area off at 120 letters, and its short eyebrow only carries the areas when the whole list fits.
verified: 2026-12-04
---

**Ask (Bryson, 2026-12-03, Springbok Wellness screenshot):** "make sure when listing the service areas that all of them are always included. in this its missing apache junction".

**Two guards:** (1) the writers (`generate-landing.mjs`, `site-build-background.mjs`) get `AREA_RULE`: name every place or describe the region in general words; (2) the renderers fix any partial list anyway, so pages written before the rule are fixed without regenerating. Landing: `allAreas` walks `landingPage` text (skipping paths, urls, seeds, slugs). Website: `siteContent` passes every builder line through `completeAreas`.

**Not applied** to a business that sells nationally (it is never advertised as serving towns, KB national rule in landing.mjs).

**Test:** `tests/verify-service-areas.mjs`.
