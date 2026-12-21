---
name: site-words-in-os
topic: Websites
task: the website editor in the OS shows blank Words boxes (services, story, buttons) although the website has them, or a save wiped a site's words
keywords: [website editor, words tab, services not showing, blank fields, editor empty, saved to website not in os, make it their website, pitch preview, stale draft, bring the words back, website history, undo the last save, site words missing]
status: verified
summary: 2026-12-20. Bryson - "the services and some previous things ive done have been saved to the website but they arent saved in the os for me to see and or change". Cause reproduced in a real browser - after "Make it their website" React reused the preview-stage editor, whose draft had no words, so every Words box was blank and counted as unsaved changes; a Save from there wrote the blanks over the site's words. Fixed - the two editors are separate (key pitch/site), an untouched draft follows the saved record, a Save with no words never replaces words, and a site already blanked shows "Some of the website's words are missing here" with one button "Bring the words back" (newest earlier save that had them, else the pitch preview; anything written since kept; Undo works). verify-site-words-in-os, 16 checks, drives the real OS.
verified: 2026-12-20
---

## What he saw (2026-12-20, Sun ~9:30pm Phoenix)
Screenshot of Springbok's Website tab, Words: Second button, Closing headline, Closing line, Contact form button, About page
headline, Title/Description in Google all empty; Services, Why choose us, How it works, Questions only "+ Add"; About story
and the moving strip empty; "Save to the website" greyed; "Undo the last save" offered (so there had been saves).

## Cause (reproduced, not guessed)
- The Website tab renders `<SiteEditorCard pitch/>` while the client has no website words (the preview to pitch) and
  `<SiteEditorCard/>` once it does. React kept the SAME instance across "Make it their website", so its draft was the
  preview-stage one: `content: {}`.
- The draft only refreshed when it matched the NEW saved version (`if(!dirty)`), which a stale draft never does. So it
  stayed blank and read as "Not saved".
- Saving from there (to keep a photo pick, a review, Meet the doctor) wrote `content: {}` over the real words. That is how
  Springbok's Words ended up blank with Save greyed.
- Harness: the real index.html in Chromium with a stand-in for supabase-js (window.supabase.createClient -> fake chainable
  query, auth session), functions routed to stubs. Same approach as the test; reusable for any OS-screen bug.

## Fix (index.html)
1. `key="pitch"` / `key="site"` on the two `<SiteEditorCard>`s: separate instances, separate drafts.
2. `baseJson` ref: the draft follows the saved record whenever it still equals what it started from; only his own edits
   hold it back (his unsaved typing is never thrown away by a refresh).
3. Save guard: `keepWords` - a draft with no services and no story never replaces a site that has them.
4. Recovery: `seWordsBack(client)` finds what is missing (services, why, process, faqs, marquee, story, and any empty
   hero/cta/seo/about line) in the newest `website.history` snapshot that has words, else `pitchSite.content`; current
   non-empty fields win. Banner + "Bring the words back" saves it in one press with a history snapshot (Undo works).
5. Needs card services rewording used `client` from before a multi-second await; now reads the latest record.

## For Springbok
Open their Website tab: the amber box appears; press "Bring the words back". Their earlier save (or the preview the site
came from) still holds the words. I have no live data access, so this was proven on a stand-in, not their record.
While the words are blank the site itself shows fallback lines ("Ready when you are.", one generic service) or "almost
ready" (no headline). `siteMissing` now also reports "No services are written for the website" (it used to compare the
pages with the saved list, so an EMPTY list passed), so "Put it live" refuses and the 9:01am site-health check alerts on a
live site in that state. Pinned in `verify-site-everything-shown` (rule off: 1 fails).

## Tests
`tests/verify-site-words-in-os.mjs` (16): his exact path (preview -> Make it their website -> Words shows every service,
headline, story, buttons, Save greyed), words saved elsewhere reach an open editor, his typing survives a refresh, the
blanked-site recovery (all parts back, newer headline kept, Undo saved, notice gone), healthy site no notice. Old effect +
no keys: 6 fail. No save guard: 1 fails. Skips the browser part if unpkg is unreachable.

## Follow-up the same night (2026-12-20, ~10:30pm Phoenix)
Bryson after pressing "Bring the words back": the red "No services are written" warning stayed although the services were
there, and "i also updated one of the services and pressed save and rebuild the website and it didnt show the saved things
only the old stuff".
- **Stale warning:** the site check (`chk`) re-ran only when photos/reviews/people changed (`chkKey`), never the words. So
  the check made while the words were blank kept saying "No services". `chkKey` now starts with draft.content, layout,
  blocks.
- **"Only the old stuff":** the "Preview to pitch" card stays on the Website tab after adoption, and its link (and Open the
  preview) drew `pitchSite.content`, the preview's FIRST copy, never the real website he edits and saves. Its "Rebuild"
  rewrote that old copy again. So his saves were real but every way he looked at them showed the old preview. This is very
  likely also what he saw in the first report ("saved to the website" = the pitch link).
- Fix: `pitchClientOf` (netlify/lib/demo-site.mjs) uses the client's own website (content, blocks, layout, theme, mode,
  stock) once `ownSite(c)` (website words with services) is true, so the link already texted to the client shows the real
  site. The pitch card then says "This is their website now..." and drops Make it their website, the design/colour pills
  and Rebuild (they only changed the old copy). verify-site-words-in-os now 21 checks (pitchClientOf without ownSite: 2 fail).

## "Email them the preview" said "Build the site first" (2026-12-20, ~10:45pm Phoenix)
Springbok's Website deal card: Build ticked "Built.", but "Email them the preview" kept answering "Build the site first, so
there is something to look at." The server's built test is content + `website.previewKey` + landingSlug, and ONLY "Build
the website" ever made `previewKey` (the private ?preview= link the email, portal and "Copy the 3 designs" use). "Make it
their website" and a demo's "They want it" copied the words but never made a key. Fixed: both now set `previewKey`; the
Website tab gives any site with words and no key one when it opens (heals Springbok); and website-deal.mjs makes one
server-side for any action when the site has words but no key, kept on the record by `save` (base0 -> base). Checks in
verify-site-words-in-os (25; heal off: 1 fails).
