---
name: landing-fades
topic: Landing Pages
task: no hard edges between sections - shaded sections, the form block and photo heroes fade instead of starting on a straight line
keywords: [fade, transition, hard edge, line between sections, sec.alt, formsec, hero-ov-fade, header border, footer border, marquee lines, gradient background, fadeStyle]
status: verified
summary: 2026-12-02. Bryson, looking at the light/dark screenshots - "I never want it to be one color then another with a distinct line I want it to be a clean fade/transition". Standing rule (CLAUDE.md). landing.mjs `fadeStyle` (both designs, all modes) - `.sec.alt` and `.formsec` backgrounds are vertical gradients from clear to their colour over ~110px and back; the header's bottom border and the footer's top border are gone (header gets a soft shadow); a full-photo hero has `.hero-ov-fade` melting it into the page and 70px more room at the bottom so the text never sits on the fade. New design: the services strip lost its top/bottom lines; the bold look's tinted sections fade too.
verified: 2026-12-02
---

## Notes

- `clear(c)` turns a hex colour into its fully transparent version for the gradient ends (falls back to `transparent`).
- Websites were not changed in this pass; apply the same rule if a hard band shows up there.
- Tests: `tests/verify-landing-fades.mjs` (11).

## Websites too (2026-12-02, "make sure that fix is applied to the websites as well that way we don't have to go back and fix them later")

- site-render `siteFadeCss(theme)`, appended after the theme CSS in every design: `.marq` lines and `.ft` top line
  removed; divider lines (`.ft .fine`, `.sec-h`, `details.faq`, `.step`, `.svc`, `.cn-why li`, `.ed-row`, `.ed-why>div`,
  editorial `.page-hero .copy`) use a border-image that fades at both ends; full-width photos and bands (`.scbg`
  showcase hero, `.fx` aurora backdrop, `.cnh-m` cinematic hero photo, `.pframe` story scene, `.cn-end-bg` closing band)
  get a vertical mask so they melt in; editorial only: `.card` lines fade and `.ctab` becomes a faded band with no
  borders. Rounded cards in the other designs are untouched (border-image would square their corners).
- A full-page screenshot can miss lazy photos (the Aurora story photo looked gone; it loads on scroll). Not a bug.
- `verify-landing-fades` drives all 4 designs x light/dark in a browser (24 website checks); mutation-tested by putting
  the strip lines back (8 failures).
