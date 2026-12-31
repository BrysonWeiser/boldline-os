---
name: ai-credits-billing
topic: Platform & Billing
task: answer "can the OS's AI bots run on my Claude subscription instead of paid Anthropic credits", explain the "AI account is out of credits" message, and keep AI spend down
keywords: [anthropic credits, out of credits, credit balance is too low, claude subscription, claude plan, claude max, claude pro, your usage, api credits, console.anthropic.com, billing, auto-reload, spend limit, ai cost, model cost, cheaper model, effort, xhigh]
status: verified
summary: 2026-12-31 - Bryson asked if the website AI and the other OS bots could use "your credits/usage" (his Claude plan) instead of paid Anthropic credits. No - the plan covers him using Claude (claude.ai, this Claude Code chat); the OS's bots run unattended on Netlify's servers through the Claude API, billed separately from the Anthropic console. No setting points them at the plan, and wiring a plan login into a server breaks Anthropic's terms and risks the account. Ways to keep it down - a monthly spend limit, cheaper models for simple bots, lower effort for everyday edits.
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

## Keeping AI spend down (offered 2026-12-31, not yet done)

Models in use across the OS at that date (counts of mentions): claude-opus-4-8 (15), claude-sonnet-5 (15),
claude-sonnet-5-5 (8), claude-opus-5-5 (5), claude-opus-5 (3), claude-haiku-5-5 (3), claude-sonnet-5-6 (1),
claude-opus-5-6 (1, website AI), claude-haiku-4-5-20251001 (1).
Prices per million tokens in/out (skill table, cached 2026-12-10): Opus 5.6 / 5.5 $4/$20; Opus 5 / 4.8 $5/$25 (older
costs MORE); Sonnet 5.x $2/$10; Haiku 5.5 $0.10/$0.50; Haiku 4.5 $1/$5.
Levers, best first: a monthly spend limit in the console; the website AI back from effort xhigh (raised 2026-12-31) to
high for everyday edits; older Opus uses to Opus 5.6 (cheaper and newer, but 5.6 can't turn thinking off, rejects a forced
tool and temperature, so each bot needs checking); simple jobs (reading a price list, polishing a service line) to Sonnet
or Haiku 5.5. Measure on the console's Usage page before and after.
