---
name: photo-subjects
topic: Client Media
task: sort photos by what they show (results, owner and team, customers, building and tools) in the OS and client portal, and place them correctly on landing pages and websites
keywords: [photo categories, photo types, subject, results, team, owner, employees, customers, clients, building, tools, clinic, place, PHOTO_SUBJECTS, subjectOf, isResultsPhoto, aboutGallerySection, photoPicks, OS_PHOTO_SUBJECTS, upSubject, media-cat, USE_OPTS]
status: verified
summary: 2026-12-01. Bryson - "I need a section for me and for clients in their client portal to add picture in categories such as owner/employee images, results, customers/clients, building/tools" and "For springbok wellness they added pictures of their clinic but it's being shown as results on the landing page". Each photo now has an optional `subject` (results, team, customers, place). Picked at upload (portal "What are you uploading?" list; OS Brand kit "Photos of:" dropdown beside Upload) and changeable on every photo (portal row dropdown, merged with Logo / Logo and photo; OS Client Media "Shows:" dropdown, amber until sorted). Landing page "See the results" gallery takes only results + unsorted photos; team / customers / building photos get their own section ("Meet the team", "The people we work with", "Take a look inside", or "Get to know us" when mixed). Health practices' results gallery is titled "A closer look". Websites: About page leads with a team photo (then building), the story with a building photo, unless picked by hand. The AI page writer is told what each photo shows.
verified: 2026-12-01
---

## Important

- Photos uploaded before this have NO type and keep behaving as before (results gallery). Springbok's clinic photos must
  be switched to "Building or tools" (OS: Assets > Client Media > Shows; or the client in their portal) to move them.
- `subject` lives on the media entry; `applyImageUse(cl, path, use, subject)` and `media.mjs` `use`/`confirm` actions
  accept it (only the four keys; a logo-only image has none). OS mirror: `OS_PHOTO_SUBJECTS` in index.html.

## Tests

- `tests/verify-photo-subjects.mjs` (19). `verify-brand-kit` and `verify-media-image-use` repointed to the new pickers.
  Portal rows wrap on phones (measured 0 overflow at 390 and 1280).

## Gallery layout fix (2026-12-01, "make sure images even for the preview are lined up and formatted")

- Bryson's OS preview showed the building photos ragged: a tall photo beside an empty slot. Two causes: the script that
  evens out tile shapes only ran on the FIRST `.gal` (never the new team/building gallery), and the shape was only set by
  that script after photos loaded, so a preview without it showed each photo at its own shape.
- Now `galleryOf` sets `--galr` inline from `shapeOf(list)` (median of the stored w/h from upload, clamped 0.62 to 1.6,
  4:3 if none known) and the CSS `.gal .gitem img{aspect-ratio:var(--galr,1.333);object-fit:cover}` applies from the
  first paint. The script refines EVERY `.gal`. At 720px and wider, five photos use a 6-column grid so the last two sit
  centred under the three. Measured at 390/768/1280/1600: equal tiles, last row centred, with and without the script.
- `verify-lead-handoff` gallery checks updated to this rule; marketing sample pages rebuilt.

## Two by two on phones (2026-12-01, "they should be in two columns and not have one randomly in the middle for mobile")

- Replaces the old centred-lone-photo rule (Bryson 2026-09-02). Under 720px `.gal.g3>:last-child,.gal.g5>:last-child
  {display:none}`, so a phone shows an even number; at 720px and up every photo is back (`display:block`).
- The blank tile in his preview was a photo that failed to load. The gallery script now removes a tile whose image errors
  and re-reads the count (class swap g1..g5, never a regex inside the template string: `\b` there becomes a backspace and
  silently broke the first attempt). A gallery left empty hides its section.
- Checks updated: verify-landing-grid (even rows), verify-gallery-uniform (ignores the deliberately hidden tile),
  verify-landing-motion (excuses that one layout rule).

## Building photos are never "Our work" (2026-12-02, "when a photo is listed it's of the building/work area don't put it as our work")

- Springbok's preview showed clinic photos under "OUR WORK / A closer look" (unsorted photos, or picked by hand in the
  editor). Landing now reads every photo with `kindOf`: its subject, else by business kind (health practice: "place";
  anything else: "results", as before). The results gallery takes only "results"; a health practice's unsorted photos
  join the building/team section ("Take a look inside").
- `titleFor(list)` titles the main gallery by what is in it, including `galleryPaths` picked in the editor: all work =
  "Our work"; no work = the About-style title; a mix = "Inside <name> / Take a look".
- Websites (site-render `photosFor`): own photos ordered results, unsorted, customers, place, team, so the hero and
  service tiles take real work first; building/team still lead the About page (photoPicks).

## 2026-12-04: never two "Take a look inside" sections (Bryson, Springbok screenshot)
When he hand-picks building photos for the gallery, the building photos he left out used to make a second section with
the same title right below. Now, if the gallery already shows every kind of photo the leftovers are, the separate
"Team and building photos" section is skipped (what he left out stays out). A trade's "results" gallery plus its
"inside" photos still get two sections, since they're different. Pinned in verify-photo-subjects.

## Every photo shows on phones (2026-12-09, Springbok: "I have 5 photos I want to show but it's only showing the 4")

- Since 2026-12-01 ("two columns and not have one randomly in the middle for mobile") the landing CSS HID the odd last
  gallery photo below 720px (`.gal.g3>:last-child,.gal.g5>:last-child{display:none}`), so a client with 3 or 5 photos
  silently lost one on every phone, which is what visitors mostly use.
- Now on phones the odd last photo spans both columns (`grid-column:1/-1`) as a 16:9 banner under the two-by-two rows:
  still two columns, nothing alone in the middle, nothing hidden. From 720px it is reset to a normal tile
  (`grid-column:auto`, `aspect-ratio:var(--galr)`), so tablets/laptops are unchanged (3 + 2 centred for five).
- Tests: verify-landing-grid (every photo shows AND the odd one spans the row, at every width; mutations for hiding it
  again and dropping the span), verify-photo-subjects, verify-landing-motion (the old hide exemption removed),
  verify-gallery-uniform (fails if any photo is hidden; the full-width last tile is the one tile allowed another shape).
  Marketing sample landing pages rebuilt. Same precedent as the website builder's odd last card going full width 16:9.
