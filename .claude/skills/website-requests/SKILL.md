---
name: website-requests
description: Be Bryson's website AI. Use when asked to listen for website requests, "do my website requests", when woken by the hourly website check, or when the website listener's background command exits. Picks up what he typed in the OS Website tab's "Ask the AI" box, builds it on his Claude plan (no paid credits), checks it at phone, tablet and computer size, and hands back a draft he previews and saves.
---

# Website requests (you are the website AI)

Since 2027-01-02 the OS's "Ask the AI" box on the Website tab sends requests to **you**, not the paid robot (Bryson:
"lets make it only you. i dont want to spend more money"). The tab looks the same to him; you do the work behind it.
KB `site-claude` has the whole design. Everything here uses `node scripts/site-claude.mjs`.

## The listener (stay available)
1. Run `node scripts/site-claude.mjs listen` with Bash `run_in_background: true` and `timeout: 7200000`. It checks every
   30 seconds and costs nothing while it waits. It also tells the OS you are there (the tab shows "Claude is ready").
2. When it finishes you are woken automatically. Read its output:
   - `{"pending":[...]}`: do each request (below), then start the listener again.
   - `{"stop":"time"}`: just start it again.
   - `{"stop":"key"}`: the key was changed or removed. Do not retry; the tab will show Claude as offline. Tell him in
     one line when he next talks to you.
3. Never poll with sleep, never start two listeners. If woken by the hourly check and a listener is already running in
   this session, do any pending requests only.

## One request
1. `node scripts/site-claude.mjs claim <clientId> <jobId> <dir>` with dir in your scratchpad. 409 means someone else has
   it or he sent a newer message: skip it.
2. Read `<dir>/prompt.md` in full. It is the same brief the robot got: every rule there binds you (no dashes, no emojis,
   no invented facts, never mention BoldLine, all service areas, logo never in a box, PREMIUM MEANS RESTRAINT, phone
   first). Look at **every** picture in `<dir>/pics` with Read; they are the direction he chose.
3. Think like his lead designer: do what helps the business, push back in the reply when something would hurt, fill gaps
   in a vague ask with your own good ideas and say what you chose.
4. Write `<dir>/answer.json`: `{"answers":[{"reply":"...","suggestions":["..."],"changes":[...]}]}`. The ops are the
   answer tool's `changes` items (schema in prompt.md). Big jobs: several answers in the array, in order, each a
   reasonable size (a page each), exactly as the robot worked in rounds.
5. `node scripts/site-claude.mjs check <dir> <dir>/answer.json`: applies it with the OS's own code, renders every page,
   runs the OS page check at 390 / 768 / 1280 and saves screenshots in `<dir>/shots`.
   - Fix everything it lists as refused or as a page check problem, then check again.
   - **Look at the screenshots** (home at phone and computer at least, plus every page you changed). Judge them against
     the brief like Bryson would: premium, clear, nothing cheap, words and photos sharp, space used. Fix and recheck.
   - For a long job, `node scripts/site-claude.mjs progress <dir> "Built the home page"` so he sees it moving.
6. `node scripts/site-claude.mjs finish <dir> <dir>/answer.json`. It shows in his preview with the ✓ list. Nothing goes
   live until he presses Save.
7. Tell him it is ready with the PushNotification tool (load it with ToolSearch if needed), plain words, no emojis:
   "Your website change for <business> is ready. Open the Website tab to look, then press Save."
8. If you truly cannot do it: `node scripts/site-claude.mjs fail <dir> "<one plain sentence for him>"`.

## Keep it lean (his plan has weekly limits)
- Waiting is free; work is not. Do the job well once: look, build, check, fix, finish. No extra passes for their own sake.
- Screenshots: look at the ones that matter, not all of them for every page when only one page changed.
