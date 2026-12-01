---
name: agreements-by-kind
topic: Client Portal
task: show every agreement a client has (ads or Complete, website, earlier replaced ones) in its own section of their portal, each with its own signed copy; and show the OS phone/form choice in the portal
keywords: [agreements, your agreement, website agreement, ads agreement, complete plan agreement, earlier agreements, contractHistory, contract-pdf, which=website, which=earlier, pickEnvelope, printContract, acc-web-agreement, bl-web-contract-frame, portal parity, contactWays portal, How Customers Reach You]
status: verified
summary: 2026-11-30. Bryson - "make sure any agreement that is signed website ads etc is put into its own respective category under the clients agreements page" and "make sure that anything I've updated or added or removed is also changed in the clients portal for the client". Before this the portal showed the website agreement ONLY to website-only clients, so an ads client who signed a website agreement (Springbok) could not see it. Now the portal's Account area has one section per kind - "Your Ads Agreement" (or "Your Complete Plan Agreement"), "Your Website Agreement", "Earlier Agreements" (signed ones a replacement cancelled, KB contract-replace) - each with its own signed-copy download. With only one agreement it is still titled "Your Agreement". The phone/form choice (KB landing-contact-ways) now shows in the portal's Your Information as "How Customers Reach You", editable there; a client change is noted in the OS log.
verified: 2026-11-30
---

## Pieces

- `netlify/functions/portal.mjs`: `webAgreementShown`, `earlier`, `manyAgreements`, `adsAgreementTitle`. The website
  section has id `acc-web-agreement` and frame `bl-web-contract-frame` when it sits beside the ads one;
  `printContract(id)` prints the right one. Website-only clients keep the old ids (`acc-agreement`, `bl-contract-frame`).
- `netlify/functions/contract-pdf.mjs`: `pickEnvelope(client, which, n)`, which is `ads` (default, old rules: needs
  `docusignEnvelopeId` AND `contractSigned`), `website` (`websiteDeal.agreement`, only when `status === "completed"`),
  `earlier` + `n` (index into contractHistory filtered to signed entries, the same list the portal shows). 🔴 Never an
  envelope id from the request; only ids already on that client's record.
- Portal `sanitizeFields` accepts `contactWays` only if it is one of the three real values.

## Portal parity, checked

- Images (photo/logo/both), brand kit, logo, colours, Website tab, agreements and the phone/form choice all read the same
  client record the OS writes, so an OS change shows on the client's next load.

## Tests

- `tests/verify-agreements-by-kind.mjs` (15). `verify-contract-pdf` / `verify-signed-contract` regexes accept `pick.id`.
