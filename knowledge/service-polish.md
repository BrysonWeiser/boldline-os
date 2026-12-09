---
name: service-polish
topic: Website
task: reword the services typed for a client's website so they read clearly and sound good, without losing prices or changing the list
keywords: [services, reword, polish, tidy wording, service names, service descriptions, website services, typed services, needs card services, website editor services, use my wording, polish-services]
status: verified
summary: Bryson 2026-12-09 - "for the services for a clients website what's typed in is reworded to be clear and look/sound better". Shared `netlify/lib/service-polish.mjs` + owner action `polish-services` (site.mjs, read only). Needs card - saving services rewords them (lines "Name, price"), updates an already-built site's service cards, "Use my wording" restores exactly what was typed. Website editor - Save rewords only added/changed services and puts them back in the editor; the second Save publishes. Same services, same order, every $ price and minutes/hours kept (re-added if the model drops one), no dashes/emojis/AI words, health businesses get no-cure wording. AI down = plain tidy, never blocks saving.
verified: 2026-12-09
---

- **Where services were typed before this:** (1) "What we need from them" card -> `client.services` (raw text the AI builder reads; never reached an already-built site); (2) the website editor's Services rows -> `website.content.services` {name, blurb, detail}, word for word on the live site.
- **Model:** claude-haiku-5-5 first (fast, the site function is synchronous), then claude-sonnet-5-5, 8s timeout each, no retries.
- **Enforced in code, not trusted to the model (`enforce`):** count must match (else fallback), banned words stripped, dashes/emojis stripped, lengths clipped (name 48, blurb 140, detail 420), any `$` amount or `N min/hours` missing from name+blurb+detail (what the site shows; the site has no price slot) is appended to the detail.
- **Fallback (`plainTidy`):** capitalises, splits "Name $49" / "Name, $49" into name + price, no rewording; the needs card then does NOT touch the built site's cards (no blurbs to give).
- Tests: tests/verify-service-polish.mjs (34; includes mutations for dropped/added/garbled answers and that an unchanged editor service is never reworded). No real-AI run possible in the cloud session (no key); first live use is the real proof.
