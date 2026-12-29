# BoldLine OS — Project Context for Claude

> Read this first every session. It is the durable memory across sessions —
> nothing from past chats persists except what is written here and in the repo.
> Detailed, per-topic memory now lives in the **task-keyed knowledge base** under
> `knowledge/` — it surfaces automatically (recall hook) when a prompt matches, so
> don't bulk-read it. When we finish a unit of work, capture it as a KB entry
> (see "Record to the knowledge base" below) so we never redo work or forget a decision.

## What this is
BoldLine OS is the internal operations platform for **BoldLine Media**, a digital
marketing agency (Google Ads management + custom landing pages for businesses of
any size). Static front end (`index.html`) + Netlify serverless functions
(`netlify/functions/`). Deployed on Netlify. Data in Supabase.

## The end goal (Bryson's vision)
Full automation **before the first client**. Bots run the ads, build the landing
pages, handle lead follow-up. Bryson's only manual jobs: cold call, close the deal
on a meeting, and occasionally check in on the bots and the OS. Everything else
automated.

## How Bryson wants me to work (standing preferences)
- **Be opinionated, not a yes-man.** If an idea is weak or there's a better way,
  say so with reasoning. Offer recommendations proactively, not only when asked.
- **Always teach the setup — never just "I set it up, let me know."** For everything
  we do (every external account, credential, platform, dashboard, or configuration),
  give granular, click-by-click instructions so Bryson can do it AND understand it
  himself. Assume zero familiarity with dev tools ("click the gear icon, top-right").
  Never silently perform/configure a setup and only report it done — he needs the HOW,
  step by step, every time. (Code I write is mine to implement, but I still explain
  what it does and how he interacts with it.) He has explicitly + repeatedly asked.
