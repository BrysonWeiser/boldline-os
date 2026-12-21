---
name: phone-format
topic: Websites
task: make client websites and landing pages look right on a phone and tablet (spacing, page headers, photo sizes, galleries, tap targets), and the browser test that keeps them that way
keywords: [mobile, phone, tablet, phone layout, mobile formatting, properly formatted, empty space phone, big gaps, page header empty, photo too tall, gallery one per row, tap target, PHONE_CSS, verify-site-phone-format, responsive websites, landing page mobile]
status: verified
summary: 2026-12-20. Bryson sent Springbok's Editorial site on his phone and asked that every website and landing page is properly formatted on mobile, not just PC. Fixed on phones/tablets - website sections 160px apart (now 120), landing sections 128 (now 96), inner-page headers kept their desktop height (62% of the screen, mostly empty; now sized to their words up to 900px), "Step 1" sat ~60px above its title, rail service cards and story photos ran taller than the screen (4/5 -> 4/3 when stacked), the Services page photos stacked one per row in 3/4 frames (now 2 across, square), the gallery spent a screen per photo (now 2 across, first full width when odd), "Meet who you'll be working with" printed twice when the person had no words, and the Editorial and Contact page phone links were too small to tap. Desktop untouched (every rule sits in a max-width query). Pinned by tests/verify-site-phone-format.mjs.
verified: 2026-12-20
---

## What he asked (2026-12-20, Sun ~8:20pm Phoenix)
Screenshot of Springbok's site in the pitch preview (boldline-sites, Editorial) on his phone: a big gap under a paragraph,
a line, "Step Inside Springbok Wellness", then gallery photos one per row, each nearly a screen tall. "Make sure for all
website related things landing pages included not only is it good on pc but also for mobile and everything is properly
formatted".

## How it was found
Scratch harness (not committed): a Springbok-shaped made-up client (7 services with long names, portrait + landscape
photos, 5 reviews, one team photo), every page of all 4 designs + every landing layout and 3 "new design" mixes, screenshot
in 390px strips laid side by side, plus an in-page audit (sideways scroll, off-side text, tiny text, small tap targets,
photos taller than the screen, empty stretches).

## The fixes (all phone/tablet only)
- site-render `css()`: `.sec` padding min 80 -> 60; `.step` on phones one column, gap 6, number margin 0.
- site-render `PHONE_CSS` (exported, appended LAST in the page `<style>` so it beats every design):
  - <=900: `.page-hero` min-height 0 with 128px top padding (112 on phones); Editorial call link `.edh-rt` 44px tap area.
  - <=880 (where `.split` stacks): story photo and Editorial `.ed-fig` 4/3, the one-person "Meet" photo max 440px wide.
  - <=700: footer top gap 110 -> 48; Contact page `.info dd a` 44px tap area; Services page `.gal` 2 across, square,
    third full width 16/9.
- `.rc` (rail service cards) 4/3 under 700px. `WG_CSS` gallery under 560px: 2 across, gap 10, first full width when odd
  (any-count still holds: every row fills).
- One-person "Meet" section with no name/role/bio: only the heading, no duplicate eyebrow.
- landing.mjs `STD_CSS` `.sec` min 64 -> 48.

## Test
`tests/verify-site-phone-format.mjs` (~2s, contexts in parallel): every website page x 4 designs + 4 landing layouts + 3
mixes at 390/768/1280/1600. Fails on sideways scroll, off-side text, a photo taller than 85% of a phone/tablet screen
(heroes and scroll scenes exempt), text under 12px, a button/phone link under 40px tall on a phone, an eyebrow equal to its
heading, a step number more than 24px above its title, a gallery or Services photo set one per row on a phone, section
padding over 64 (site) / 52 (landing) on a phone, an inner-page header taller than half the screen up to 900px. Mutation:
the page with `PHONE_CSS` stripped must fail on 3 of 3 samples.

## Reviews button never counts (2026-12-20)
Bryson: "for all websites and landing pages instead of saying a specific number of reviews just say read more reviews".
The website home reviews teaser said "Read all 9 reviews"; it now says "Read more reviews" ("See the review" when there is
only one). Landing pages had no counted button. The star rating badge ("4.9 from 120 Google reviews") is a different
thing, a trust line, and was left as is. `verify-site-phone-format` fails on any link whose visible text has a number
followed by "review(s)" on any design or landing layout (the old wording fails 4 checks).

## About page: one face is enough (2026-12-20)
Bryson, on Springbok's About page: "the doctor and his description is enough and then below we can add the other stuff but
without a picture." When "Meet the doctor/owner" has a photo, the rest of the story (and "Proudly serving ...") sits below as
a centred text column (`.ab-txt`, max 760px), no second photo. With no team photo the story keeps its photo beside it.
`aboutBody` in site-render (`faceShown`). `verify-site-phone-format` checks every design: the doctor is pictured, no `<img>`
below the people section (cinematic's closing `cn-end` band excluded, it's design furniture), the story text still there.
`faceShown = false` fails 4 checks.
