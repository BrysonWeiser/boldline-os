---
name: logo-roles
topic: Brand
task: tell the main logo (full name) from the icon logo and other logos, pick each in Assets, and use each in the right place
keywords: [main logo, primary logo, secondary logo, icon logo, logo icon, favicon, browser tab icon, other logos, logo role, Assets, applyLogoRole, logoRoleOf, iconUrl, brandLogo, Meet the doctor, Meet the owner, sePeopleWord]
status: verified
summary: 2026-12-29. Bryson - "in assets i need a way to select primary logo and secondary logo ... a big logo that says the full name and everything and then also other logos that are just the icon". Every logo in Assets (Client Media) now has Main logo / Icon / Other. Main = website + landing headers, pay page, full logo in emails (brandLogo). Icon = browser tab icon on the website AND landing page (new) + top of customer emails (brand.iconUrl, same as KB email-logo-icon). Other = kept, used nowhere automatically. A square logo uploaded next to a wide main logo becomes the icon instead of replacing the main one. Same day - "Meet the doctor" showed for Covet Detailing because "vet" matched "Covet"; fixed (sePeopleWord).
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
