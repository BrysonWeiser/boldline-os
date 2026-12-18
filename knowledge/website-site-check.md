---
name: website-site-check
topic: Websites
task: make sure every review and every Assets photo really reaches a client's website, see where each one is, hide one, upload photos from the Website tab, and edit "Meet the doctor / owner"
keywords: [website reviews missing, reviews not showing, pasted reviews, websiteIntake.reviews, reviewsHidden, reviewsSeen, photos not on website, photoOff, hide photo, upload photos website tab, site check, siteCheck, On the website now, meet the doctor, meet the owner, people tab, About page]
status: verified
summary: 2026-12-15. Bryson, on Springbok's empty website Reviews page - "the reviews still arent showing and none of the pictures that are in assets are added to the website and you still didnt make a way for me to add the pictures i want to the website in the website section ... meet the owner/doctor ... was never done". Fixed (1) reviews pasted into the website checklist's "Your reviews" box (websiteIntake.reviews) were read by NOTHING; now every page reads them, (2) the first editable-reviews version could hide every typed review (reviewsSeen); hiding is now only explicit (website.reviewsHidden), (3) the old Website "Edit" form overwrote the reviews and dropped any without a name, and held the only Meet-the-doctor editor, buried; both removed from it, (4) "Edit the website" now has Upload photos, a card per photo saying which pages it is on (read off the real rendered pages) with Hide, a "On the website now" line, a "Meet the doctor/owner" tab, and the preview follows the tab (About / Reviews). Website reviews rows centred for any count.
verified: 2026-12-15
---

## What he asked (2026-12-15, Tue ~9:45am Phoenix)
Screenshot of Springbok's website Reviews page: heading, "We'd love to hear about your experience.", nothing else.
"right now the reviews still arent showing and none of the pictures that are in assets are added to the website and you
still didnt make a way for me to add the pictures i want to the website in the website section for a client in the os. i
also want to put a meet the owner/doctor/who your working with section (whichever fits the circumstance) in the about
section of a website which i think ive said before but it was never done".

