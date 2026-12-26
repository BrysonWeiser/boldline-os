---
name: owner-files
topic: My businesses
task: store private files and videos for one of Bryson's own businesses, save example websites he likes so the AI builds in that direction, and make QR codes for any live website or landing page
keywords: [files, upload files, videos, documents, pdf, private files, my businesses, owned business, example sites, sites i like, websites you like, inspiration, design reference, qr code, qr codes, flyer, print, utm_source qr_code]
status: verified
summary: 2026-12-26: Websites you like also takes SCREEN RECORDINGS (up to 2 videos per example, private); the browser takes still frames (8, or 4 per video) which the AI studies in order, since it reads pictures not video. Bryson 2026-12-13 - "upload files videos etc for my other businesses section", "upload example sites that I like", "make QR codes for those sites and clients sites if they want it". Owned business Overview now has a Files card (any file up to 50 MB, PRIVATE bucket `owner-files`, opened through 1 hour signed links, kept on `client.files`, never in the media library) and a Websites you like card (`client.siteLikes`: link + his note + up to 4 screenshots; the AI "studies" each into plain design notes + closest of our designs; switched-on ones feed the website builder AND the website AI editor as direction only, never copied). A QR code button sits next to every live website (clients and his own) and every published landing page: brand colour if dark enough to scan, PNG + SVG for print, tagged utm_source=qr_code so leads read "QR code".
verified: 2026-12-26
---

- **Function:** `netlify/functions/owner-files.mjs` (owner sign-in, record must be `internal && owned`). Actions sign / confirm / open (`thumb` = 240px copy) / delete / study. Never writes the record: the OS saves `files` and `siteLikes` itself, so an open screen can't be raced. Paths are always `<clientId>/files/...` or `<clientId>/likes/...`.
- **Why a separate private bucket:** the media library (`client-media`, public) feeds ads and pages; a PDF or contract there would be offered as an ad picture, and contracts/tax papers must never sit on a public address. Photos and video meant FOR the website still go in the Brand kit.
- **Shared rules:** `netlify/lib/site-likes.mjs` (cleanLike, likesFact, LIKES_RULE, STUDY_PROMPT, parseStudy, fileKind, cleanFile). The OS has a mirror `ofKindOf`; the test runs both.
- **Study:** sync function, Sonnet vision on signed screenshot links + the page's own title/description/headings (fetchPage). Sites that block bots: add a screenshot. 8s budget before a second model try.
- **QR:** qrcode-generator 1.4.4 (MIT) from unpkg, loaded only when a QR opens; test copy vendored at `tests/helpers/vendor/qrcode-generator-1.4.4.js`. Level M, 4-square quiet zone, square modules. Brand colour only when contrast against white >= 4.5. `lead-origin` (and OS mirror LO_SOURCES) labels utm_source=qr_code as "QR code (print)", not paid.
- **Not done:** deleting a business does not clear its stored files (the same is true of client-media today). Client portal has no QR button; Bryson makes it in the OS and sends it.
- **Test:** `tests/verify-owner-files.mjs` (64 checks, browser at 390/768/1280/1600).

## 2026-12-26: screen recordings of sites he likes (Bryson: "upload example websites and videos of websites that i like")
- `siteLikes[].videos` (VIDEO_MAX 2) + `frames` (FRAME_MAX 8, jpg/png/webp only), both under `<id>/likes/` in owner-files.
- OS `ofVideoFrames(file,n)`: <video> + canvas, n evenly spaced stills, 25s cap; a video the browser can't decode (some
  iPhone HEVC .mov) yields none and he's told to add screenshots. Card shows a "Video" tile (opens the recording) + stills.
- owner-files `study` sends shots then frames, telling the model the frames are in scroll order. Remove deletes all three.
