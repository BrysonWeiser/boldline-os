---
name: site-claude
topic: Website
task: the website AI is answered by Claude on Bryson's own Claude plan instead of the paid API robot; set up or debug the listener, the hourly backup check, the private key, "Claude is offline", a request stuck waiting, or how a Claude session builds and hands back a website change
keywords: [site-claude, website requests, listener, Claude is ready, Claude is offline, Connect Claude, Make my key, x-claude-site-key, site-claude.mjs, scripts/site-claude.mjs, website-requests skill, siteAiJob queued, by claude, hourly website check, no paid credits, plan usage, site-job.mjs, prepareSiteJob, pictureJobs, finishSiteDraft, SiteClaudeStatus, SITE_AI_CLAUDE_WAIT]
status: built
summary: 2027-01-02 - Bryson "lets make it only you. i dont want to spend more money if i dont have to", "keep the os the same look as it is now just instead you do all the back end stuff", "what if when i press send it sends straight to you because 1 check every hour ill never be able to get anything done". The Website tab's Ask the AI box now QUEUES each message (site-claude ask) instead of calling the paid robot. A Claude Code session on his plan keeps a listener running (a plain 30s loop in scripts/site-claude.mjs, free while waiting) that picks it up within about a minute, claims it (gets the robot's exact brief, state, conversation and pictures), builds it, checks it locally at 390/768/1280 with screenshots, and finishes (the server applies the ops through applySiteOps and writes data.siteAiJob in the robot's shape, so the OS shows it unchanged). Only his Save makes it live. An hourly backup check (7am to 10pm Phoenix) wakes the listener session if it fell asleep. Private key made in the OS (Connect Claude), stored as a hash, pasted into the Claude app's secure credential box for os.boldlinemedia.com. No paid credits.
verified: 2027-01-02
---

## What he asked
- Asked first whether the OS bots could use his Claude plan (no: a server cannot use a personal plan, KB ai-credits-billing).
  Then proposed making the website AI "an extension of you" in its own channel. That IS allowed: it is him using Claude
  Code (a session on his plan), not a server borrowing his login.
- "lets make it only you", "keep the os the same look", then rejected hourly-only ("ill never be able to get anything
  done"), so: a listener that starts within a minute, with the hourly check as a backup.

## How it works
1. **OS** (index.html `SiteAIChat`): same box, preview, ✓ list and Save. Send calls `siteClaudeCall({action:"ask"})`
   (gz body as before). The job goes on `data.siteAiJob` as `{status:"queued", by:"claude"}`; the OS polls the SAME
   `site-ai-poll` as before. `SiteClaudeStatus` at the top of the chat: "Claude is ready" (listener seen in the last 150s),
   "Claude is offline" (waits for the hourly check), or the one-time "Connect Claude" card (Make my key, shown once,
   Copy). Wait is 2 hours (`SITE_AI_CLAUDE_WAIT`) because a queued request may wait for the hourly check; the build
   resumes after a refresh as before. The page check no longer sends a second request on its own (Claude checks before
   answering); problems show with an "Ask Claude to fix these" button.
2. **Server** `netlify/functions/site-claude.mjs` (`handle(req, db)`):
   - Owner (signed in): `ask` (checks Signature/own, stores the request in owner-files `<clientId>/claude/<jobId>.json`,
     queues the job), `status`, `make-key` (random `bl_...`, stored as a sha256 hash in `_claude/key.json`; a new key
     switches the old off).
   - Claude (header `x-claude-site-key`): `ping` (heartbeat to `_claude/listener.json`, returns queued jobs and any
     Claude-claimed job silent for 40 minutes), `claim` (marks running, returns the robot's system prompt + NO_DASH_RULE,
     state, turns, picture links with their labels, the answer tool schema, the client and draft), `progress`, `finish`
     (applies every answer with cleanAnswer + applySiteOps ON THE SERVER, finishSiteDraft, writes the job only if it is
     still the current job id; `dry:true` returns done/skipped without storing), `fail`.
   - 🔴 No paid AI client in it. 🔴 Its only write is `siteAiJob` (a draft). 🔴 A newer message always wins.
3. **Shared prep** `netlify/lib/site-job.mjs`: prepareSiteJob, pictureJobs, writeJob, finishSiteDraft moved out of
   site-ai-background unchanged, so both answerers see the same material. The paid robot still exists and works but the
   OS no longer calls it (`verify-site-claude` fails if anything in index.html does).
4. **Claude side** `scripts/site-claude.mjs` (`listen`, `claim`, `check`, `finish`, `progress`, `fail`) and the runbook
   skill `.claude/skills/website-requests/SKILL.md`. `check` applies the answer locally with the OS's own code, renders
   every page, runs the OS page check (sitePhoneMeasure) at 390/768/1280 and saves phone + computer screenshots.
   Node fetch needs `NODE_USE_ENV_PROXY=1` here; the script restarts itself with it.

## Setup he does (once)
1. OS: any of his businesses → Website tab → Edit the website → Ask the AI → "Make my key" → Copy key.
2. Claude app: paste it into the secure box Claude shows (request_credential for host os.boldlinemedia.com, header
   x-claude-site-key). Saved on the environment "Business" (env_01PgZzN136TexznpZXFHzMq2), so every session there has it.
No Netlify step.

## Running
- Listener session: a dedicated Claude Code session ("Website builder") runs the skill: listen in the background, do
  requests, push a notification, listen again.
- Hourly backup: a scheduled task, 7am to 10pm Phoenix, wakes that session to restart the listener if needed and do
  anything waiting.
- Costs: no API credits. It uses his Claude plan's usage only while working; waiting is free. Weekly plan limits apply.

## Verified
`tests/verify-site-claude.mjs` (55 checks): the whole loop against a stand-in database (key hash only, queue, heartbeat,
claim brief = robot's rules + pictures, dry run, finish through applySiteOps, draft only, newer message wins, stale
build re-offered, new key kills the old), the OS wiring, and `check` rendering + page checking + screenshots.
