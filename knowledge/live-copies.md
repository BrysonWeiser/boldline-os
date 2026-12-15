---
name: live-copies
topic: Clients & approvals
task: send clients a copy of new ads and landing pages instead of asking them to approve, while any spend past their signed budget still needs their yes (agreement terms v10)
keywords: [approval, approvals, send for approval, copy, live copy, live_copy, send them a copy, terms v10, contract v10, business facts, budget sign-off, ad budget, over budget, bigger budget, approve a bigger ad budget, edit-ads, edit-landing, request an edit]
status: verified
summary: Bryson 2026-12-13 - "instead of sending ads and landing pages for approval we just send them copies ... they don't know what they are looking at", then "update it so all contracts new and renewals from now on have the new wording" and NO message to current clients. Agreement terms v10 (from 13 Dec 2026 7pm Phoenix): clause 1.3 says ads and landing pages need no approval, the client gets a copy when each goes live and can ask for a change (done within 2 business days), ads state only the "Business Facts" the client gave in writing (intake form or portal), and spend is never started or raised past the Client Ad Budget in the agreement (or a bigger monthly amount they approve later, incl. in the portal). 🔴 UPDATE 2026-12-14 (Bryson: "just make that live for everyone"): the copy flow now applies to EVERY client, including those signed on earlier terms (today that is only Springbok; Stencil & Thread ended 2026-11-16, KB stencil-and-thread-deal); he sends each a short message about the change. Their signed agreement document is NOT edited (it still shows the old 1.3), so the client's written OK to that message is the paper trail. A client who wants to keep approving gets `keepApprovals: true` on their record (no UI yet; set it by hand). Websites are unchanged (two change rounds before launch).
verified: 2026-12-14
---

- **Who is on it:** every client except the house account and anyone with `keepApprovals: true` (since 2026-12-14; it was v10-only for one day). OS `liveCopies(cl)`, portal `liveCopiesOf(cl)`. The contract wording still follows the terms version: only v10 agreements carry the new clause.
- **Budget check (OS):** `signedBudget` = first number in `adBudget` (a range counts as its LOWER end), raised by any APPROVED approval carrying `monthly`. `liveDailyNow` = last sync's `adPerf.totals.liveDailyBudget` + `recentLaunches` since that sync (raises always; launches until the sync lists them live). `withinSignedBudget(cl, addDaily, dropDaily)` = (now - drop + add) x 30.4 <= budget + 1. No budget typed = nothing signed off = it asks.
- **Ads:** campaign build (Google + Meta cards) on v10 inside budget makes NO client approval, just a log line; past budget it makes a campaign approval titled "Approve a bigger ad budget" with `monthly`. `launchGate` lets a v10 enable through inside budget. On launch, `decideAction` adds `recentLaunches` and emails `live_copy` (ad text from `exec.copy`).
- **Raises:** a v10 `set_daily_budget` raise past budget is held (state `over-budget`). The queue shows "Ask <client> in their portal" -> `askBudgetRaise` makes a `budget` approval with `daily` + `monthly` and emails approval_request. Once they approve, the raise is a normal Approve. Approving a `budget` item in the portal only records it (no API call).
- **Landing page:** v10 hides "Send for approval". Going live emails `live_copy` once per version of the page (`landingPage.copyKey` hash of headline/subheadline/bullets/cta, `copySentAt`); a "Send <client> a copy" button resends by hand.
- **Email:** `live_copy` in `client-emails-shared.mjs`, NOT in EMAIL_TYPES (like approval_request it is sent by the OS, not the Emails tab). Never says approve/review. Links "tell us here" to `portal#edit-ads` / `#edit-landing`; `EDIT_CARD_JS` `blEdHash()` opens the tab with the card and picks that kind (unknown kind -> Something else). Buttons "See Your Results" / "See the Page" have pictures in `marketing-site/email/v1/`.
- **Portal:** Review tab line on v10: "Anything that changes what you spend waits here for your OK. Your new ads and landing pages we just send you a copy of..." Old terms keep "Nothing goes live without your OK."
- **Not built (optional, offered):** a portal "Your business facts" card with "These are right" / "Change something".
- **Tests:** `tests/verify-live-copies.mjs` (87 checks). `verify-launch-gate` and `verify-group-picker` now run as old-terms clients on purpose.

