---
name: client-stage-auto
topic: OS app
task: how a client's campaign stage (Onboarding, Research, Building, Final Review, Active, Optimizing, Scaling, Paused) is set, and why the portal shows the stage it does
keywords: [campaign stage, client stage, onboarding, active, optimizing, scaling, paused, final review, status tab, portal stage, stage stuck, automatic stage, stageOf, autoStage, edit status]
status: verified
summary: 2026-12-20. Bryson saw Springbok's portal at "Onboarding 1/8" ("wouldnt they be at a higher stage than this?") and chose "Make stages automatic". The stage used to be a hand-set field nothing ever moved. Now `stageOf(cl)` (netlify/lib/client-stage.mjs, mirrored verbatim in index.html) shows the later of his pick and what the facts show - intake/research -> Research, page or website written -> Building, landing/ads/website waiting on approval or ads built but off -> Final Review, ads switched on (or a website-only site live) -> Active, ads spending with 30+ days since first seen spending -> Optimizing. Scaling only by hand; Paused by hand always wins; never moves backwards. Used by the OS header, list, filter, health score, reports, portal Status tab and alerts-watch. verify-client-stage, 30 checks.
verified: 2026-12-20
---

## Rules (`autoStage`, first match wins)
| Stage | Earned when |
|---|---|
| Optimizing | a campaign is live, spend in the last 30 days, and the earliest `adPerf.runtime[*].since` (first seen spending) is 30+ days ago |
| Active | `adPerf.totals.liveCampaigns > 0` (ads switched on), or a website-only client whose site is published |
| Final Review | a pending approval of kind `landing_page`, `campaign` or `website`; or a campaign exists but none is live |
| Building | website words with services, or `landingPage.headline` |
| Research | `intakeComplete`, market research running/done, or competitors + differentiator set |
| Onboarding | otherwise |

- Facts, never a timer (same principle as KB pipeline-auto-advance). Scaling is a business call the record can't see, so only he sets it.
- `stageOf`: "paused" picked by hand wins; otherwise the LATER of `cl.stage` and `autoStage` (STAGE_ORDER). So the facts never drag a client backwards and a later manual pick stays.
- `cl.stage` is still the stored field (his pick). Edit -> Status -> Campaign Stage now shows "Moves forward on its own. Right now the facts say X: why", marks earlier stages Done and the current one "Current (automatic)" or "(set by you)". Tapping the automatic stage or anything before it stores "onboarding" = hand it back to the facts.
- Readers switched to `stageOf`: OS client header/badge, client list + stage filter, active count, `calcHealth` (OS and report-shared), client report text and stage breakdown, owner AI context, intake-overdue lists, portal Status tab (`si`), alerts-watch ACTIVE_STAGES. Test fails if any OS screen reads `cl.stage` directly.
- Springbok: if ads-sync shows a live campaign, it now reads Active everywhere with no click. I can't see live data from the cloud session.
- Harness to view any OS screen headlessly: KB site-words-in-os (fake supabase-js, real index.html).
