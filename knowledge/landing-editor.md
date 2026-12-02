---
name: landing-editor
topic: Landing Pages
task: edit an AI-made landing page by hand in the OS - move or hide sections, pick the top photo, choose / swap / order gallery photos, change the words - with Save and Undo
keywords: [landing editor, edit this page, move sections, hide section, sectionOrder, hiddenSections, galleryPaths, heroPath, heroPicked, swap photo, gallery order, landingPageUndo, undo last edit, LandingEditor, LANDING_KEEP_ON_REGEN, regenerate keeps edits]
status: verified
summary: 2026-12-02. Bryson - "Add the option to manually edit the landing pages that the ai makes. I want to easily be able to move things or change pictures to other pictures in the gallery". New "Edit this page" on the client's Landing Page card (OS) with three tabs - Move sections (up/down arrows, Hide/Show, form always last), Photos (tap any photo to make it the top photo; "Pick them myself" for the gallery, then Swap / up / down / Remove / tap to add, up to six; "Let the page pick again"), Words (headline, line under it, button, Why choose us lines, three steps, questions). Edits a draft shown in the preview (redrawn ~0.65s after typing stops); Save asks first when the page is live, strips long dashes, and keeps the previous five versions on `landingPageUndo` for "Undo last edit". Regenerate now KEEPS hand edits and the live design (it used to drop `mixLive`, quietly reverting a page put live on the new design).
verified: 2026-12-02
---

## Data the page reads (landing.mjs)

- `landingPage.sectionOrder` (keys: proof, beforeAfter, benefits, reviews, steps, gallery, about, faq, offer): his order
  first, then anything not placed in its usual spot. `hiddenSections`: never shown. `galleryPaths`: the gallery's photos
  in order (only ones still in the library). `heroPath` + `heroPicked`: his top photo, kept across Regenerate.
- The OS list order mirrors the server's default (`leDefaultOrder`, same FNV seed and order table) so the list matches
  the preview before he moves anything.

## Tests

- `tests/verify-landing-editor.mjs` (13): page follows the settings; Regenerate keeps them; a real browser click-through
  of the editor (React UMD vendored in `tests/helpers/vendor/`) through move, hide, top photo, gallery swap/reorder,
  words, Save (confirm on live), Undo.
