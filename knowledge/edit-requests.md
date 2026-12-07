---
name: edit-requests
topic: Client portal
task: let any client request an edit from their portal (hours, photos, services, contact details, reviews, wording, landing page, ads, something else) and let Bryson see, apply and close it in the OS
keywords: [request an edit, edit request, change request, websiteRequests, portal, hours change, photos, apply it, mark done, request-done, notification, alert, EDIT_KINDS, cleanRequest]
status: verified
summary: The portal's "Ask for a change" box became "Request an edit": tap a kind (Hours, Photos, Services or prices, Phone email or address, Add a review, Change some wording, My landing page, My ads, Something else; only the kinds their plan has), the common ones carry the real thing (hours and contact prefilled from the site; photos uploaded into their library), then "Request edit". Saved to websiteRequests (now SERVER-OWNED), logged, Bryson alerted "<Client> requested an edit: <kind>". OS shows kind, photos, what the site says now, and "Apply it" for hours/contact (puts it on the site + marks done); marking done goes through site.mjs request-done.
verified: 2026-12-07
---

**Ask (Bryson, 2026-12-07):** "when the client wants to change them I want in their client portal (and just requesting an edit in general) to be able to have a section where they can tell me what edit they want with the options for basic ones like changing hours or photos etc to being able to press other and describe what they want and then they press request edit and I get a notification".

**Where:** website clients, Website tab (with the care plan's monthly count in the intro); everyone else, bottom of Status. OS: Website tab (both layouts) for website clients, Overview for ads-only clients.

**Rules (`netlify/lib/edit-requests.mjs`):** kinds by plan (`editHas` in portal-website.mjs: website kinds only with a website; landing page and ads for everyone but the website-only package). Hours/contact send only what changed; bad email refused; photos must be in their library; 10 open max; saved before the alert.

**Why server-owned:** the OS used to mark done by saving its whole copy, which could erase a request the client sent while the screen was open. Now `websiteRequests` is in SERVER_OWNED_KEYS and "Mark done"/"Apply it" call `site.mjs` `request-done` (`requestDone`).

**Apply it:** hours -> `website.hours`; phone -> `businessPhone`; address -> `businessAddress`; email -> `website.publicEmail` (not the account email).

**Test:** `tests/verify-edit-requests.mjs` (47, incl. a real browser at 390 and 1280 on both kinds of portal). Older website-portal/emails/needs/pitch-preview checks updated to match.
