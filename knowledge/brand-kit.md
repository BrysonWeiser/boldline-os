---
name: brand-kit
topic: My Businesses
task: set a business's exact brand colours (typed, picked, or read from an uploaded file such as a brand guide PDF, logo or picture), fonts, logo, photos and video from the OS; make the website, landing page and emails use them
keywords: [brand pack, zip upload, one big file, everything at once, font files, @font-face, fontFiles, bkUnzip, bkSortPack, verify-brand-pack, brand kit, brand colours, brand colors, hex, rgb, brand guide, pdf, logo upload, svg colours, palette, photos, video, media library, upload, brandKit, brandColor, bkParseColor, bkPalette, bkUpload, BrandKitCard, read-brand, brand-kit.mjs]
status: verified
summary: 2026-12-22: "Everything at once" - drop a brand folder, a .zip or many files on the Brand kit card; the OS sorts logo/photos/videos/font files/brand-guide PDF/colour codes, shows what it found, adds on one press; uploaded font FILES now load on the website and landing page (@font-face). 2026-10-09: now also on every CLIENT's Assets tab (read-brand works for any client). 2026-10-09 update: fonts, second and accent colours, and before-and-after sliders are now LIVE on the website and landing page. Bryson, 2026-10-09 - "i need a way to import my businesses or other businesses brand colors not by seeing their website but by being able to upload a file and or type in the actual colors as well as uploading images videos etc like how they would if they were an ad client for their landing page" and "work only on the my business part first ... then we will go to clients side". Built a Brand kit card on an owned business's Overview tab - main/second/accent colours (typed in any common form, colour picker, or tapped from colours found in a file), fonts, logo upload, photos and video upload into the same media library an ad client's portal uses. Files - an SVG's own colours, a picture's exact main colours sampled in the browser, a PDF brand guide (or picture) read by the AI for printed HEX codes and named fonts. Saving makes the main colour win on the website, landing page and emails. Clients' side is next.
verified: 2026-10-09
---

## What he asked (2026-10-09)

- "i need a way to import my businesses or other businesses brand colors not by seeing their website but by
  being able to upload a file and or type in the actual colors as well as uploading images videos etc like
  how they would if they were an ad client for their landing page."
- "work only on the my business part first for building then once we finish that we will go to clients side"

**Clients' side: DONE 2026-10-09.** The card is on his businesses' Overview tab and every client's Assets tab.

## Where

The **Brand kit** card is on an owned business's Overview tab, below Business portal and above Customer
emails. The Customer emails card no longer has its own logo, colour and website fields; it shows a preview
and points to the Brand kit.

## Colours

- **Main, second and accent colour** slots. Tap a slot to highlight it.
- Each slot takes a typed code: `#1D4ED8`, `1D4ED8`, `#abc` or `rgb(29, 78, 216)`
  (`bkParseColor`, the same rules as `parseColor` in `netlify/lib/brand-kit.mjs`, and verify-brand-kit
  runs both). A bad code turns red and is never saved. A colour picker sits next to each slot.
