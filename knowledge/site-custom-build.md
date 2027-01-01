---
name: site-custom-build
topic: Website
task: build a website fully custom with the AI chat (its own page layouts, not our templates), fix the AI website builder ignoring his example sites, booking examples, add-ons or packages, or debug why an AI-built page looks or behaves wrong
keywords: [page check, phone check, PAGE CHECK, sitePhoneCheck, sitePhoneMeasure, blurry photo, stretched photo, premium, cheap, green bar, doodles, glassmobiledetailing, custom build, build from scratch, set_page, clear_page, design.pages, customBody, cleanCustomHtml, site-custom.mjs, CUSTOM_TOKENS, TOKEN_MARKUP, gatherPictures, askModel, siteAIState, data-own, data-custom, siteAiPack, CompressionStream, gzip, background function 256 KB, claude-opus-5-6, effort high, adaptive thinking, finalMessage, Build my website from scratch, booking examples, add-ons, seHistory]
status: verified
summary: 2026-12-29 - Bryson "the webiste builder ai ... honestly sucks ... not using/seeing the examples of what i want for websites and booking pages plus the info i uploaded such as the add ons" and "its using the templates ... not changing them or making anything custom". Rebuilt it. The AI now WRITES EACH PAGE'S OWN HTML (set_page) on top of its stylesheet (set_design); the working parts (booking widget with every package + add-on, contact form, every review, every town, services, gallery) are TOKENS the site draws itself, and anything a page must show is added if the AI left it out. Its HTML is cleaned on save AND on every render (no scripts/forms/handlers/styles, only https links or tokens, never BoldLine, only their own photos, no emojis/dashes). It SEES his liked-site screenshots + video frames and booking-page pictures (up to 24 + 8, via smaller signed copies) plus 16 own-photo thumbnails, gets every fact (packages, add-ons and which package each goes with, hours, all towns, reviews, checklist answers), runs on claude-opus-5-6 (fallback 5-5) at effort high with adaptive thinking, streamed, 32000 out, prompt + pictures cached 1h, and remembers what it changed. The OS gzips the body (background functions take 256 KB), waits up to 15 min and picks a running build back up after a refresh. verify-site-custom-pages (118 checks, browser at 390/768/1280/1600).
verified: 2026-12-29
---

## What he asked (2026-12-29)
- "i need you to do a massive update to the webiste builder ai you made for the my businesses section. right now im trying to
  custom build my webiste and the ai honestly sucks. its not doing what i want and its missing or not using/seeing the examples
  of what i want for websites and booking pages plus the info i uploaded such as the add ons"
- "another thing i forgot to say is its using the templates we normally have for clients unless they pay for custom built and
  its not changing them or making anything custom"

## What was actually wrong (found by reading it, all fixed)
1. It never SAW his "Websites you like" screenshots or video frames, and got nothing about booking examples or add-ons.
2. "Custom" was only a stylesheet laid over the template's HTML, so every page was still one of our templates in new colours.
3. The prompt contradicted itself ("You cannot change the design style...") next to the custom design section.
4. The OS gave up waiting after 4 minutes; a real build takes longer.
5. Each turn only carried words, so the AI forgot what it had already built.

## How a custom page works now
- Data: `website.design.pages = { home, services, about, reviews, contact, book, "x-<slug>" }`, each the AI's own HTML for
  inside `<main>`. Stored with the look (`cleanDesign` keeps `prev.pages`). The header, footer, menu, booking script and form
  script stay ours around it. `design.on=false` (a template picked) draws templates again but keeps the pages for later.
- `netlify/lib/site-custom.mjs`:
  - `cleanCustomHtml(html, {okPhotos, okMedia})`: a tag/attribute allowlist parser. Drops script/style/iframe/form/button/
    object and their contents, every `on*`, `style`, `data-*`, srcset; inputs only as checkbox/radio; ids and classes our
    scripts use are reserved (`sf`, `bk*`, `hd`, `ft`...); SVG without foreignObject/animate/external use. Links: only
    `{{link:page}}`, `#id` (stored as `{{anchor:id}}`), `{{book_link}}`/`{{phone_link}}`/`{{email_link}}`, `tel:`/`sms:`
    (digits only), `mailto:`, absolute https (no user:pass, never boldline). Images/videos only from their own media list.
    Words: no dashes (spaced hyphens too), no emojis (★ ✓ stay), never "BoldLine". 60000 chars a page (cut until it fits).
    🔴 It must be idempotent: every page is cleaned again when drawn. An anchor once vanished on the second cleaning
    (`{{anchor:x}}` was not accepted as input); the test now cleans every sample page twice.
  - `CUSTOM_TOKENS` / `TOKEN_MARKUP`: word tokens ({{headline}}, {{subline}}, {{cta}}...) and working parts ({{booking}},
    {{packages}}, {{addons}}, {{services}}, {{services_brief}}, {{reviews}}, {{rating}}, {{area}}, {{contact_form}},
    {{contact_info}}, {{hours}}, {{map}}, {{gallery}}, {{before_after}}, {{story}}, {{steps}}, {{faq}}...). The AI is told
    the exact markup + classes each token draws so it can style them.
  - `customUrls(cl, photos)`: the photo/video addresses it may use (photoOff removed).
