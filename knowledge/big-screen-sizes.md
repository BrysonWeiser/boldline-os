---
name: big-screen-sizes
topic: Client sites
task: make the logo, phone number and small details on landing pages and websites big enough on a laptop or big monitor
keywords: [big screen, desktop sizes, logo too small, phone number too small, header, blogo, hdr-cta, BIG_SCREEN_CSS, SITE_BIG_CSS, wide monitor, 1920]
status: verified
summary: Landing pages (BIG_SCREEN_CSS in landing.mjs) and websites (SITE_BIG_CSS + HPH_CSS in site-render.mjs) grow their header from a laptop up. Landing logo 30px tall on phones, 46px from 1024px, 54px from 1500px; phone pill 13.5px to 16.5px to 18px; the small label over the headline, section labels, subheadline and main button grow too. Website logo 34px to 44px to 52px, phone 14.5px to 16.5px to 17.5px, links and header button larger, header 84px tall from 1500px. Phones unchanged. verify-big-screen drives both in a browser (classic + new design, all four website designs at 1024 to 1920) and checks sizes, that the top bar stays on one line, and no sideways scroll.
verified: 2026-12-07
---

**Ask (Bryson, 2026-12-07, Springbok's landing page full screen on a ~2000px monitor):** "make sure for computer for landing pages and websites that the number and the logo and other details are big enough".

**Found along the way:** a landing page on the new design with NO benefit lines crashed (the bento benefits version read the first line of an empty list), so the whole page failed to render. Fixed: bento needs at least one line, and a page with no benefit lines now has no "Why choose" section at all instead of a heading over nothing. Pinned in verify-landing-mix.

**Where to tune:** the two constants named above. Keep the website header height in step with the hero's top padding if it is raised past 84px.