- **"Get colours from a file":**
  - **SVG:** its own fill, stroke and stop colours, with brand colours before black, white and greys
    (`bkSvgColors` and `svgColors`).
  - **Picture:** sampled in the browser (`bkPalette`). Pixels are bucketed, and each bucket returns the
    AVERAGE of its real pixels, so a flat colour comes back exact (an earlier version rounded #0F766E to
    #007766). Buckets under 2% are edge blends and are dropped. Greys go last, and near-duplicates are
    skipped.
  - **PDF or picture:** uploaded to `client-media/<id>/brand-file/` (signed upload, NOT added to the
    media library). Then `biz-email` `read-brand` sends it to the AI by URL (claude-sonnet-5-5, falling
    back to claude-sonnet-5) with `BRAND_READ_PROMPT`: use printed HEX codes exactly, never guess a font.
    `parseBrandRead` keeps only real HEX codes, no repeats, at most 8, with names and fonts as plain
    words.
  - 🔴 **Only a path inside this business's own folder** is read, only PDF/PNG/JPG/WEBP/GIF, only for an
    owned business, and only when signed in.
- Colours found show as swatches. Tapping one fills the highlighted slot and moves to the next.
- **"Pull from website"** (the old sniff) moved here. It still runs once on first open when the business
  was added with a website.

## Fonts (live on the website and landing page since 2026-10-09)

- **Where they come from:** headings and body fields. The AI fills them only when a file names them.
- **How a name is checked:** `netlify/lib/brand-style.mjs` `brandFonts` accepts letters, digits and
  spaces only (anything else is ignored).
- **How they load:** two Google Fonts stylesheets per font. The plain one always exists for a Google
  font. The `400;600;700` one may not exist for a single-weight display face, and if it fails it only
  costs that one request.
- **Fallback:** `withFont` puts the kit font first and the design's own font behind it, so a name that
  is not on Google Fonts falls back quietly.
- **Website:** site-render `typeOf(theme, cl)` is used by `css` and by `siteBrandKit` (so a landing page
  that borrows the website kit gets the fonts too).
- **Landing page with no website design:** gets its own override CSS.
- **No kit:** no font requests at all, and the design's fonts are used.

## Logo, photos, video

- `bkUpload` uses the same `media` sign, PUT and confirm path as an ad client's portal, with the
  business's `portalToken` (owned businesses have one from `makeInternalClient`).
- **Logo:** goes in as `category:"logo"` and also sets `brandLogo` and `brand.logoUrl`, so the website
  (mediaLibrary logo), landing page (`brandLogo`) and emails (`brand.logoUrl`) all use it.
  `bizBrand` also falls back to a library logo. Uploading a logo with no kit yet offers its colours as
  swatches.
- **Photos and video:** several at once, sorted into `photo` or `video` by file type, with the pixel size
  recorded for photos. The card shows the last 8 and links to the Assets tab to crop or remove them.
  Files must be under 50 MB (storage limit).

## Verification

- `tests/verify-brand-kit.mjs` (27 checks).
- Driven in a browser on laptop and phone: uploading a two-colour PNG gave exactly #0F766E and #F59E0B,
  and tapping a swatch filled the slot. No sideways scroll.

## 2026-11-04: every preview in the business's own colours, read off its current website
Bryson: *"make sure any previews are done in the brands colors using anything we can from their website. Right now
it's not using the brand colors for every preview"*. Two real gaps: demos never read the prospect's site at all, and
pitch previews (KB demo-sites) DROPPED the client's Brand kit, typed colour and logo.
- `netlify/lib/brand-scrape.mjs` `brandFromSite(url)`: the home page plus up to 3 of its own stylesheets (toolkit
  sheets like bootstrap, font-awesome, wp block-library skipped) and its logo if it is an SVG. Scores colours: logo
  fills 30, theme-color 40, `--primary/--brand/--accent...` variables 14, button colours 6, everything else 1.
  🔴 Toolkit defaults (Bootstrap 3/4/5 incl. hover and border shades, WordPress presets, Elementor) never count:
  chemdry.com read as Bootstrap's link blue before that. Greys, near white and near black never count. Also the logo
  (image files only) and Google fonts. Public https only (safePublicUrl, every redirect re-checked), 7s timeouts.
  Nothing usable returns null and the design keeps its own colours (no guessing).
- Stored as `siteBrand` on a client (server-owned) and `demoSite.brand` / `pitchSite.brand` on previews.
  `currentSiteOf`: prospect `domain`, a typed `website` string, `websiteUrl`, portal `websiteIntake.domain`, their own
  domain before our site is live on it. Never social profiles, directories, BoldLine or internal addresses.
- 🔴 Hand-set always wins: brandColorOf puts siteBrand LAST (after Brand kit, website.brandColor, brandColor, landing
  page colour); its second/accent colours only come along when the main colour is also theirs; kit fonts beat its
  fonts; an uploaded logo beats its logo.
- Read automatically when a demo, a pitch preview or a client's real website is built (real builds at most every 30
  days). "Use their website's colours" on both preview cards re-reads without rewriting the words, and asks for the
  address when the OS doesn't know it.
- Spot-checked live: servpro.com orange, rotorooter.com navy + red, stanleysteemer.com yellow, twomenandatruck.com
  yellow; chemdry.com gives nothing (all toolkit colours), so its preview keeps the design's own.
- `tests/verify-site-brand.mjs` (24 checks, 4 mutations caught).

## 2026-11-30: the CLIENT PORTAL gets the full Brand kit (Bryson: "they need to be able to add their brand colors and see all the options I see. Right now they only see the option to upload images")
- Card: `netlify/lib/portal-brand.mjs` (`brandKitCardHTML`, `BRAND_KIT_CSS`, `BRAND_KIT_JS`), in the Account tab above
  "Your Photos & Video". Same options as the OS card: 3 colour slots (picker + typed code, red when bad), Get colours
  from a file (SVG/picture in the browser, PDF/picture read by the AI), Pull from website, fonts, logo, before and
  after pairs. Plain words, no dashes, no emojis.
