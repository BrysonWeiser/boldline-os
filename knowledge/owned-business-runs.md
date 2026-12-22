---
name: owned-business-runs
topic: My Businesses
task: choose whether one of Bryson's own businesses runs a website only, ads with a landing page, or both; hide tabs that don't apply
keywords: [website only, ads only, ads and landing page, what it runs, runs, bizRuns, BIZ_RUNS, BizRunsCard, AddBusinessSheet, my businesses tabs]
status: verified
summary: 2026-12-22. Bryson - "i need a way to choose if i only want a website or to run ads with a landing page etc." Each owned business has `runs`: both (default, how every business worked before) / website (Website only) / ads (Ads + landing page). Picked on the Overview tab ("What X runs") and when adding a business. Website only hides Campaign, Package, Competitors, Reports and the Where to advertise box; Ads + landing page hides the Website tab unless a website was already built there, and then How customers book shows on the Assets tab. My Businesses progress pills follow it. Nothing is ever deleted. Clients are unaffected.
verified: 2026-12-22
---

- Helpers in index.html next to `isOwned`: `BIZ_RUNS`, `bizRuns(c)` (always "both" for a client).
- TABS filters in ClientHub; `bizSteps` filter; `BizRunsCard` (Overview) + `BizRunsTiles` (also in AddBusinessSheet);
  `makeOwnedBusiness` stores `runs`.
- Photo roles were ALREADY there for his businesses (asked the same day, "set which images are what"): Assets tab >
  Media (Photo / Logo / Both + "Shows:" type), and the Website tab's photo manager. New the same day: a photo per
  booking package (KB booking-examples).
- Test: `tests/verify-owned-business-tools.mjs`.
