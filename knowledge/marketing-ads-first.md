---
name: marketing-ads-first
topic: Marketing site
task: change the boldlinemedia.com homepage hero, positioning or what the site leads with (ads vs websites)
keywords: [homepage, hero, ads-first, positioning, serp, google-ad-mock, instagram-ad, h-visual, float-toast, websites-add-on, marketing-site]
status: verified
summary: The homepage leads with ADS; websites are the add-on. The hero shows a sample Google ad on top of a search, the same business as an Instagram ad and a "New call from your Google ad" bubble (all HTML/CSS, labelled as an example). Keep it that way.
verified: 2026-12-21
---

## The decision (Bryson, 2026-12-20)
"I want ads to be the main thing and right now when you go to my website it looks like its for websites unless you
read it." Ads are what BoldLine sells, and websites are optional. Anything on the homepage that a visitor sees before
reading has to say "ads".

## What changed (homepage only, `HOME` in `scripts/build-marketing-site.mjs`)
- **Hero picture:** it used to be a website on a laptop and a phone (`/img/site-hero.jpg`, `/img/site-phone.jpg`, still
  on disk and used elsewhere). It is now:
  - `.browser.serp`: a Google results page built in HTML. The bar reads google.com, the search is "car detailing
    near me", and a gold-ringed **Sponsored** ad for a made-up sample business, *Desert Shine Detailing*, has Call /
    Get a quote / Reviews chips. Greyed organic results sit below it.
  - `.phone.ig-phone`: an Instagram-style sponsored post with the photo `/img/ig-detail.jpg` (560x700, cropped from
    `img/sample/detail-3354648.jpg`) and a gold "Book now" bar.
  - `.float-toast`: "New call from your Google ad, 3m 41s".
  - `.h-cap`: "An example of your ads on Google and Instagram..." linking `/ads/`. Per the content principles it is
    labelled as an example, with no fake client and no fake stats.
- **Copy:**
  - The eyebrow is "Google and Meta ads, run for you".
  - The sub ends "Need a website for them to land on? We build those too."
  - The strip order is Google Ads, Meta Ads, Call tracking, Landing pages, Lead follow-up, Websites.
  - The What-we-do h2 is "Ads that make your phone ring. A website when you need one."
  - The Websites card gets an **Add-on** tag (`.b-tag`) and "Need a new site for your ads to send people to?".
  - The page title is "BoldLine Media | Google and Meta Ads, Managed For You".

## Gotchas
- **The class names were kept on purpose** (`.browser`, `.phone`, `.float-toast`, `.h-cap`) because the scroll
  choreography (`html.mo-pin` rules in `marketing-src/new.css`) and `verify-marketing-motion` and `verify-short-screens`
  drive those exact elements.
- **Container units:** the mock scales with `cqw`, and the container is `.h-visual .serp`. It is not `.serp-body`
  itself, because an element's own cqw padding resolves against its ANCESTOR container. With no ancestor container
  it falls back to the viewport, so at 1600px the padding was 80px and the ad shrank to a small column. `.ig-phone`
  is its own container, but only its children use cqw.
- **Phone (640px and below):** `.h-visual` becomes a container and the toast is pinned at
  `top:calc(62.5cqw + 20px)`, just under the Google frame. Pinned with `bottom:18%`, it overlapped the caption by
  about 8px.
- The serp column is capped at 66% so the tilted phone never covers the ad text.
- **Ad-blocker-safe names:** never use a class, id or file name with `ad`, `ads`, `sponsor` or `banner` as a whole word
  (`verify-adblock-safe`). Ad blockers hide those, so the mock would vanish for exactly the people who block ads. The
  first draft used `serp-ad` / `ad-phone` / `ad-detail.jpg`, and they were renamed `serp-hit` / `ig-phone` /
  `ig-detail.jpg`.
- `verify-sample-sites` used to require the hero to link to `/examples/cinematic/`. That check now requires the
  hero to link to `/ads/` and the Websites card to reach the samples via `/websites/`.
- **Never put notes in HOME as an HTML comment.** The template ships verbatim to the public page. The note lives as
  a JS comment above `const HOME`.

