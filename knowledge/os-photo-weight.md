---
name: os-photo-weight
topic: Client Media
task: keep the OS fast after photos are uploaded - shrink photos before upload, show small previews, serve website photos at a sensible size
keywords: [laggy, slow, photos, upload, osShrinkPhoto, osThumb, sitePhoto, render/image, resizer, thumbnail, preview, phone photo size, bkUpload]
status: verified
summary: 2026-12-01. Bryson - "i just uploaded 6 photos and now the whole os is laggy". The OS Brand kit upload stored phone photos as-is (3 to 12 MB, 4000+ px) and every OS preview (brand kit strip, Client Media gallery, website builder pickers, Google photos, demo media) loaded the FULL file even at 64px. Now (1) `osShrinkPhoto` shrinks a photo to 2000px JPEG 0.86 in the browser before `bkUpload` sends it (category photo only; logos, SVG, GIF, video untouched; measured 5.6 MB -> 0.71 MB), (2) `osThumb(url, w)` rewrites our storage URLs to Supabase's `/render/image/public/` resizer for every preview, (3) site-render's `sitePhoto` serves a client's own website photos at 1600px through the same resizer (the landing page already did, KB landing-image-weight). Photos already uploaded are fixed by (2) and (3) without re-uploading.
verified: 2026-12-01
---

## Notes

- Only URLs containing `/storage/v1/object/public/` are rewritten; Pexels and anything else pass through.
- A photo larger than 2000px is ALWAYS shrunk, even if the JPEG comes out bigger in bytes than the original (a synthetic
  PNG did); only an already-small photo keeps the original when the re-encode is not smaller.
- Website export (KB demo-sites) copies the resized images, which keeps the zip smaller; `extOf` strips the query.
- Tests: `verify-brand-kit` (shrink, previews, website), `verify-demo-media` looks for the resized address.
