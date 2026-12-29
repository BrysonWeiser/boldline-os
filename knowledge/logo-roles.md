---
name: logo-roles
topic: Brand
task: tell the main logo (full name) from the icon logo and other logos, pick each in Assets, and use each in the right place
keywords: [LogoSlots, headerLogo, set_logo, header logo icon, main logo, primary logo, secondary logo, icon logo, logo icon, favicon, browser tab icon, other logos, logo role, Assets, applyLogoRole, logoRoleOf, iconUrl, brandLogo, Meet the doctor, Meet the owner, sePeopleWord]
status: verified
summary: 🔴 2026-12-29 (newest): "im trying to have the ai replace the logo from the main logo to the icon logo but its saying it cant because the only one on overview tab is the main one so those have to sinc" - Overview and Assets now share ONE panel (LogoSlots: Main logo + Icon + "In the header: Main logo | Icon"), and website.headerLogo="icon" puts the icon in the header of the website AND landing page (logoSourceOf/headerLogoRaw); the AI knows both logos and swaps with set_logo. 2026-12-29 (earlier): every Main logo / Icon / Other press said "Invalid action" - media.mjs's action gate never listed "logo-role"; now MEDIA_ACTIONS, and verify-logo-roles checks every handled and every OS-called action passes the gate. 2026-12-29 (later): "under assets it doesnt let me change the main logo, icons" - the landing page's own logo field (often copied from the old website) won over every Assets choice; now choosing a main logo moves it too, and Assets has a Logos panel at the top (Main logo + Icon slots showing what the pages really show, Upload, Choose from Assets incl. pictures filed as photos). 2026-12-29. Bryson - "in assets i need a way to select primary logo and secondary logo ... a big logo that says the full name and everything and then also other logos that are just the icon". Every logo in Assets (Client Media) now has Main logo / Icon / Other. Main = website + landing headers, pay page, full logo in emails (brandLogo). Icon = browser tab icon on the website AND landing page (new) + top of customer emails (brand.iconUrl, same as KB email-logo-icon). Other = kept, used nowhere automatically. A square logo uploaded next to a wide main logo becomes the icon instead of replacing the main one. Same day - "Meet the doctor" showed for Covet Detailing because "vet" matched "Covet"; fixed (sePeopleWord).
verified: 2026-12-29
---

## Where each one shows
- **main** = `brandLogo` (+ `brand.logoUrl`): website and landing headers, pay page, emails set to "Full logo".
- **icon** = `brand.iconUrl`: `<link rel="icon">` + `apple-touch-icon` on every website page (site-render head) and the
  landing page (landing.mjs head), and the top of emails (emailMark, KB email-logo-icon).
- **other**: stays in the library, picked automatically by nothing.

## Code
- `netlify/lib/media-roles.mjs`: `LOGO_ROLES`, `iconUrlOf`, `logoRoleOf(cl,m)`, `looksLikeIcon(m)` (w/h 0.75-1.33),
  `applyLogoRole(cl,path,role)`. `logoEntryOf` with nothing chosen skips the icon. `dropLogo` skips the icon and prefers a
  wide logo. `applyImageUse`: a logo turned into a Photo stops being the icon; the icon marked Both stays the icon (doesn't
  take over the main logo).
- `netlify/functions/media.mjs`: `action=logo-role {path, role}` (after the path-ownership check); confirm takes an
  optional `role`, else a square logo next to a wide main logo with no icon yet becomes the icon, else main (the old rule:
  every logo upload replaced the main logo); delete clears the icon if it was deleted; confirm now returns brandLogo + brand.
- OS: `osLogoRole` (mirror) near `bkUpload` (takes `role`); Client Media tile shows Main logo / Icon / Other
  (`handleLogoRole`, green); Brand kit logo uploads send `role:"main"`; the crop keeps the logo's role.
- Email full-logo fallback (biz-email-shell) never picks the icon.

