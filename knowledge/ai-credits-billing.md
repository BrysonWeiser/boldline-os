---
name: ai-credits-billing
topic: Platform & Billing
task: answer "can the OS's AI bots run on my Claude subscription instead of paid Anthropic credits", explain the "AI account is out of credits" message, and keep AI spend down
keywords: [anthropic credits, out of credits, credit balance is too low, claude subscription, claude plan, claude max, claude pro, your usage, api credits, console.anthropic.com, billing, auto-reload, spend limit, ai cost, model cost, cheaper model, effort, xhigh, cut the ai costs, prompt caching, cache_control, cache read, web search cost, lead scout cost, haiku 5.5, opus 5.6, sendCached, ai-cache]
status: verified
summary: 2026-12-31 - Bryson asked if the website AI and the other OS bots could use "your credits/usage" (his Claude plan) instead of paid Anthropic credits. No - the plan covers him using Claude (claude.ai, this Claude Code chat); the OS's bots run unattended on Netlify's servers through the Claude API, billed separately from the Anthropic console. No setting points them at the plan, and wiring a plan login into a server breaks Anthropic's terms and risks the account. Then "Cut the AI costs" (same day, DONE): the website AI thinks at high again (was xhigh) and rereads its conversation from the cache; the four bots that search the web (Lead Scout, deal research, market research, leak audit) turn caching on so every search step rereads earlier results at a tenth of the price; Lead Scout tries Opus 5.6 first; the client portal helper moved from Haiku 4.5 to Haiku 5.5. Every change falls back to the old way on a refusal. Pinned by verify-ai-costs.
verified: 2026-12-31
---

## The question (2026-12-31)

Bryson, after the website AI answered "The AI account is out of credits. Add credits in the Anthropic console, then try
again": *"is there a way to make the website ai and the other ai bots in the os use your credits/usage instead of using
the paid anthropic credits"*.

## The answer: no

- **Two separate bills.** His Claude plan (the one this Claude Code chat runs on) covers HIM using Claude: claude.ai and
  Claude Code. The OS's bots (website AI, site chat on client sites, Lead Scout, ad copy, reports, ARIA, etc.) run on
  their own, around the clock, from Netlify's servers, calling the Claude API. API use is billed from the Anthropic
  console (console.anthropic.com, Billing), prepaid credits.
- There is no setting that points the API at a subscription. Taking this chat's sign-in and putting it in a server would
  break Anthropic's terms (a personal plan is for a person, not an app serving his customers) and could get his Claude
  account shut off. Don't build it, don't suggest it.
- The one thing that does run on his plan is this chat: I change how the OS works. But this session can't reach his
  saved data (no Supabase access, by design), so edits to a business's own saved website (the AI-built pages are data)
  still go through the website AI.

## Credits advice already given (stay consistent)

- 2026-09-27 (KB `lead-scout`): add a small amount and set a **monthly spend limit**, auto-reload OFF, because cash was
  tight. In this session (2026-12-30) he was told to add funds and turn on auto-reload; the 2026-12-31 answer goes back to
  the spend-limit advice: whether to auto-reload is his call, a limit stops surprises.
- Console login is his personal Gmail (KB `account-email-map`); never print it in OS pages.

## Keeping AI spend down (offered 2026-12-31; DONE the same day, see "Cut the AI costs" below)

Models in use across the OS at that date (counts of mentions): claude-opus-4-8 (15), claude-sonnet-5 (15),
claude-sonnet-5-5 (8), claude-opus-5-5 (5), claude-opus-5 (3), claude-haiku-5-5 (3), claude-sonnet-5-6 (1),
claude-opus-5-6 (1, website AI), claude-haiku-4-5-20251001 (1).
Prices per million tokens in/out (skill table, cached 2026-12-10): Opus 5.6 / 5.5 $4/$20; Opus 5 / 4.8 $5/$25 (older
costs MORE); Sonnet 5.x $2/$10; Haiku 5.5 $0.10/$0.50; Haiku 4.5 $1/$5.
Levers, best first: a monthly spend limit in the console; the website AI back from effort xhigh (raised 2026-12-31) to
high for everyday edits; older Opus uses to Opus 5.6 (cheaper and newer, but 5.6 can't turn thinking off, rejects a forced
tool and temperature, so each bot needs checking); simple jobs (reading a price list, polishing a service line) to Sonnet
or Haiku 5.5. Measure on the console's Usage page before and after.

## "Cut the AI costs" (Bryson, 2026-12-31, DONE and LIVE: merge 86acc17, restore point rollback/20270101T015003Z = 706e324)