- `site-render.mjs` `customBody`: re-cleans, swaps tokens, makes links absolute (no relative hrefs, rule from
  `preview-safety`), serves own photos through the resized render URL (`os-photo-weight`), then the ENSURE step adds what a
  page must show if the AI left it out (services on Services, booking widget on Book, contact form on Contact unless
  call-only, every review on Reviews). Body gets `data-custom="1"` (custom look) and `data-own="1"` (this page is AI-built);
  the template's white-header-over-photo rules are `body[data-page="home"]:not([data-own])` so they never land on an AI page.
- `site-ai.mjs` ops: `set_page {target, html}`, `clear_page {target}` (gives it back to the base design), plus the old ones.
  Order applied: set_design, add_page, others, set_page/clear_page. A page needs the look first; Book needs booking on;
  all pages together max 420000 chars; MAX_OPS 24.

## The AI call (`netlify/functions/site-ai-background.mjs`)
- Model `claude-opus-5-6`, fallback `claude-opus-5-5` (both $4 / $20 per million, cache reads $0.20). `thinking adaptive`,
  `output_config.effort: "high"` (5.6 defaults to medium), `max_tokens 32000`, streamed with `.finalMessage()` (the SDK
  refuses long non-streamed calls), `tool_choice auto` (forced tool 400s on these models). `eager_input_streaming` left
  OFF on purpose: with it the tool input isn't validated and a cut-off HTML string could be saved.
