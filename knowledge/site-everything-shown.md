---
name: site-everything-shown
topic: Websites
task: make sure every service and every piece of content on a client website is actually shown (saved, preview and live), stop a site going live with something missing, the daily live-site check, and full screen on the Website tab
keywords: [website blank, blank preview, only header showing, content not showing, services missing, services cut off, ninth service, SERVICES_MAX, moreSvc, Also chips, siteMissing, site-health, put it live blocked, launch refused, missing from the site, full screen website, SiteFullView, rvUpd, IntersectionObserver backstop, reveal never fires]
status: verified
summary: 2026-12-17. Bryson, after "Make it their website" on Springbok, saw a Website-tab preview with only the header and the Call button while scrolled halfway, and asked that everything always shows, full screen still works, and a safety check guards live sites. Fixed (1) home services layouts showed 3 to 6 cards while the heading counted them all, and services past the 8th vanished site-wide; now up to 12 kept, the rest listed as centred "Also" chips linking to the Services page, (2) content that fades in waited only on the browser's on-screen report; a backstop (rvUpd) now shows anything that has reached the screen from 1.2s after load, which with the report switched off reproduces his exact blank page without it and fixes it with it, (3) siteMissing reads every page back; "Put it live" refuses (409) while anything is missing, the editor lists it in red, and site-health checks every live site at 9:01am Phoenix and sends one amber alert, (4) Full screen button + overlay on the Website tab, works after adopting.
verified: 2026-12-17
---

## What he asked (2026-12-17, ~evening Phoenix)
Screenshot of the Website tab preview after pressing "Make it their website" on Springbok: header, floating "Call now",
blank page, scrollbar about halfway. "make sure everything for the website is shown when saved and live and that even
after i make the preview their website I can still full screen it" + "make sure all of the services and other content is
shown as well" + "and make a safety check to make sure it always is especially for sites that are made live".

## What was wrong
- **Services silently cut on the home page.** Grid/bento/stack/rail layouts took `services.slice(0, 3..6)` while the
  heading said "N ways we can help"; cinematic scenes and the editorial index also capped. And `siteContent` kept only 8,
  so a 9th service vanished from every page. Now `SERVICES_MAX = 12` (both OS service editors stop at 12 too) and
  `moreSvc(C, base, shown)` lists whatever a layout can't hold as centred chips (`SVM_CSS`), each linking to `#sN` on
  the Services page. Cinematic and editorial show them all.
- **Blank while scrolling.** Every `.rv/.hl/.ph/.rule` block starts hidden and is shown only when an
  IntersectionObserver reports it (threshold .12). If that report never comes (a frame that started hidden, a block
  too tall to ever be 12% visible, smooth-scroll quirks with a mouse wheel), the page stays blank. Could NOT be
  reproduced with demo data by scrolling (14+ motion mixes clean), but with the observer stubbed out the test produces
  exactly his screenshot. `rvUpd()` in the motion script now shows everything with top < 92% of the screen on each
  scroll frame, from 1.2s after load (the delay keeps the normal entrance animation). Shipped script has no comments.

## The guards
- `siteMissing(cl, opts)` (site-render): renders every page except the blog, strips head/scripts, and checks each
  service name + words on Services, every service name on Home (unless he hid that section), About story paragraphs,
  every real review on Reviews, Meet-the-team names on About, the shown phone on Contact. Returns plain sentences.
  `siteCheck` returns it as `missing`; the editor's "On the website now" line shows it in red, or a green all-clear.
- **Put it live** (website-deal `launch`) refuses with 409 + the list before anything is saved or charged.
- **site-health** (scheduled `1 16 * * *` = 9:01am Phoenix): every published, non-internal site with content; one
  amber alert naming the site and what's missing. Reads only.
- **Full screen**: Website tab button beside Desktop/Phone opens `SiteFullView` (fixed overlay, page tabs,
  Desktop/Phone, "Back to the OS", Escape) on the same safe `SiteFrame`.

## Test
`tests/verify-site-everything-shown.mjs` (~1 min): siteMissing empty for 4 designs x 1 to 12 services x 3 mixes; a
mutated renderer without the chips is caught; in a browser with motion on, each design x up to 3 scroll scenes at
980x820 (the OS frame) plus 390: never blank, every service seen; the same with the on-screen report dead (fails 7
checks if `rvUpd` is removed); launch refusal, schedule, read-only sweep, Full screen pinned.
