---
name: media-image-use
topic: Client Media
task: switch any uploaded image between photo and logo, or use one image as both the logo and a photo, from the OS or the client portal
keywords: [photo to logo, logo to photo, both, image use, media-image-use, applyImageUse, isLogoImg, isPhotoImg, logoEntryOf, imageUseOf, dropLogo, action=use, mediaUse, handleMediaUse, brandLogo, mediaLibrary, media-use select]
status: verified
summary: 2026-11-30. Bryson - "I also want an easy way to move images from regular images to logo and vise versa I also want the option to be able to use one image for both the logo and a regular image". Every photo and logo now has a Photo / Logo / Both switch, in the OS Client Media gallery (three buttons per image) and in the client portal's Your Photos & Video list (a dropdown). Both = the image is the logo AND one of their photos. Choosing Logo or Both makes that image THE logo everywhere (website, landing page, emails, portal brand kit). Moving the logo back to Photo hands the logo to the next logo in the library, or leaves none. Deleting the logo does the same. Videos and reviews have no switch.
verified: 2026-11-30
---

## How it is stored

- Each library entry keeps its `category` (`photo` or `logo`). `both: true` means it also counts as the other.
- **Never compare the category directly for logos or photos.** Use `isLogoImg(m)` / `isPhotoImg(m)` from
  `netlify/lib/media-roles.mjs`. THE logo is `logoEntryOf(cl)`: the logo entry whose url equals `cl.brandLogo`, else the
  newest logo (the library is newest first).
- `applyImageUse(cl, path, use)` makes the change and keeps `brandLogo` + `brand.logoUrl` right; `dropLogo` hands the job
  on when the logo stops being one.
- Readers switched to the shared helpers: site-render (`photosFor`, `logoOf`), landing.mjs (hero, `libLogo`, gallery),
  portal-brand (logo preview), website-needs (photo count / has logo), site-ai-background (photo list), demo-site
  (keeps logos), generate-landing (labels a Both image "logo and photo" for the AI). biz-email-shell has no imports on
  purpose, so it checks `both` inline. The OS Brand kit card and `wnPhotos` check inline too.

## Server

- `media.mjs?action=use` with `{ path, use: "photo" | "logo" | "both" }`, by portal token (the OS uses the client's
  portal token, like delete). Runs only after the "this file is in THEIR folder or library" path check. Returns
  `mediaLibrary`, `brandLogo`, `brand` so the OS can take them back.
- `action=delete` now also calls `dropLogo` when the deleted file was the logo, so no page links to a deleted file.

## Gotchas

- 🔴 `brandLogo` is NOT a server-owned key, so the OS's next whole-record save would put an old logo back. The OS
  handlers (switch, delete, crop) therefore copy `brandLogo` and `brand` from the server's answer into the local record.
- Cropping keeps `both` on the new file, and if the cropped image was the logo, the logo follows the crop.
- The portal preview cannot switch anything: its fetch wrapper refuses every POST (KB preview-safety).

## Tests

- `tests/verify-media-image-use.mjs` (29 checks). `verify-crop-studio` repointed to the combined crop patch.