- `askModel` steps down only on 400/404/413: fallbacks beta -> plain -> 5-5 -> 5-5 without pictures. 429/5xx are reported.
- `stop_reason` max_tokens = nothing changed, he is told to ask for one page at a time; refusal = error message.
- Prompt split for caching: `siteAISystem` (rules, facts, photo list; ~17K chars, cached 1h) + pictures on the first
  message (cached 1h, breakpoint on the last picture) + `siteAIState` (pages built / not built, design JSON, each built
  page's HTML, words, header/footer/page/booking structures) on the LAST message with his words.
- `gatherPictures(db, cl, photos)`: liked sites (`use !== false`, screenshots + up to 4 frames spread through a video,
  fair share, 24 max), booking examples (pictures only, 8 max) through `createSignedUrl(path, 600, {transform: 1568px
  contain})` on owner-files; own photos as 400px public render URLs (16). Bytes are sniffed (jpeg/png/gif/webp) so a
  mislabelled or broken file is skipped instead of failing the request. Links never go to the AI, only base64.
- Memory: the OS appends "Changes I made: ..." to each assistant turn; errors are never sent back as turns; 16 turns kept.
- Deadline: aborts itself at 14 min (Netlify background limit 15) and writes an error job, because a background function's
  own reply never reaches the OS (`fail()` writes `siteAiJob`). Its only write is `siteAiJob` (server-owned key).
- 🔴 Netlify background functions accept at most 256 KB. The OS sends `{gz}` (CompressionStream gzip + base64,
  `siteAiPack`); the function `gunzipSync(..., {maxOutputLength: 8e6})`. Old browsers send it raw.

## The OS (index.html)
- `SiteAIChat`: first starter "Build my website from scratch" (sends `SITE_AI_DESIGN_ASK`), then "Build the next page";
  "Make the Book page like my booking examples" when he has some and booking is on. Waits up to 15 min with an elapsed
  clock; the job id sits in localStorage (`bl-siteai-job-<id>`) so a refresh or leaving the screen picks it back up (< 60 min).
- Editor preview: page chips for every page incl. Book and extra pages, a dot on AI-built ones; links inside a preview move
  only that preview (`SiteFrame onPage`, filtered by `e.source`). Sections tab says when the home page is AI-built.
- `seHistory`: the undo list keeps 15 saves, fewer when big (each carries the built pages and the record loads with the OS,
  1.5M chars cap), never fewer than 3.

## Cost (tell him in plain words)
- A big build (look + home page): up to about $1 (first message writes the cache, about $0.45, plus output about $0.50).
- Later page builds: about $0.20 to $0.70. A quick question: cents.

## Verified
- `tests/verify-site-custom-pages.mjs` (118): cleaner (incl. mutation-style "detector catches a bad one"), clean-twice,
  every page drawn with all services/packages/add-ons/reviews/towns, booking widget + add-on click-through, contact form
  and call-only, ensure step, photoOff, unclean saved pages re-cleaned, templates when off, x- pages, header attrs,
  applySiteOps cases, prompt and state contents, background static checks, gatherPictures and askModel with stand-ins,
  OS wiring, and a browser drive of all six pages at 390/768/1280/1600 (no side scroll, header + footer, phone menu).
- Real chat + preview code driven in a browser at 390 and 1400 (scratchpad aichat/run.mjs): gz body, job resume after a
  refresh, draft merged, change list shown, a link in one preview moves only that preview, no page errors.
- Not run against the real API from this session (no key here). First real build is the live test.

## Page check + premium rules (2027-01-01)
He asked: "make sure its also making it good for mobile", then "always make sure words and images are always clear and never
blurred or distorted ... doesnt make things to small or dispraportioned", and get rid of cheap habits (the heavy green header
bar; "more enhanced" answered with random little drawings; words stacked in a narrow column). Reference he likes:
glassmobiledetailing.com (premium through restraint, one even width, proof by the button, photo tiles, no drawings).
- **The OS measures every page after each AI change** (`sitePhoneCheck` in index.html, runs in HIS browser, costs nothing
  unless something is wrong). Each page of the draft, at 390 / 768 / 1280, in a hidden frame with the editor preview's
  sandbox (`allow-scripts` only). Finds: sideways scroll or anything off the side, text under 12px on a phone (14px for long
  paragraphs), squeezed columns, a word too long for the screen, photos taller than a phone screen, taps under 40px,
  **blurry photos (shown over 1.15x the file's size), stretched photos (object-fit fill with the wrong shape), blur filters
  on words or photos**, on a computer: long text under 15px, paragraphs over 26px, an h1 over 11% of the width, and
  (AI-built pages only, never the first section) words beside a photo filling under half its height.
- Problems go straight back to the AI as a `PAGE CHECK` message, **once**; its fix is checked again and whatever is left is
  shown to him with an "Ask the AI to fix these" button (no loops, so at most one extra paid answer per change). Notes
  (`m.note`) never reach the AI. A newer message from him drops an older check's result.
- Lazy photos are forced to load first (8s cap), animations are frozen, reveal classes shown. A page that can't be measured
  says nothing rather than guessing.
- The prompt's DESIGN BAR got "PREMIUM MEANS RESTRAINT, NEVER CHEAP": no solid header slab (see-through over the first
  section, then a translucent blurred bar), no doodles/clip art/illustrations as filler (fuller = photos, proof, true numbers,
  specific copy), one content width (~1200), balanced splits, rows 3 to 4 across, 16 to 18px body, object-fit cover + aspect
  ratio, never a photo wider than its file, no filters. The reference site is described, never copied, no invented numbers.
- 🔴 Gotcha hit while building: a literal closing script tag inside the OS's own script ends the whole app (blank screen).
  The string is split. Pinned in the test.
- Pinned by `tests/verify-site-phone-check.mjs` (195 checks): all 4 built-in designs, every page, 3 widths measure CLEAN
  (a false alarm is a paid fix round), a well-made AI page is clean, and each problem above is caught in words.

## Limits / next
- The AI's own CSS is not driven through verify-landing-fades / verify-any-count; the prompt states those rules and the
  guard catches side scroll and boxed logos. Look at a new build on a phone before publishing.
- Videos of booking examples are not sent (only their pictures); liked-site videos go as frames.