Prices checked on the live pricing page that day (per million tokens, input / output, cache read): Opus 5.6 and 5.5
$4 / $20, read $0.20; Opus 5 and 4.8 $5 / $25, read $0.50; Sonnet 5.6 $2 / $10, read $0.10; Sonnet 5 $2 / $10, read
$0.20; Haiku 5.5 $0.10 / $0.50 (prompts over 100k tokens: $0.50 / $2.50); Haiku 4.5 $1 / $5. Cache writes cost 1.25x
input (5 minutes) or 2x (1 hour). Web search is $10 per 1,000 searches plus the tokens. The cost page: caching is the
first lever ("by default every turn of an agentic task resends the entire growing conversation"); on Opus 5.5, xhigh
cost about 2.5x high for about 1.4 points more on a coding benchmark. No usage data was available from this session, so
savings were given to Bryson in words, not dollars. Check the console's Usage page (by model) after a few days.

What changed:
1. **Website AI** (`site-ai-background.mjs`): effort `xhigh` -> `high` (xhigh was raised that morning for "think for
   itself"; the thinking rules in the prompt carry that upgrade). Four cache points, the most a request may carry, longer
   lived first as the API requires: instructions (1h, existed), pictures (1h, existed), the end of the conversation so far
   (1h, NEW, `markHistory`), and a moving top-level `cache_control: {type: "ephemeral"}` (5m, NEW) so each round rereads
   the round before. 🔴 The history point is only set while the whole chat will still fit next time
   (`sent.length + 2 <= MAX_TURNS`): the OS sends up to 30 messages, the server keeps the last 16, and once a chat is
   longer the oldest turn drops off every message, so the start moves and a mark would pay the dearer write and never be
   read. The state of the site and his new message always sit after the history point (they change every message).
2. **The four bots that search the web** (Lead Scout, deal research, market research, leak audit) go through
   `netlify/lib/ai-cache.mjs` `sendCached`: a top-level cache point plus one on the instructions (5m). Why it matters: a
   search is a loop on the API's side and each step bills every result so far as fresh input; the docs (tool use with
   prompt caching): "When your request has prompt caching enabled and Claude uses a server tool such as web search ...
   the API automatically places a cache breakpoint on the server tool result before running the next iteration", and
   "Requests without prompt caching do not receive the automatic breakpoint". Before this, none of them had a marker.
   Lead Scout runs up to 14 searches to find businesses and 5 per business to check them, so it gains most.
3. **Lead Scout** ladder: `claude-opus-5-6` (effort high, strict list) is the new first rung; the old ladder (opus-5 +
   effort + strict, opus-5 plain, opus-4-8) follows unchanged. `stop_reason: "schema_enforcement_failed"` (newest models,
   an answer that does not match the list's shape) is thrown away unread and resent twice at most, then the error lets
   the next rung try. Remember the ladder sticks to the first rung that wins for the rest of a run (`diag.rung`).
4. **Client portal helper** (`portal-assistant.mjs`): `claude-haiku-5-5` with `thinking: {type: "disabled"}` (accepted at
   the default effort, medium) and `max_tokens` 900 (this model counts the same text as about 30% more tokens; was 700).
   A 400/404 for it answers with the old Haiku 4.5 exactly as before; `stop_reason: "refusal"` returns a plain line
   pointing to BoldLine. Its client-facing error lines lost their em dashes (standing no-dash rule).
   `PORTAL_ASSISTANT_MODEL` in Netlify still overrides the model if it is ever set.

🔴 Safety net everywhere: a 400 whose message mentions the cache is sent again at once without the cache point
(`sendCached`; in the website AI, `askModel` drops the top-level point and retries the same step). A credit-balance 400
does not mention the cache, so it still surfaces as the out-of-credits message.

Deliberately NOT changed (and why): the Opus 4.8 writing jobs (reports, newsletter, landing copy, ARIA, market research's
model): no thinking and small output caps today, Opus 5.6 cannot turn thinking off and refuses a forced tool, they are
low volume and client facing, so the saving is small and the risk is not. Deal research: low volume, and Bryson reads
its brief on calls (style he relies on). Opus 5.5 jobs (leak audit, blogs, site build) and Sonnet 5 / 5.5 jobs: same price
as the newest version, nothing to gain. Site chat: already Haiku 5.5 at effort low. Later, if volume grows: the Batch
API (half price) for scheduled writing jobs, and Sonnet for reports or newsletters (a tier change, his call).

How to see it working: the website AI logs tokens per round as in / cached / written / out (Netlify function logs);
"cached" should be most of the input from the second round on and on his next message in a short chat. On the console's
Usage page, cache reads show apart from input.

Tests: `verify-ai-costs` (35: the helper, the guard that every web-searching bot turns caching on, the ladder, the portal
helper, no dashes in its client lines), `verify-site-ai-rounds` (50, incl. the four-point limit and the cache retry),
`verify-market-research-run` (reads the instructions out of the cached block), `verify-site-custom-pages`.