## Sweep 2026-12-14: everything that described the old approval step
Bryson: "make sure that we didn't only change the contract wording but we also updated the website (if needed) and then
how our systems work in the os and client portals". Found and changed:
- **Welcome email** step 3 now "we email you a copy of each when it goes live"; **Contract Signed** email no longer says
  "You'll approve everything before anything goes live" (says copies + never past the budget without your OK).
- **Portal** Your Information subtitle: "Your ads only say what's written here, so keep it current" (the Business Facts).
  Review tab wording was already switched.
- **Marketing site** How it works, Launch step: "we email you a copy of every ad and your page" (edit `marketing-src/how.html`,
  then `node scripts/build-marketing-site.mjs`; never the generated file). The site never promised ad approvals; website
  FAQs keep "approve before it goes live" because websites still have review rounds.
- **OS** generic Client Approvals card example now "A bigger ad budget".
- Checked and left alone: portal onboarding assistant (only covers account access), auto-builder (drafts, never asks the
  client), owner-side "Approve" buttons (Bryson's own launch press), "Approve the plan" on the site (= signing).

## Retired asks: no reminders, no portal card, no held launch (2026-12-14)
Bryson: "make sure ... I still get all of the approvals for the ads and the landing pages like normal but the clients
don't and also that the emails that nudge me and the clients ... doesn't go out because there is nothing for them to approve".
- **His own approvals are unchanged:** every campaign build still queues "Launch ... campaign" in his Pending Approvals
  (`pendingActions`) and nothing spends until he presses Approve; landing pages still go live only when he publishes.
- **`netlify/lib/live-copies.mjs`** (server) + OS mirror: `liveCopiesOf`, `isMoneyAsk` (kind `budget`, or any ask with
  `monthly`), `askRetired` (campaign / landing_page ask WITHOUT money on a copy-mode client), `openAsks`.
- A retired ask stays on the record as history but: the portal hides it (Review tab + badge use `openAsks`), the
  alert watcher neither nudges Bryson (`staleUnnudged`) nor emails the client (`chaseable`), the OS alerts and the
  Client Approvals card skip it, and `launchGate` ignores it (past budget only a money ask counts, else "Ask in their
  portal", which for a launch now makes a `campaign` ask with `monthly` so their yes starts it).
- Bug fixed on the way: the raise ask had no `monthly`, so an approved raise did not lift the budget limit. Now it does.
- Screenshots of the new emails, portal and site: scratchpad only (not committed).

## Per-client switches (2026-12-14): "Brendon wants to see the landing pages before they go live"
- Two switches on the client record: `approveLanding` and `approveAds` (both off = copies). `keepApprovals` = both,
  still honoured; flipping one switch on a keepApprovals client splits it into the two.
- **Where Bryson flips them:** the client's **Portal** tab, top of the "Client Approvals" card (both), plus a small
  landing-page one on the landing page card. Each flip is logged. Flipping sends nothing and changes nothing live.
- Rule: `copiesFor(cl, "landing"|"ads")` in `netlify/lib/live-copies.mjs`, mirrored as `liveCopies(cl, what)` in the OS.
  No `what` = the budget rule, which holds for every client on copies at all (even with approveAds on, a raise past
  the budget is held). `askRetired` is per kind, so a page ask for a client with approveLanding is shown, chased and
  publishes on their Approve, exactly like before. Portal wording comes from `reviewLine` / `reviewEmpty` per combination.
- Fixed on the way: the Client Approvals card used to rewrite the list from its filtered view, which would have
  deleted retired asks from the record when he added or removed one.
- Springbok: Bryson flips "approves landing pages first" ON himself (the switch lives on the record in the database).