## Meet the doctor vs owner (same day)
- Bryson: "Meet the doctor shouldnt be used for every website ... only when applicable like for a chiropractic clinic or
  doctors office". Bug: the OS pattern had `vet\b`, which matched the end of "Covet". Now `SE_DOCTOR_RE` needs each word to
  start a word and only covers doctor-type businesses (chiro, dental, vet clinic, optometry, family medicine...), plus a
  person typed as "Dr."/chiropractor. Massage, wellness, therapy, med spa = owner. The landing People tab offers "Meet your
  doctor" only for those. Visitors were never affected: page defaults are "Meet who you'll be working with" / "Meet the team".

## Tests
- `tests/verify-logo-roles.mjs` (30).

## Later 2026-12-29: "it doesnt let me change the main logo, icons"
- Cause: `logoSourceOf` reads `landingPage.logo` FIRST (both page types), so a logo set there (scraped from the old site)
  beat brandLogo and every Main logo press did nothing visible. Also the email icon (uploaded with confirm:false) and a
  logo filed as a photo had no tile to press.
- Fix: `pointLogoAt` (exported) also moves `landingPage.logo` when it is set; `dropLogo` clears it when that logo goes;
  `applyLogoRole` accepts a picture filed as a photo (turns it into a logo); `logoRoleOf`/`osLogoRole` label Main by the
  logo the pages show. media.mjs answers `landingLogo`; OS `osTakeLogo(client,d)` merges brandLogo/brand/landingPage.logo
  in every handler (use, logo-role, delete, slot upload). bkUpload returns the logo fields.
- OS: Logos panel at the top of the Assets media card (`osShownLogo`, `uploadLogoRole`, `logoPick`), shown even with an
  empty library. Driven in the real OS at 390 and 1400.

## 🔴 "Invalid action" on every logo button (2026-12-29, screenshot)
- media.mjs refused any action not on its gate list, and "logo-role" was never added when the handler was. Tests only
  exercised the pure function and a browser drive with the server mocked, so nothing sent a real request through the gate.
- Fix: `MEDIA_ACTIONS` list; verify-logo-roles parses the handlers (`if (action === "...")`) and the OS calls
  (`functions/media?action=...`) and fails if any is missing from the list. Lesson: when adding an action to a function
  with an allow-list gate, add it to the gate and pin it.

## 🔴 2026-12-29: the AI couldn't swap to the icon, Overview only showed the main logo
- Bryson: "im trying to have the ai replace the logo from the main logo to the icon logo but its saying it cant because the
  only one on overview tab is the main one so those have to sinc". Causes: the AI was told only "Logo: yes" and "the logo
  stays exactly as it is", with no way to change it; the Overview brand card had its own single-logo box that worked out
  the logo differently from the Assets panel.
- Now: `LogoSlots({client,onUpdate,onUploaded})` in index.html is the ONE panel, used by the Overview brand card and the
  Assets media card (Main logo slot, Icon slot, Upload, Choose from Assets, and "In the header of the website and landing
  page: Main logo | Icon", Icon disabled until one exists). Overview passes `onUploaded` to offer colours from a new main logo.
- `website.headerLogo: "icon"`: `headerLogoRaw` in logo-cutout.mjs puts `brand.iconUrl` first, so `logoSourceOf` and
  `logoKeptOf` (website header, landing header, {{logo}}) all show the icon; no icon = the main logo. Emails unchanged
  (they have their own choice, KB email-logo-icon). The icon is now in `blLogoUrls` so its background gets cleaned too.
- AI: facts say whether there is a main logo and an icon; op `set_logo {value: main|icon}` sets `draft.headerLogo`
  (skipped with "Upload one in Assets under Logos" when there is no icon); state says which the header shows. The editor
  previews it, Save writes it, the undo snapshot keeps it.
- Tests: verify-logo-roles (45), verify-site-custom-pages (126). Panel driven at 390 and 1400: picking an icon in Assets
  shows in the Overview panel at once; the header choice sets website.headerLogo; no side scroll.