**2026-12-31, MULTIPLE TASKS + IDEAS (Bryson, with a screenshot: one small ask, "one before/after at a time with a picker
so the full image shows", came back "That was too much to build in one answer"; "the website ai needs to be able to handle
multiple tasks and giving suggestions for the website").** Cause: every change meant re-sending a whole page and/or the
whole stylesheet, plus high-effort thinking, all inside one 32000-token answer, and an answer that hit the limit threw
everything away. Fixed:
- **Small edits:** `edit_page` {target, find, replace} and `edit_css` {find, replace}. `find` must appear exactly once
  (`swapOnce`); the result is cleaned exactly like set_page / set_design (`cleanCustomHtml`, `cleanDesign`), a broken
  stylesheet is refused. OP_ORDER runs edit_css after set_design and edit_page after set_page, so one answer can build a
  page and then tweak it.
- **Rounds (`runRounds` in site-ai-background, exported so it is tested with a stand-in model):** the answer tool has
  `more`; while more is true (up to 8 rounds, stopping with 2.5 min to spare before the 14 min deadline) each answer's
  changes are applied, the model gets a tool_result saying what landed and showing each changed page / the stylesheet AS
  CLEANED (so its next find quotes it exactly), and it carries on. Append-only: assistant content (thinking included) goes
  back unchanged; the only edit is a note added to the LAST user message after a cut off answer.
- **Cut off by the size limit:** that answer is dropped whole, the model is asked to redo it in smaller pieces; two cuts in
  a row stop. Anything earlier rounds did is KEPT, and the reply ends "I got through part of what you asked and kept all of
  it. Tap Carry on and I'll do the rest." with a Carry on button. Same for running out of time or an error mid-list.
- **Progress:** each round writes `siteAiJob.progress` (done list); the OS chat shows the ticks plus "Working through the
  rest..." while it runs.
- **Ideas:** prompt rules 4 and 5: do every ask in his message in order, never ask him to send the rest separately; up to 4
  next-step suggestions; when he asks what to improve, answer with an honest top few, best first, each with why, and change
  nothing until he picks.
- verify-site-ai-rounds (32 checks).
- Also seen in that screenshot: "The AI account is out of credits" is the Anthropic API billing balance running out (the
  OS's AI features all stop until credits are added in the Anthropic console, Billing). Not a code problem.

**2026-12-31, thinks for itself** (Bryson: "upgrade the website ai's ability to think on its own, give suggestions, and to
come up with idea off of vague information i give it"): new THINKING FOR YOURSELF section in siteAISystem (rule 6 points
to it). A vague message is a brief: it decides what he most likely means for this business, builds its best version, and
opens with one line on how it read it (asks one question only when two readings build very different things and nothing
points either way, and still builds the likelier one). Fills gaps from trade, services, prices, areas, reviews, photos,
examples and the chat; thinks as the phone customer's first five seconds; says unprompted when something is weak; pitches
agency-level ideas (offer/angle from packages or reviews, worries section, seasonal/local angle, better before/after,
service or town pages), true and specific; idea requests get quick wins plus one bolder move. Suggestions: the next step plus
at least one fresh idea, phrased as the request he'd send. Effort raised high -> xhigh (set back to high the same day, "Cut the AI costs": xhigh cost about 2.5x for a point or two more; KB `ai-credits-billing`). New starter chip "Surprise me with
some big ideas". Pinned in verify-site-ai-rounds + verify-site-custom-pages.

**2026-12-31, Book now buttons + refused changes** (Bryson's screenshot: the AI said the buttons were changed, the orange line
said "Didn't change the look: that change would have broken the stylesheet"; "when i hover over a book now button i dont
want the words to flip up i want the button to have a more highend feel"). (1) The word roll was the BASE button rule in
site-render (`.btn:hover .bt>span{translateY(-100%)}` + a data-t copy): removed for every site; now the words never move, the
button rises 2px, its glow deepens, one slow band of light (`.btn:not(.ghost)::before`) crosses it behind the words, a tap
presses it in; reduce-motion drops it. Driven in a browser on all four designs. (2) Likely cause of the refusal: his
stylesheet passed MAX_DESIGN_CSS (60,000), so every edit_css was cut mid rule and its braces failed. Raised to 120,000; the AI
now sees up to that much (state + round report); refusals give the real reason (too long / brace without its pair). (3)
runRounds: a round with refused changes gets another answer with FIX_NOTE (MAX_FIXES 2) to make them another way; a fix
round's result replaces the earlier refusals; the prompt says the reply is written before changes are checked, so never
say "saved". Pinned in verify-site-builder + verify-site-ai-rounds.

**Confirmed by Bryson 2026-12-31 ("Looks good"):** the new Book now hover (no word flip; rise, glow, light band) is approved. Keep it as the standard button hover on every site.
