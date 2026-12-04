---
name: landing-review
topic: Reports & AI
task: have the weekly AI review judge the landing page too, and alert Bryson when the page is why clicks are not turning into leads
keywords: [landing page review, conversion rate, page is the problem, verdict, weekly briefing, ads vs page, landingReview, LandingReviewNote, click rate]
status: verified
summary: The weekly internal briefing (report-shared processWeekly, Monday) now also gets the client's live landing page (rendered as a visitor sees it) plus the numbers that separate an ad problem from a page problem: ad click rate, and the share of clicks that became a lead (healthy service page 5 to 10%). The model writes a "Landing Page" section starting "Verdict: PAGE / ADS / BOTH / FINE / TOO EARLY" with reasons and up to three fixes. PAGE or BOTH sends Bryson an alert (email, text, push) and puts a note at the top of that client's Landing Page tab in the OS for 3 weeks. Nothing on the page is changed automatically; the client's own report never mentions it.
verified: 2026-12-04
---

**Ask (Bryson, 2026-12-03):** "when the ai bots for the ai evaluate everything i not only want them to look at the copy but also the landing page and if they deem it that the landing page is the reason we arent converting then I need to know".

**The logic (`netlify/lib/landing-review.mjs`):** people not clicking is the ad's job; people clicking and not asking is the page's. Numbers hint: PAGE when 60+ clicks in 30 days, ad click rate 1%+, and under 3% of clicks became a lead; ADS when 2,000+ views and click rate under 1%; TOO EARLY under 60 clicks. Leads are the larger of the OS lead log and the ad platform's conversions, so calls the platform counted are not read as the page failing. A phone-only page carries a caution to the model that uncounted calls make the number look worse than it is. The model gets the final say; if it leaves the verdict line out, the numbers decide.

**Dials to tune after real data:** `MIN_CLICKS`, `CTR_OK`, `PAGE_RATE_LOW` at the top of landing-review.mjs. Chosen from industry norms, not from our own accounts yet.

**Where it shows:** the weekly internal briefing email (new section before What's Next); an alert titled "The landing page looks like why X isn't getting leads"; `client.landingReview` drives `LandingReviewNote` in the OS. Skipped for BoldLine's own account and clients with no page. Test runs never alert or save.

**Test:** `tests/verify-landing-review.mjs` (22 checks, renders a real page).
