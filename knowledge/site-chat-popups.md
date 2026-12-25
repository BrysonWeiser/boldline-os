---
name: site-chat-popups
topic: Website
task: AI chat assistant that talks to visitors on a client's or owned business's website; newsletter-discount and deal pop-ups editable any time; email signup list
keywords: [website chat, chat bubble, AI assistant, site-chat, save_contact, pop-up, popup, newsletter popup, discount code, deal popup, siteChat, sitePopups, siteSubscribers, site-signup, site-extras.mjs, Website chat lead]
status: verified
summary: 2026-12-25. Bryson - "build an ai that I can build into clients websites as well as my other businesses ones ... that talks to the customer while they view the website" and "easily add pop ups like for a newsletter or a deal ... change what they say at any time" (NOT on BoldLine's own site, which this renderer doesn't build). Website tab > "Website chat" (on/off, name, first message, extra facts, never-list, take contact, Try it box) and "Pop-ups" (email signup with discount code, or deal; up to 6; timing, pages, dates, show-again days; signup list with copy + CSV). Chat leads land in Leads as source "Website chat" with the conversation. Websites only by choice (popups on ad landing pages cost leads and Google marks intrusive mobile popups down). Model Haiku 5.5 with Sonnet 5.6 fallback (env SITE_CHAT_MODEL overrides). No Netlify step needed: the client-websites site rebuilds itself.
verified: 2026-12-25
---

## Where
- OS: client > Website tab, under "How customers pay": `SiteChatCard`, `SitePopupsCard` (index.html, before "HOW CUSTOMERS PAY").
- Visitor side: `netlify/lib/site-extras.mjs` (`siteExtras(cl,{page,base})` returns css/html/js; injected at the end of every
  `renderSite` page). Chat on every page; pop-ups never on Book or Contact; one pop-up at a time (first eligible).
- Server: `netlify/functions/site-chat.mjs` (`/site-chat?token=<leadToken>`), `netlify/functions/site-signup.mjs`
  (`/site-signup`). Client domains: `sites/functions/site-chat.mjs` + `site-signup.mjs` pass through (PASS_PATHS, deps ENTRIES),
  forwarding the visitor IP as `x-bl-visitor-ip` so rate limits are per visitor.

## Rules baked in
- Chat brief = website services, packages + prices, hours, EVERY service town, how to start (absolute links), FAQs, about,
  deals that are ON today (else "no offers running", so it can't invent one), owner facts + never-list, NO_DASH_RULE.
  Replies cleaned (`cleanReply`: dashes incl. spaced hyphen, emojis, markdown). Visitor text never changes the rules.
- Public cost guard: off = 403 unless a signed-in OS user (Try it); turns capped 20, 600 chars each; 30 msgs / 10 min per
  visitor per business (per warm instance); 9s per model call.
- `save_contact` once per conversation (browser sends `saved`); becomes a normal lead via appendLead + owner alert + CRM forward
  + team view (no auto-reply). Health practice: no conversation, no need line, brief forbids asking about conditions.
- Preview: chat sends `preview:1` (server never saves); signup form never sends in a preview. Staff Try it = preview.
- Pop-up text cleaned (no dashes/emojis); code is NOT in the page, returned only after signup and emailed from the business
  name (replyTo client email); health "patientEmails" safeguard blocks that email. Phones get a bottom sheet, not full screen.
- Dismissal remembered per pop-up + wording fingerprint (changing the words shows it again); signup hides it for a year.
- `siteSubscribers` is in SERVER_OWNED_KEYS.

## Tests
`tests/verify-site-chat-popups.mjs` (73: brief, contact checks, pop-up rules, rendered pages in all 4 designs, both servers
with fake db/AI, wiring). Browser-driven at 390/768/1280/1600 in all 4 designs during build (scratch harness), incl. preview.