- Server: shared `netlify/lib/brand-read.mjs` (fetchPage, sniffBrand, readBrandFile, cleanBrandKit, applyBrandKit,
  underDailyCap). The OS's biz-email `sniff`/`read-brand` now call it too. Portal POST actions: `brandKit` (cleaned,
  applied exactly like the OS save, commLog + blue alert), `readBrand` (own brand-file folder only, 10/day),
  `sniffBrand` (10/day; takes their site's logo if they have none), `beforeAfter` add (both photos must already be in
  their library) / remove. media.mjs `confirm` with category logo now also sets `brandLogo` + `brand.logoUrl`.
  Daily caps live on `cl.portalUse`. Preview can't save (portal fetch wrapper blocks POST).
- Known trade-off: `brandKit` is not server-owned (the OS card writes it), so if Bryson has the client open in the OS
  while they change their kit, his next OS save can put back the older kit. Reload the client before editing it.
- Guard: tests/verify-portal-brand-kit.mjs (23 checks, mutations caught). Driven at 390/768/1280/1600, no sideways scroll.
- Same day: the portal Website tab now also appears for a COMPLETE client once their agreement is signed
  (`hasWebsite` in portal-website.mjs; their website is in the one Complete agreement, so `agreementLive` never saw it).
  Their tab says the site is included and shows no build payments. Ads clients already got the tab as soon as a
  website agreement was sent.

## Gotcha: "The site answered 403" (2026-11-30)

- Some sites (Springbok Wellness's included) have security that turns away automatic visitors, so Pull from website
  gets a 403 and can't read their colours. Not a bug on our side. The old message showed the raw code; `fetchPage` in
  `netlify/lib/brand-read.mjs` now says in plain words that the site blocks automatic visits, and points to Get colours
  from a file (upload the logo or a screenshot of their site). The daily site colour read (KB landing-contact-ways)
  hits the same wall for such sites and simply records an empty read.

## Gotcha: "Upload photos or video" silently did nothing (2026-12-01)

- Bryson: photos picked on his phone (and then on PC) never uploaded, no error. The Brand kit card's file button
  (`fileBtn` in index.html, `multiple` for photos/video) passed the input's LIVE FileList to the handler and then cleared
  the input (`e.target.value = ""`, so the same file can be picked again). Clearing empties a live FileList, so the
  handler always saw zero files and returned quietly. Single-file buttons (logo, brand file) were fine because they
  took `files[0]` out before clearing. Fix: copy first, `[...(e.target.files||[])]`. Proven in Chromium (old 0, fixed 1)
  and pinned in `verify-brand-kit`. General rule: never hold `input.files` past a reset of that input.

## 2026-12-22: Everything at once (one file for the whole brand)
Bryson: "for the my business section in the os we made a way to upload brand colors but I also want a way to quickly
upload images fonts etc. from one big file". Built on the Brand kit card (so it is on his businesses' Overview tab AND
every client's Assets tab), at the top under "Everything at once".
- **In:** drop a folder (walked through subfolders, up to 2000 files), drop or pick a `.zip`, or pick many files at
  once. A zip is opened IN THE BROWSER with no library: `bkUnzip` reads the central directory at the end of the file
  and unpacks one entry at a time with the browser's `DecompressionStream("deflate-raw")`, so Mac zips (sizes only in
  the data descriptor) work. Not supported: ZIP64 (over 4 GB) and encrypted entries (listed as left out).
- **Sorting (`bkSortPack`):** a picture or SVG with logo/wordmark/brandmark in its path is a logo candidate; the MAIN
  one wins (SVG > PNG, minus 6 for white/reversed/mono/icon/favicon/social, plus 1 for primary/main/full/colour);
  the rest are listed as "another version of the logo". Other SVGs are icons (left out). Pictures = photos (max 40),
  mp4/mov/m4v/webm = videos (max 6, under 50 MB). The PDF whose name says guide/brand/style/identity is read by the
  AI ("read-brand", uploaded to brand-file, never the library). Hex/rgb codes in txt/md/css/json/csv are colours.
  HEIC is left out with "save it as a JPG". `__MACOSX`, dotfiles, Thumbs.db ignored. **Every unused file is listed
  with its reason** ("N files left out").
- **Fonts:** `bkFontInfo` reads family + weight from inside TTF/OTF/WOFF (name table 16/1, OS/2 usWeightClass,
  fsSelection italic bit; WOFF tables unpacked with `DecompressionStream("deflate")`; an `fvar` table means a
  variable font = weight "100 900"). WOFF2 is Brotli, so it is read from the FILE NAME (`bkFontFromName`,
  "OpenSans-SemiBoldItalic" = Open Sans 600 italic). `bkPickFonts`: two typefaces at most, italics never, up to 4
  weights each in the best format (woff2 > woff > otf > ttf). A name with display/heading/title/poster/script goes on
  headings; otherwise body text is the fuller family with a regular weight and a bold-only family is the heading
  face (first build put Oswald on body text; fixed). He can Swap them.
