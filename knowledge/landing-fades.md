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