## Root causes found (no live data access in that session, so every plausible path was closed)
- **Three places hold reviews**: `cl.reviews` (typed lines), `website.reviews` (editor / "+ Add a review" / Google) and
  `websiteIntake.reviews` (the client's paste in "What we need from them" > "Your reviews"). The third ticked the
  checklist item done but `reviewsOf` never read it. Now `sourceReviews()` = typed + pasted (`pastedReviews()` parses
  blank-line blocks or one per line, a name on its own line joins the review above, links / star lines / "our Google
  reviews link" notes skipped).
- **`reviewsSeen` (2026-12-14) could switch every review off**: an editor save hid every typed line that existed at
  save time unless it was in the saved list, so a save from a stale draft wiped them. Replaced by `website.reviewsHidden`:
  only reviews he pressed Remove on. `reviewsSeen` is ignored. The editor compares with the list the draft STARTED from
  (`revBase` ref), never the live record. Before any editor save (no `reviewsHidden` key) Assets reviews lead; after, his
  saved order leads.
- **Old Website "Edit" form** wrote `website.reviews` filtered to reviews WITH a name (pasted ones without a name vanished)
  and was the only place "Meet the doctor" could be edited, buried mid-form. Both removed from it; it now points to the
  tabs in "Edit the website".
- **Preview stale**: `SiteFrame` only re-rendered on website/media changes; now also on typed reviews, pasted reviews and
  people.

## What he has now (OS > client > Website > "Edit the website")
- Top line **"On the website now: X of Y of their photos · N reviews · Meet your doctor: name"**, each part a link to its tab.
- **Photos tab**: "Their photos" card: pick what they show, **Upload photos** (goes to Assets too, `bkUpload`), a card per
  photo: "On: Home, About" / "Not on a page yet" / "This file won't open. Upload it again as a JPG." / Hidden, with
  **Hide / Show on website** (`website.photoOff`, honoured by `photosFor`). Then the existing per-spot pickers and gallery.
- **Meet the doctor / owner tab** (word from niche: health words give "doctor"): title presets, photo from their photos,
  name, role, bio, up to 4, reorder. Saved to `landingPage.people` + `peopleTitle` (same as the landing page). "+ Add the
  doctor" pre-fills their Owner/team photo and contact name.
- The preview shows the About page on the people tab, the Reviews page on the reviews tab.

## How "where is each photo" is worked out
`siteCheck(cl)` in `netlify/lib/site-render.mjs` renders every page and reads which photo URLs are in the HTML (render
URLs mapped back to object URLs). `site.mjs` POST `action:"check"` (owner-only, after the auth check) adds `loads` by
fetching the first KB of each photo, ONLY for `*.supabase.co/storage/v1/` URLs (no fetching arbitrary hosts).

## Also
- Website Reviews page grid was CSS columns: 2 reviews left a blank third column. Now a centred flex wrap (`.revs`).
- Tests: `tests/verify-website-reviews-sources.mjs` (49 checks incl. browser centring), updated
  `verify-website-media-editor`, `verify-site-people`.

**2026-12-15 evening:** Bryson: "Where is the way to edit the website". The editor was the last card on a long Website tab. Moved it above the domain card and added a gold button in the top Website card, "Edit photos, reviews and Meet the doctor/owner", that scrolls to it.

## 🔴 THE REAL ROOT CAUSE FOR SPRINGBOK (2026-12-16 evening, Bryson: "its not there")
Springbok has NO `website.content` yet. What he and Brendon look at is the **pitch preview** (`pitchSite`, rendered by
`pitchClientOf` in netlify/lib/demo-site.mjs at boldline-sites.netlify.app/demo/<token>/). That renderer was given only
the logo plus the photos added on the pitch card itself: no Assets photos, no reviews of any kind, no landing page people.
And the Website tab's no-website branch had no editor at all, so the button and the editor never appeared.
Fixed: `pitchClientOf` now passes their Assets photos (minus `website.photoOff`, first, deduped with the pitch photos),
`reviews`, `websiteIntake.reviews`, `website.reviews/reviewsHidden/galleryPick`, and `landingPage.people/peopleTitle`
(still `leadToken/landingSlug "demo"`, no email or portal token). The Website tab shows `SiteEditorCard pitch` right under
"Preview to pitch" once the preview is built: tabs Photos / Reviews / Meet the doctor only, preview rendered from the
pitch content (`demoCall content`) plus their record, Save writes ONLY photoOff, gallery, reviews and people (never
content/layout/blocks, which would make the tab think a website exists). Tests reversed on purpose: verify-demo-media
("not their ad photos" became "their Assets photos come first"), verify-site-brand, verify-demo-host.
LESSON: before saying "it's in the Website tab", check WHICH branch of the tab that client is on (pitch vs written site).


## Phone only on the pitch preview (2026-12-18)
Bryson: "for the contact section for springbok wellness phone only is selected but there is still a form people can fill out".
Cause: `pitchClientOf` (netlify/lib/demo-site.mjs) copied `businessPhone` but not `contactWays` / `intake.how`, so
`contactWaysOf` defaulted to "both" and the contact page rendered the form. Now only the CHOICE travels (`contactWays`, and
`intake: {how:"call"}` when it is call), never a booking link. `pitchWriterOf` carries it too, so a rebuilt preview's copy
gets CALL_ONLY_RULE. Render-time `callOnlyDeep` already scrubs old copy once `isCallOnly` is true. Pinned in
verify-website-reviews-sources (4 designs). Lesson: any new per-client setting the website reads must be added to
`pitchClientOf` too, or a client still on the preview never sees it.

## Photos placed by what they show (2026-12-17)
Bryson: "make sure the photos are used appropriately". `photosFor` now orders their work photos, then stock, then place
and team photos, so the spots that walk the list (hero, services tiles, scroll scenes) never show a headshot or the front
desk while anything else exists. About / story / Meet the doctor still take team and place (photoPicks). A photo on the Contact page was tried and
REMOVED the same evening (Bryson: "in the contact tab there isnt a need for the picture"): Contact is the way in + map only.
Each photo card in the editor's Photos tab now has a "Shows:" picker (same save as Assets). Pinned in verify-website-copy-photos-reviews (4 designs).

## Springbok follow-ups (2026-12-17 evening)
- "Take a look" gallery never auto-includes team photos (the owner in a gallery "doesnt make sense"); he can still pick one by hand.
- The photo for each spot (top of home, next to the story, About) can now be picked on the PITCH preview too, including the
  preview's free stock photos; pitchClientOf copies website.photoPick (https only). Also fixed: a pick of their own photo
  is matched by its original address (photos are served through the resizer, so it never matched before).
- Service price lines may name the staff who do that service (Josue / Melanie on Table Massage); see KB no-staff-names.
