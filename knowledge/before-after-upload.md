---
name: before-after-upload
topic: Brand
task: add before-and-after pairs from one file (zip, many photos, or a side-by-side picture) in the Brand kit
keywords: [before and after, before after, upload file, zip, side by side, collage, split, pairs, Brand kit, baPairFiles, baSplitImage, readBaFile]
status: verified
summary: 2026-12-29. Bryson - "make it so i can upload a file with before and after images". Brand kit card > Before and after > "Upload a file of before and afters" takes a .zip, many photos at once, or one side-by-side / top-and-bottom picture. The OS pairs them (same name apart from before/after, Before/After folders, else in order; a lone picture is cut in half), shows every pair with Swap / Leave this one out / caption, and uploads nothing until "Add N pairs". Max 6 pairs on a page; every skipped file says why. Earlier the same day he said he couldn't add before/afters on mobile, then "nevermind"; the new flow was driven at 390/768/1280/1600 with no sideways scroll.
verified: 2026-12-29
---

- Code (index.html, inside the BRAND-PACK markers so verify-brand-pack still evaluates it): `baSide`, `baKey`,
  `baCaption` (shared name as caption, never "IMG 4031"), `baPairFiles(entries, room)` -> `{pairs, split, skipped}`,
  `baSplitImage(file)` (wide >= 1.2x: left before / right after; tall: top / bottom; halves max 1600px JPEG; square -> null).
- BrandKitCard: `readBaFile` (uses `bkPackEntries`, so zips open; uploads nothing), `swapBa`, `dropBa`, `capBa`,
  `addBaFound` (each photo through `osShrinkPhoto` then `bkUpload(...,"before-after")`, `beforeAfter` kept to 6).
  The hand-picked pair form stays below as "Or add one pair by hand".
- HEIC files inside a zip are skipped with a reason (iPhone's picker converts picked photos to JPG itself).
- Test: tests/verify-before-after-upload.mjs (19, incl. a real-browser split).
