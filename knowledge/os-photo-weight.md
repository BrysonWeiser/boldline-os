---
name: os-photo-weight
topic: Client Media
task: keep the OS fast after photos are uploaded - shrink photos before upload, show small previews, serve website photos at a sensible size
keywords: [laggy, slow, photos, upload, osShrinkPhoto, osThumb, sitePhoto, render/image, resizer, thumbnail, preview, phone photo size, bkUpload]
status: verified
summary: 2026-12-29 (later): "I want to make sure its always showing the full image even in the previews" - all 27 OS previews (objectFit cover) now contain + dark backdrop, the client portal file list too; pinned by verify-full-picture-previews (no objectFit cover anywhere in index.html). 🔴 2026-12-29 SUPERSEDES THE UPLOAD SHRINK: Bryson - "make sure when i upload files especially ones with images and or videos that the os keeps the same size and resolution that they are in the file". Every upload now goes up exactly as it is (osKeepPhoto: only an iPhone HEIC becomes a FULL-size JPEG 0.95); crops have no 1600 cap (PNG for logos/PNG/WebP); before-after halves keep full resolution; demo photos untouched. Videos were never re-encoded. Only Websites-you-like screenshots (AI reads only) are still shrunk (osAiShot). Previews still use osThumb and pages still ask storage for a screen-sized copy, so nothing got slower. 2026-12-01. Bryson - "i just uploaded 6 photos and now the whole os is laggy". The OS Brand kit upload stored phone photos as-is (3 to 12 MB, 4000+ px) and every OS preview (brand kit strip, Client Media gallery, website builder pickers, Google photos, demo media) loaded the FULL file even at 64px. Now (1) `osShrinkPhoto` shrinks a photo to 2000px JPEG 0.86 in the browser before `bkUpload` sends it (category photo only; logos, SVG, GIF, video untouched; measured 5.6 MB -> 0.71 MB), (2) `osThumb(url, w)` rewrites our storage URLs to Supabase's `/render/image/public/` resizer for every preview, (3) site-render's `sitePhoto` serves a client's own website photos at 1600px through the same resizer (the landing page already did, KB landing-image-weight). Photos already uploaded are fixed by (2) and (3) without re-uploading.
verified: 2026-12-29
---

## Notes

- Only URLs containing `/storage/v1/object/public/` are rewritten; Pexels and anything else pass through.
- A photo larger than 2000px is ALWAYS shrunk, even if the JPEG comes out bigger in bytes than the original (a synthetic
  PNG did); only an already-small photo keeps the original when the re-encode is not smaller.
- Website export (KB demo-sites) copies the resized images, which keeps the zip smaller; `extOf` strips the query.
- Tests: `verify-brand-kit` (shrink, previews, website), `verify-demo-media` looks for the resized address.

## 🔴 2026-12-29: uploads keep their own size and resolution (supersedes the 2000px shrink)
- Bryson: "make sure when i upload files especially ones with images and or videos that the os keeps the same size and
  resolution that they are in the file".
- `osShrinkPhoto` is gone. `osKeepPhoto(file)` returns the file untouched; an iPhone HEIC/HEIF (browsers can't show it)
  becomes a JPEG at its own width and height, quality 0.95. Used by Assets uploads (bkUpload callers, all categories),
  before-and-after pairs, booking examples.
- `demoPrepPhoto` (website demos): JPEG/PNG/WebP/GIF untouched; anything else converted at full size.
- `baSplitImage`: halves at full resolution; PNG/WebP source stays PNG.
- CropStudio: no 1600 cap; logo or .png/.webp crops to PNG (no white fill, keeps transparency); photos JPEG 0.95.
- Still shrunk on purpose: `osAiShot` for Websites-you-like screenshots only (the AI reads pictures up to a set size;
  never shown on a page).
- Unchanged and why nothing got slower: OS previews use `osThumb` (storage resizer); the website (`sitePhoto`, 1600px
  q78) and landing page (`landing.mjs`, q72) ask storage for a screen-sized copy. The original stays in storage.
- Videos: never re-encoded anywhere (uploaded as-is; ofVideoFrames only grabs stills for the AI).
- Pinned in verify-brand-kit, verify-crop-studio, verify-before-after-upload, verify-demo-media.

## 2026-12-29 (later): previews show the WHOLE picture
- Bryson (screenshot of the before-and-after check cropping each photo): "for some reason the os still isnt showing the
  full picture unless thats just how the preview is. if thats the case I want to make sure its always showing the full
  image even in the previews". The files were whole; every OS preview used objectFit "cover".
- All 27 became `objectFit:"contain"`, with `backgroundColor:"rgba(0,0,0,.28)"` where the style had no background of
  its own. Client portal `.media-thumb` is `object-fit:contain`. Website and landing pages a visitor sees keep their
  own framing (designs).
- `tests/verify-full-picture-previews.mjs` fails on any `objectFit: "cover"` in index.html. A new OS preview must use
  contain. Driven: Assets tiles at 390 and 1400 show a 1:2 test picture whole.