## Verified
- Headless at 390, 768, 1280 and 1600 wide. There is no sideways scroll, the ad fits its frame, and the toast never
  overlaps the caption.
- verify-marketing-pages 238, verify-marketing-motion 61, verify-short-screens 48, plus the full suite.

## Follow-up, 2026-12-21: overlap while scrolling, plus six options waiting on Bryson's pick
- **Bug Bryson spotted:** on a wide screen the hero is held in place while the picture grows (`html.mo-pin`, `--e` 0 to
  1). The old phone transform `translate3d(e*10%, e*-14%)` pushes the taller Instagram phone down over the
  Google-ad strip ("Lead follow-up" hidden).
  - The fix, tried in a preview and not live yet: `translate3d(calc(var(--e,0) * -20%),calc(var(--e,0) * -56%),0)`.
    It tucks the phone inside the Google frame to the right of the ad. Measured at 1440 and 1800 wide, it is clear of
    the ad text and the strip.
  - Measure in the HELD state, not at the top of the page. Scroll about 85% of one screen height to reach e=1.
- **Six preview-only options sent as screenshots** (none live). The script that builds them lived in the session
  scratchpad (`var/build.mjs`). It swaps the hero section of the built `marketing-site/index.html` for each option:
  1. Current design with the fix above.
  2. **Two doors:** a big ads card ("Where most clients start", sample ad plus lead feed) next to a smaller website card
     ("Optional add-on").
  3. **Search first:** a centred "When they search, you're the first call." A search bar types "emergency plumber near
     me", then a "Your ad" result appears.
  4. **Ad, page, call:** three steps ("We run it / We build it / You answer it"), linked by a travelling gold dot.
  5. **The phone rings:** an incoming-call phone with Google, Instagram, Facebook and website chips floating around it.
  6. **Ads / Websites switch:** a toggle (Ads picked by default) showing an example "23 calls this week, up from 17"
     panel, or the website.
- Waiting on Bryson to pick one (or mix headlines and layouts) before anything changes on the live homepage.

## 2026-12-22: direction changed to ADS AND WEBSITES AS EQUALS (supersedes "ads first" once he picks)
- Bryson liked option 5 ("The phone rings") best, then asked for "website and ads up front", without making it seem like
  one or the other, or like one has less value. So the live "Need a website? We build those too." framing is now
  WRONG for him, and the copy has to treat both equally.
- **Four preview-only options were built from option 5 and sent as screenshots** (scratchpad `var/build2.mjs`):
  - **A, Both sides, one phone:** centred. "Ads bring them in. Your website makes them call." Ad chips on the left
    ("Your ads, run by us"), the site on the right ("Your website, built by us"), and a ringing phone between them.
  - **B, Working as one:** "Your ads and your website, working as one." The site on a laptop, the same site on a phone
    with an incoming-call banner over it, and the Google ad in front. On phones it simplifies to the phone plus the ad.
  - **C, Equation:** "One team for your ads and your website." Three equal cards: We run (ads) + We build
    (website) = You get (a phone that rings).
  - **D, Typographic:** a giant "Ads & Websites", both words the same size, with "Built together, judged on your
    phone ringing." Below that, the ad and the site side by side with the call between them.
- **Shared copy:**
  - Eyebrow "Ads and websites, built together".
  - Sub: "BoldLine runs your Google and Meta ads and builds the website they land on, so every click has somewhere
    good to go. Every call and form is traced back to where it came from."
  - The strip moves Websites up to third place.
- **One business in every picture:** the ad, the site and the call all use Northline Auto Detailing (the
  `examples/car-detailing` sample, (480) 555-0172). The first draft paired a detailing ad with the POOL sample site
  (`img/site-hero.jpg`), which reads as two businesses. The site screenshots come from the sample with its
  `.bl-sample` bar hidden. If one of these goes live, those screenshots need to be saved into `marketing-site/img/`.
- Waiting on his pick. When it goes live, also revisit the What-we-do heading, the Websites "Add-on" tag, the page
  title and `verify-sample-sites`, all of which still say "ads first".