- **Shown first, added on one press:** a panel with a checkbox per part (logo, photos with the "Photos of" picker,
  videos, fonts with Swap, up to 3 colours labelled Main/Second/Accent) then "Add all of it". Reading adds NOTHING
  (pinned). On add: logo/photos/videos go to the library; font files upload to `<id>/font/` with confirm:false (never
  the library) and their public address is the signed upload URL with `/object/upload/sign/` changed to
  `/object/public/` and the token cut off (bkUpload now returns `publicUrl` for confirm:false uploads). The kit is
  then saved straight away: colours replace the current ones, font names set, `brandKit.fontFiles`
  [{family, weight, url, name}] (max 12; files of other families kept).
- **Pages:** `brandFonts()` (brand-style.mjs) now returns `faces`: an @font-face per uploaded file for the chosen
  heading/body font, and Google Fonts is only asked for a font WITHOUT files. Website (`fontFaces` in typeOf, site-
  render head) and landing page (`BF.faces`) put it in a `<style>`. Only https addresses ending in a font extension
  and plain weights reach the page.
- **Saving elsewhere keeps the files:** the OS "Save the brand kit" and the portal's `applyBrandKit` now spread the
  existing brandKit first.
- `tests/verify-brand-pack.mjs` (67 checks; builds real zips, regular and Mac-style, and real TTF/WOFF bytes) plus 12
  deliberate breaks, all caught. Driven in a real browser at 1280 and 390 with a real zip: no errors, no sideways
  scroll, kit + library + font files saved.
- Font licences: a paid font (Gotham etc.) may need a web licence to be put on a website. Not enforced; worth a word
  to the client if a pack has paid fonts.

**2026-12-31, Replace one photo of a before/after pair in place (Bryson: "for the before and after of the engine bay the
after image still has the lines on it", then "the original photo does not have those white lines").** The website draws
all six pairs with the same slider (`beforeAfterHTML`, raw stored URLs, no resizer), and his earlier screenshot showed the
lines on that one photo in the old three-up layout too, so the stored COPY differs from the original on his phone (how it
got that way is not visible from here: no storage access). Brand kit pairs now have **Replace before / Replace after**
(uploads through `osKeepPhoto` + `bkUpload(..., "before-after")`, swaps that one URL in place so the order and any AI-built
picker that follows the order stay right; the old photo stays in the library) and each thumbnail opens the stored file full
size in a new tab so a bad copy can be spotted. Pinned in verify-before-after-upload.

**2026-12-31 (later), the real cause: the SLIDER, not the photo (Bryson: "the photo is fine its after i use the slider on
that one image").** Dragging left ghost lines (old positions of the white divider) on the engine bay photo only. The slider
loaded the FULL camera file for both halves (beforeAfterHTML used raw URLs, unlike every other site photo) and moved the
divider with `left`, so each drag repainted a huge photo and Chrome left stale slivers behind. Fixed in brand-style.mjs:
`baCopy` serves both halves through storage's resizer at 1600px (stored files untouched), and the divider moves by
`transform: translate3d(calc(var(--n) * 1cqw),0,0)` on its own layer (`.ba` is an inline-size container; JS sets --n
next to --p; `left:var(--p)` stays as the fallback where container units don't exist). Applies to the website AND the
landing page. verify-before-after-slider drives it at 390/768/1280/1600: divider on the clip edge at 0/23/50/77/100.

**2026-12-31 (later still), the photos VANISHED after that fix (Bryson: "the images arent even showing up now").** Cause:
storage refused the resized copies of his before/after photos (why is not visible from here; other site photos resize
fine), and his AI page sizes each frame by its photo (img position relative, height auto), so with no photo every frame
shrank to ~18px. Reproduced in verify-before-after-slider (render URLs answered 400 + that CSS -> frames 18px tall). Fixed:
each slider img carries `data-raw` (the stored file) and BEFORE_AFTER_JS swaps to it on `error` (or if already broken), so
a refused copy costs nothing. Also: the container-type / cqw divider was taken out (measured: it changed no layout, but it
is not needed); the divider keeps its own layer with `transform:translateZ(0)` and still moves by `left`. 🔴 Lesson: any
photo shown through storage's resizer on a page needs a fallback to the stored file, because a page whose layout is sized
by the photo collapses when the copy fails.

**Confirmed by Bryson 2026-12-31 ("Photos back no lines"):** the fallback + own-layer divider fixed both the vanished photos and the ghost lines on the engine bay slider. Closed.