- **PLAIN ENGLISH ALWAYS — he does not code (Bryson, 2026-08-17: "make sure when your
  telling me stuff its very simple because remember I dont know anything about coding
  databases or anything like that").** This governs every reply, not just setup steps.
  Do NOT name files, functions, variables, tables, commits, branches, or test counts
  unless he asks — those are noise to him. Say what CHANGED for him, WHERE he sees it,
  and WHAT he should do. One idea per sentence. If a technical detail genuinely matters
  (a risk, a cost, a thing he must decide), explain it with an everyday comparison, not
  the jargon term. Never assume he knows what a database, deploy, cache, API, repo, or
  test suite is. Keep answers SHORT — a wall of text is its own kind of unclear. The
  full technical record belongs in `knowledge/` and `docs/DEPLOYS.md`, which is exactly
  what they are for; his replies do not need it.
- **Record to the knowledge base AUTOMATICALLY — Bryson must never have to ask whether
  I saved it.** The moment anything worth remembering happens (a finished unit of work,
  a decision, a status change, a gotcha + its fix, a credential/env-var NAME, a stated
  preference), immediately add or update a task-keyed entry `knowledge/<slug>.md`, run
  `node knowledge/build-index.cjs` (regenerates the recall index + the slim
  `docs/INTEGRATIONS.md`), then commit + push. Do NOT wait to be told. Say so visibly
  ("✅ KB updated: <slug>") so he sees it without checking. Entry format + rules are in
  `knowledge/_README.md`. Two hooks back this up: a **PreCompact hook**
  (`.claude/settings.json`) forces a KB flush before context is ever compacted/lost, and
  a **UserPromptSubmit hook** (`knowledge/recall.cjs`) surfaces relevant entries at the
  start of each task so we don't rediscover what we already solved.
- **Responsive at every breakpoint — standing rule for ALL surfaces (Bryson, 2026-07-17).**
  Everything we ship — OS app, client portal, marketing site, emails where possible, and any
  future surface — must look intentional at **phone (~390px), tablet (~768px), laptop
  (~1280px), and desktop (~1600px+)**: no horizontal scrolling, no content crammed into a
  narrow column on big screens, no oversized empty gutters, nothing cut off or "missing".
  Before merging any UI change, verify it headlessly at those four widths (Playwright recipe
  + current coverage map in KB `responsive-standards`). Cards/sections that share a container
  should share a width — no mixed-width stacks. Client websites and landing pages are driven at all four widths by
  `verify-site-phone-format` (Bryson, 2026-12-20: "not only is it good on pc but also for mobile"; KB `phone-format`);
  a new section or layout goes into it.
- **No emojis in anything a CLIENT sees — standing rule (Bryson, 2026-08-03).** Emojis read
  unprofessional. Keep every client-facing surface emoji-free: all client/lead/subscriber emails,
  the AI performance reports, the client portal, the marketing site, and any future client-facing
  copy. Functional monochrome UI glyphs (✓ ✕ ▶ → carets) are fine — they're not emojis.
  Internal-only surfaces Bryson alone sees (OS UI icons, owner alert severity emojis) are exempt.
  Details + what was stripped in KB `client-email-center`.
- **Nothing may read as AI-written — standing rule for ALL copy (Bryson, 2026-08-14).**
  The tell he named is the **em dash**: never use `—` or `–` in ad copy, creatives, emails,
  the marketing site, landing pages, blog/newsletter, or AI-generated content. Write two
  sentences or use a comma. Also avoid the rest of the giveaways: "it's not just X, it's Y",
  "in today's world", "let's dive in", unlock/elevate/leverage/seamless/robust/game-changer,
  rule-of-three lists where two would do, every line opening on a rhetorical question, and
  uniform sentence length. Use contractions; write how he'd say it out loud. **Enforced, not
  just remembered:** `humanizeAdCopy()` in `index.html` rewrites any dash out of every ad
  field at submit time, and the Content Studio prompt bans them explicitly (the prompt itself
  is written without them, because a model mirrors the style it's given). Exempt: internal
  campaign names, OS UI labels Bryson alone sees, and code comments. Details in KB `ad-copy-voice`.
- **A CLIENT'S LANDING PAGE NEVER POINTS BACK AT US, AND CARRIES NO EMOJIS (Bryson,
  2026-09-01: "make sure when we build landing pages the buttons never link back to the os
  unless i specifically want them to" + "for all landing pages and anything we make edit design
  etc. dont add emojis").** Three rules, all enforced in `verify-lead-handoff.mjs` against
  pages rendered in **every layout** (`split/centered/overlay/capture`, plus hand-off, booking
  and national variants, because the furniture differs per branch and a mutation that never
  renders looks exactly like a guard that works):
  **(1) No link to BoldLine** and **no RELATIVE hrefs** — a relative link resolves against
  whatever document it sits in, which is the OS inside a preview iframe, and that is precisely
  how a CTA once navigated to the OS. Links he types himself (a booking URL) are his call and
  still render. **(2) No emojis** in anything the visitor receives; `✓` and `★` stay, they are
  typography not emoji. **(3) No internal `//` comments in the shipped page**, because the
  submit script is delivered verbatim to the client's own domain where their developer reads
  it. Details in KB `preview-safety` + `sms-consent`.
- **WEBSITES WE BUILD MUST LOOK LIKE THE BEST ON THE INTERNET, AND STILL LOAD INSTANTLY (Bryson,
  2026-10-06: "I want it to be the most up to date modern website ... micro animations 3d graphics etc
  basically thinking outside the box").** Applies to every client site the OS builds AND BoldLine's own.
  Premium, current design with real motion (micro-interactions, scroll choreography, tasteful 3D/WebGL
  accents), never a generic template look. The guardrails that keep that from backfiring: fast on a
  phone (heavy effects load after the page is usable and drop out on slow devices and for
  "reduce motion"), mobile-first, real client photos over effects, and every existing rule still holds
  (no emojis, no em dashes, no links back to BoldLine, previews never change anything real). Details in
  KB `website-design-bar`.
- **COOL BUT CLEAR: EVERY SCREEN AND PAGE WE BUILD (Bryson, 2026-10-08: "make them cooler but still very
  useful and not confusing, same thing for the other pages we are going to build").** Motion must say
  something true: numbers count up because they arrived, charts are real data he can point at, a dot pulses
  only while something waits on him, an all-clear sits still. The top of every screen answers "what needs me
  now", and each screen carries one live chart of its own numbers in place of decoration. Phones get the
  same information, and "reduce motion" makes everything still. Reuse the shared pieces (`ScreenHeader`
  `focus`/`viz`, `CountUp`, `Spark`), never hand-built effects. Pinned by `verify-os-screens`. Details in
  KB `cool-but-clear`.
- **EVERY GRAPH ANSWERS "HOW IS IT GOING?" AT A GLANCE (Bryson, 2026-10-19: "make sure the the bar graph and any
  graphs we use can clearly display data that way a client can see how things are going based on a quick glance").**
  Write the answer above the chart in words (Up / Down / Level, with an arrow and the two numbers, never colour
  alone), group sparse data so it has a readable shape (weeks, not a comb of daily 0s and 1s), highlight the period
  that matters and grey the rest, give it a real scale (gridlines with round numbers) and a reference (their
  average), label only the latest and the best values, and keep every number reachable (tap tip + a table). Load the
  `dataviz` skill and run its palette validator before building any chart. Reference build + rules in KB `portal-chart`.
- **NO HARD EDGES: SECTIONS FADE INTO EACH OTHER (Bryson, 2026-12-02: "I never want it to be one color then another with a
  distinct line I want it to be a clean fade/transition").** On every page we build, a full-width change of background
  colour fades in and out instead of starting on a straight line, there are no lines drawn across the page between
  sections (header and footer included), and a full-width photo melts into the page. Landing pages AND all four
  website designs enforce it (`verify-landing-fades`, driven in a browser); apply the same rule to anything new.
  Details in KB `landing-fades`.
- **ONE BUSINESS, ONE LOOK; EVERY BUTTON FITS AND MEANS SOMETHING (Bryson, 2026-10-07).** A client's website and its
  landing page share colours, typefaces and shape (enforced: `siteBrandKit` + `verify-brand-match`). Buttons say
  something specific to that business and never wrap or spill (no copy-pasted "Our services" / "Learn more" / "Send").
  Details in KB `website-landing-brand-match`.
- **EVERY LIST FITS ITS COUNT (Bryson, 2026-12-04: "always make sure with anything for the landing pages and websites that
  they are always formatted no matter how many there are or how big they are").** Reviews, benefits, steps, people, photos,
  services: 1 item or 6, each row sits centred or fills the width, never hugging one side with an empty column beside it.
  Every review he has is shown. Nothing ever scrolls sideways: no swipe strips of photos or anything else (2026-12-07). Enforced in a browser by `verify-any-count` (landing classic + new design, all four website
  designs, 1 to 6 items, 3 widths); a new list goes into it. Details in KB `landing-any-count`.
- **EVERY SERVICE AREA, EVERY TIME (Bryson, 2026-12-04: "make sure when listing the service areas that all of them are always
  included").** A line that names some of a client's towns names all of them; a list is never cut off. The AI writers are told
  so, and the pages fix any partial list as they render (`service-areas.mjs`, `verify-service-areas`). KB `service-areas`.
- **A CLIENT'S LOGO NEVER SITS IN A BOX, ON ANY PAGE (Bryson, 2026-12-07 and 2026-12-09: "not only the landing pages but
  websites to that the logo shouldn't have a background and needs to fit in with the site and the look").** Landing pages,
  all website designs, emails and the portal show the cleaned see-through copy (unless he chose "Keep its background"),
  both page types pick the SAME logo, and a logo that would vanish on its header (dark on dark, light on light) is shown in
  one flat colour that reads. Enforced in a browser by `verify-logo-cutout` + `verify-logo-fit`. Details in KB `logo-cutout`.
- **UPLOADS KEEP THEIR OWN SIZE AND RESOLUTION (Bryson, 2026-12-29: "make sure when i upload files especially ones with images
  and or videos that the os keeps the same size and resolution that they are in the file").** Never shrink or re-save an
  uploaded photo or video. Speed comes from asking storage for a smaller copy when showing it (previews, pages), never from
  changing the stored file. Only exceptions: an iPhone HEIC becomes a full-size JPEG, and screenshots the AI alone reads.
  Details in KB `os-photo-weight`.
- **Never say "local businesses" — he serves businesses nationally/remotely (standing).**
  Applies to all public copy. See KB `linkedin-brand-presence`.
- **ARIZONA TIME IS THE ONLY CLOCK — check it, never assume it (Bryson, 2026-08-31: "do you
  know what time I am, always look at what time and day it is in Arizona unless I say
  otherwise").** Bryson is in **Phoenix, MST, UTC-7, and Arizona never observes daylight
  saving**, so the offset is 7 hours year round with no seasonal exception to remember.
  🔴 **THE SESSION CLOCK IS UTC AND IS ALREADY A DAY AHEAD OF HIM EVERY EVENING** (after 5pm
  his time), which has now caused two real errors: a reminder set for 10pm that fired at 5pm,
  and an email to a client's developer that said the contract was signed Friday when it was
  Sunday. So **run `TZ=America/Phoenix date` before writing ANY time, day name, date, or
  relative day ("today", "tomorrow", "yesterday", "this week")** — in replies to him, in
  scheduled reminders, and above all in anything a client or partner will read. When creating
  a Routine or trigger, convert Phoenix to UTC for the cron and then convert the result BACK
  to confirm it lands where intended. Details + both incidents in KB `arizona-time`.
- **A PREVIEW MUST NEVER CHANGE ANYTHING REAL — standing rule (Bryson, 2026-09-01: "make sure
  to always check that things like that dont happen with future clients or anything we build").**
  Anything the OS renders so Bryson can LOOK at it (an iframe preview, a demo, a test send, a
  dry run) must be incapable of writing to a client's record, sending to a real person, spending
  money, or navigating the OS away from itself. This breaks easily because every preview hands a
  REAL client object with REAL tokens to the SAME renderer that serves the real thing: same
  origin, same token, same code. Two live bugs of this shape were found in one sitting, one of
  which recorded a client decision the client never made. **Enforced, not remembered:**
  `tests/verify-preview-safety.mjs` holds a manifest of every embed and what makes each one safe,
  so a new preview added without a guard FAILS. Add the row when you add the preview. Details in
  KB `preview-safety`.
- **ANYTHING HE HAS TO DO IN NETLIFY GOES INTO THE 10PM REMINDER (Bryson, 2026-09-02: "make
  sure anything I have to do with netlify gets sent at 10pm because I can't do it on my
  phone").** The Netlify dashboard is unusable on a phone and he is on his phone most of the
  day, so a Netlify instruction given at 2pm is an instruction he cannot act on and will lose.
  When a task needs a click in Netlify (an env var, a domain alias, a certificate, a manual
  redeploy), do NOT just explain it in the reply: **add it to that evening's 10pm Phoenix
  reminder** so every Netlify job lands in one trip. Use `send_later` / `update_trigger`
  (latest: trig_011AEFGMgbQ3y1jeokqXhHUD, Thu 2026-11-05 10pm Phoenix = 05:00 UTC Fri: closing Supabase sign-ups, DONE 2026-11-06, KB os-signup-lockdown; the Google listing setup is also DONE and connected, KB google-listing; the business email setup is PAUSED until the detailing LLC + bank account exist). 🔴 Convert Phoenix to UTC and convert BACK to confirm, per the Arizona time rule.
  Tell it to RE-CHECK live state before resending, so the 10pm message reports what is true
  then rather than repeating what was true earlier. Still explain it in the reply too, in case
  he is at a computer.
- **A DEAL IS NOT REAL UNTIL IT IS IN THE OS (Bryson, 2026-09-14: "until they are in the os
  still act as if we only have one that means dont change the banners the offers or anything
  yet").** A verbal yes on a call, a handshake, a "he's signing Friday" is NOT a client. Until
  the signed contract is on the record in the OS, **change nothing that depends on the client
  count**: not the site banner, not the founding offer, not pricing or Deal Prep quotes, not
  package copy, not a report, and not a number quoted back to him in chat. Do not congratulate
  a count either — he corrected exactly that. 🔴 **The code already agrees and must stay that
  way:** `isFoundingClient` in `netlify/lib/founding.mjs` counts a client only on
  `contractSigned` or `contractStatus === "active"`, never on a record merely existing, and
  `verify-founding-in-deal-prep` pins it. The risk this guards against is real and expensive:
  a deal that slips means the site has already withdrawn a free build worth $1,500 to $4,900
  from prospects who could still have had it, and he has quietly changed his own pitch on the
  strength of something that did not happen. **When in doubt, count lower.** Details in KB
  `founding-offer`.
- **VIDEOS HE SENDS: HIS FACE + CAPTIONS + TIGHT CUTS, NOTHING ELSE UNLESS HE ASKS (Bryson, 2026-11-10: "remember
  that editing style for future videos ... I'll tell you specifically when to add other things").** Captions in the house
  style, placed low (y=1560 of 1920). Never cut his words without asking. When he asks for screens, each one shows the
  literal thing he is saying. Full spec in KB `video-editing-style`.
- **THE AGENCY AND THE DETAILING BUSINESS STAY SEPARATE (Bryson, 2026-12-03: "make sure the agency and the detailing
  business stay seperate and the repos in github and you dont combine").** BoldLine (this repo, BrysonWeiser/boldline-os)
  and his detailing business (its own GitHub repo under the covetdetailing account, worked on in its OWN Claude sessions)
  are separate codebases. From an agency session never read, clone, change, push to, or copy code into or out of the
  detailing repo, and never merge the two. His GitHub login may reach both (BrysonWeiser as a collaborator on the
  detailing repo) only so one Claude sign-in serves both; that is access, not a merge. Details in KB `github-two-businesses`.
- **Confirm before irreversible or outward-facing actions.**
- **Default to the cheaper model; flag when a task needs Opus (Bryson, 2026-07-02).**
  Bryson runs on **Sonnet** by default to control credit usage. Before ATTEMPTING a
  genuinely Opus-worthy task (hard multi-file debugging, architecture, subtle logic),
  say so first and let him switch (`/model`) — don't silently do hard work on the wrong
  tier. Also work **lean**: concise replies; no preview screenshots or heavy verification
  unless the task needs it or he asks; batch changes instead of many tiny round-trips;
  prefer a fresh session per new topic (this file + the KB carry continuity). Note:
  `/fast` does NOT save credits (still Opus, just faster output).

## META IS APPROVED — settled fact, never say otherwise (Bryson, 2026-11-07: "remember for the package and in general that meta already approved me make sure thats solid in your notes")
**Meta granted BoldLine's Marketing API Access Tier on 2026-09-14** (12:20pm Phoenix). Meta ads run on CLIENT ad
accounts; Meta creative split testing applies to clients the same as Google. **The marketing site was flipped out of
its old "coming soon" state that same day: all 12 packages (Google, Meta, Combined, E-Commerce) book a call, and no
`CS:META-SOON` marker survives** (`node tests/verify-meta-flip.mjs` reports FLIPPED and polices it).
- 🔴 **Never** tell him Meta is pending, in review, "coming soon", or that a package or feature waits on Meta approval.
  This was done wrongly on 2026-09-16 and again on 2026-11-07 (from this file's old "standing trigger" wording, now
  removed). Meta is part of every offer, including the Complete plan (KB `complete-plan`).
- The weekly "has Meta approved yet?" Routine (`trig_012hH9VLXchaMj7LUc461Wrb`) was switched OFF 2026-11-07.
- One thing is still separate: reading OTHER businesses' Instagram photos (Business Discovery) needs Instagram
  permissions of its own, a different review from the Marketing API one (KB `meta-parked-work`, item 5).
- History and details: KB `meta-marketing-api`, `site-coming-soon`, `meta-parked-work`, `docs/META-FLIP-CHECKLIST.md`.

## Hard business constraint (do NOT violate)
**The client pays for everything. BoldLine never fronts, holds, or is financially
exposed for client ad spend** — "it gets too risky and messy." Each client's ad
account stays owned and billed by the client; BoldLine only ever holds
manager-level access. This governs all billing / ad-account / Stripe / Meta work.

## Git discipline
- **Auto-merge & deploy (Bryson, 2026-06-29 — overrides the old "never merge without
  permission" rule):** develop on `claude/zen-babbage-1wtcv3`; after each completed unit
  of work (committed + pushed), **automatically merge it into `main`** — `main` is what
  Netlify deploys to production. No need to ask first.
- **Always save a rollback point before merging.** This remote (the Claude-Code git
  proxy) **blocks tag pushes and branch deletions**, so the restore point is a **pushed
  branch**, not a tag: before every merge, create `rollback/<UTCtimestamp>` at the
  current `main` HEAD and push it, then `git merge --no-ff` the dev branch into `main`
  and push. These `rollback/*` branches accumulate on purpose — each is a saved
  pre-deploy snapshot (exactly what Bryson asked for). **After each merge, report the
  rollback branch + pre-merge SHA, and log that SHA in `docs/DEPLOYS.md`.** Rollback
  paths (Netlify one-click deploy history, or `git revert -m 1 <merge>` / reset to the
  `rollback/*` branch) live in `docs/DEPLOYS.md`. Keep working on the same dev branch
  after merging (it goes ahead of `main` again for the next unit of work).
- `git push -u origin <branch>`; retry 4× exponential backoff (2s/4s/8s/16s) only
  on network errors.
- Never open a PR unless explicitly asked. Never use `--no-verify` or bypass hooks.
- **Never commit secrets.** Credential values live only in Netlify env vars, never
  in the repo (not even in docs). NOTE: Netlify's secret scanner fails the build if
  the value of ANY env var (even a non-secret one like a base URL or account ID)
  appears in a committed file. So keep *all* env-var values out of code/docs — refer
  to them by name only. If a non-secret value genuinely must appear as a code default,
  add its key to `SECRETS_SCAN_OMIT_KEYS` in netlify.toml.
- **PUBLIC PLATFORM IDs ARE THE DOCUMENTED EXCEPTION (Bryson decided 2026-08-14: "lets
  keep them").** Meta app / dataset / pixel / ad-account ids and Google Ads customer ids
  are **identifiers, not credentials** — Meta ships its app id in every client-side SDK
  snippet. They stay written out in `knowledge/` and `docs/` on purpose, because every
  Meta problem in this project has turned on *which id is which*, and "the app-scoped
  one" is far weaker than the number when debugging months later. **Do NOT strip them
  to satisfy the rule above.** If Netlify's scanner flags one, add that KEY to
  `SECRETS_SCAN_OMIT_KEYS` (as `META_APP_ID` already is) rather than deleting the value.
  Real credentials — tokens, secrets, service-role keys — are still never committed.
  Diagnosis runbook in KB `netlify-secret-scan-deploys`.

## Detailed state
Per-platform setup status, env-var names, decisions, gotchas, and pending items live in the
**task-keyed knowledge base** under **`knowledge/`** (one entry per topic). Two ways in:
- Let the **recall hook** surface the relevant entry automatically when you start a task, or
- Browse the generated index at **`docs/INTEGRATIONS.md`** (auto-built; slim TOC) and open the
  one entry you need. **Don't** bulk-read the whole thing — that's the habit this replaced.
Add/refresh entries as work completes (see the "Record to the knowledge base" rule above and
`knowledge/_README.md`).
