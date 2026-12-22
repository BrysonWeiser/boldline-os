---
name: setup-free
topic: Pricing + agreement
task: change how the setup fee works, charge or waive setup, or bill a client who leaves in the first 3 months
keywords: [setup fee, free setup, setup waived, leave early, cancellation fee, early termination, terms v11, agreedSetupOf, setupPaybackOwed, charge-etf]
status: verified
summary: Since terms v11 (2026-12-22, Bryson "lets make it free but make that if they leave early then they pay that fee") a NEW client's setup on any managed plan (Ads, Combined, stores, store Complete) is FREE up front, and the package's full standard setup is owed only if THEY end the agreement before the first 3 months are up. Never owed after month 3. Launch & Hand Off keeps its $1,500 (it is the whole price). Older agreements keep the setup they were sent with.
verified: 2026-12-22
---

## The rule (Bryson, 2026-12-22)
He first said "i kind of want to get rid of the setup fee". I recommended free-but-owed-on-early-exit (keeps the commitment
the free setup buys), and he picked it: "lets make it free but make that if they leave early then they pay that fee".

- **Free up front** on every managed plan. Nothing at checkout.
- **Owed in full** (the package's standard setup, e.g. $1,500 on Growth) if the CLIENT ends the agreement during the
  first 3 months. Not pro-rated: before v11 the waived-setup payback dropped a third per month; v11 is all or nothing.
- **Never owed** once the first 3 months are done.
- A figure Bryson types in the Billing card's setup box still wins (charge $500 now: only the other $1,000 is owed on leaving).
- **Launch & Hand Off** ($1,500 one time) and website prices are untouched: there the "setup" is the whole price.
- **Complete with a website** already pays back the free build ($125 per month left of 12), so no setup payback on top (unchanged).
- Existing clients (Springbok, signed on v10) keep exactly what they signed.

## Where it lives
- Agreement: terms **v11**, `TERMS_V11_FROM` = 22 Dec 2026 8am Phoenix, in `netlify/lib/contract-shared.cjs` AND the
  `index.html` mirror (must match word for word; verify-new-pricing renders both). Key terms row reads
  "Free ($X standard; due in full only if Client ends this Agreement during the Initial Term, Section N(b))"; 3.1 says
  nothing is due before the build; Termination (b) owes the standard Setup Fee as liquidated damages.
- Helpers: `setupFreeTerms(cl)`, `defaultSetupOf(cl,pkg)` (0 on v11 managed plans), `agreedSetupOf(cl,pkg)` (typed figure
  else the default). `waivedSetupOf` measures standard minus agreed; `setupPaybackOwed` returns the whole amount on v11
  while months remain. Frozen at send as `contractWaivedSetup` (unchanged machinery).
- Billing: the Billing card's setup and Stripe checkout use `agreedSetupOf`, so checkout charges no setup line. The
  Contract tab's early-exit card already adds `setupPaybackOwed` to `charge-etf`.
- OS labels: `setupLabel(pkg, client)` shows "Setup free ($X if they leave early)" (Deal Prep, upgrade picker, wizard,
  Overview price card).
- Sales AI: `packagesPromptBlock` + the LEAVING EARLY line in `pricing-shared.mjs` say setup is free and state the catch.
- Website: pricing page "How you pay" note, from `marketing-src/services.html`: "Setting everything up is free. The one
  catch: ..."
- Tests: verify-new-pricing section 9b-2 (and 9b now pins the v10 thirds rule for old agreements).
