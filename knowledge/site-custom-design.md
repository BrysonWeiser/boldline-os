---
name: site-custom-design
topic: Website
task: give a website a fully custom look designed with the AI (instead of a template), switch between custom and templates, change the custom look by chatting
keywords: [site-custom-build, custom website, custom design, fully custom, design with the AI, set_design, website.design, designOf, cleanDesignCss, DESIGN_GUARD, Custom tile, Pick a design, template, own look, custom css, stylesheet]
status: verified
summary: 2026-12-29 - Bryson "for my own businesses websites I want the option to fully custom build it but i still want to keep the option to do one of the templates" and chose "AI designs it". The website AI chat can now design a whole custom LOOK (set_design - colours, two fonts from an allowlist or the Brand kit, corner radius, and its own stylesheet, laid over the Showcase/Cinematic/Editorial page structure it picks). It never writes HTML, so booking, chat, phone layout, logo rules and service areas keep working. The Website tab's Pick a design box has a Custom tile next to the templates ("Design it with the AI" opens the chat and sends the request; once made: Use this one, Change it with the AI, Open). Picking a template keeps the custom look switched off; picking Custom switches it back on. The landing page takes the custom colours/fonts too. Owned businesses + Signature clients only (where the AI editor is).
verified: 2026-12-29
---

## What he asked
- 2026-12-29: "also for my own businesses websites I want the option to fully custom build it but i still want to keep
  the option to do one of the templates". Offered AI-designs-it vs build-it-yourself; he picked **AI designs it**.

## How it works
- Data: `website.design = { on, base, name, colors: {bg, surface, ink, muted, accent, accent2}, headingFont, bodyFont,
  radius, css, at }`. `on` = the live site uses it. Template "Use this one" sets `design.on=false` (kept); the Custom
  tile's "Use this one" sets it back on.
- `netlify/lib/site-design.mjs`:
  - `cleanDesign(d, {prev, photos, cl})`: hex colours (needs bg, ink, accent), base in DESIGN_BASES, fonts from
    DESIGN_FONTS or the Brand kit's own, radius 0..40, css via `cleanDesignCss`; merges with `prev` so a later change
    can send only what changes.
  - `cleanDesignCss(css, okUrls)`: drops `<` and backslashes (cannot leave the style tag), comments, @import/@charset/
    @namespace/@font-face, expression()/javascript:/behavior/-moz-binding, url() unless one of THEIR photos,
    image-set, `content` text longer than 2 chars and attr(), dashes, emojis (Extended_Pictographic, so ★ ✓ stay),
    "boldline"; unbalanced braces drop the whole sheet; max 60000 chars (raised 2026-12-29).
  - `designOf(cl, override)`: override "custom" shows it even when off; any template override shows the template.
  - `designedClient(cl, D)`: website.theme = base, Brand kit fonts = design fonts (so the normal font loader works).
  - `DESIGN_GUARD` after the AI sheet: `html{overflow-x:clip}`, body no side scroll, logo img never boxed.
  - `designStructure(html)`: home page tags + classes (no styles/scripts/addresses, words cut) for the AI to style.
- `site-render.mjs` renderSite: D = designOf(...); palette replaced by `designPalette` (contrast guard swaps an
  unreadable ink); no light/dark alt; `<style>:root{--r}css GUARD</style>` after the other styles. `siteBrandKit` uses
  the design too (landing page matches). `site.mjs` preview links accept `?theme=custom`.
- AI: `site-ai.mjs` op `set_design` + `design` field; prompt section "CUSTOM DESIGN" lists the rules (phone first at
  390, no side scroll, logo never boxed, no hard edges / lines between sections, contrast, contact always visible,
  motion only transform/opacity + reduced motion off, font list). It also sees the current design JSON and the page
  structure. `site-ai-background.mjs` passes draft.design and the structure.
- OS (index.html): `seDraftOf` carries `design`; preview, Save, history snapshot and Undo include it; editor preview
  uses theme "custom" while the draft's design is on; WebsiteCard `customOn`/`aiDesign`, Custom tile, light/dark pills
  hidden for custom; overview Design tile says "Custom: <name>". `SITE_AI_DESIGN_ASK`; event `bl-site-ai` opens the
  Ask the AI tab and sends; first chat starter "Design me a fully custom look" / "Change the custom look".

## Verified
- `tests/verify-site-custom-design.mjs` (40 checks). Driven in the real OS at 390 and 1400: Design it with the AI ->
  draft shows custom -> Save stores design.on -> tile CHOSEN -> template switch keeps it off -> back on; no side
  scroll; live page at 390 with a deliberately 1400px-wide element does not scroll sideways.

## Limits / next
- 🔴 SUPERSEDED the same day (2026-12-29, "its using the templates ... not changing them or making anything custom"): the
  AI now writes each page's own HTML (`set_page`, `design.pages`), with the working parts as tokens. See KB
  `site-custom-build`. The stylesheet below still exists and now styles the AI's own pages plus header, footer and booking.
- The AI's sheet is not run through verify-landing-fades / verify-any-count; the prompt tells it the rules and the
  guard catches side scroll and boxed logos. Check a new custom look on a phone before putting it live.
