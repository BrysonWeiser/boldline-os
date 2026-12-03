---
name: landing-light-dark
topic: Landing Pages
task: choose light or dark for a landing page by hand, overriding the website's mode, keeping its colours and fonts
keywords: [light, dark, theme, mode, landingPage.mode, brandTheme, siteBrandKit mode, Light or dark tab, landing editor, Showcase dark only]
status: verified
summary: 2026-12-02. Bryson - "I also want the option to be able to make the landing pages dark or light themed". New "Light or dark" tab in the OS page editor (Edit this page): Automatic / Light / Dark, previewed first, saved with Undo, kept by Regenerate. Stored as `landingPage.mode`; it wins over everything for the landing page only (the website is never changed). With a website design, `siteBrandKit(cl, mode)` hands over the same design in that mode; a design that only has one mode (aurora/showcase are dark only) makes the landing page build the other mode itself while keeping the website's brand colour and fonts. Automatic = old behaviour (website mode, else the client's "Light or dark pages" setting in the edit sheet, else the generated theme).
verified: 2026-12-02
---

## Tests

- `verify-landing-editor` section 2b (5 checks): both directions with a dark-only and a light website, colour and fonts
  kept, Automatic unchanged, no-website clients, the tab and Regenerate.
