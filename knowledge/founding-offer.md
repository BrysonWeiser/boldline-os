---
name: founding-offer
topic: Marketing site
task: change or remove the founding-client setup-fee waiver on the website
keywords: [founding client, setup fee waived, CS:FOUNDING, first three clients, free build, scarcity claim, FOUNDING-OFFER.md, waiver banner]
status: verified
summary: 🔴 ENDED 2026-12-22 (Bryson: "End the offer fully"): FOUNDING_OFFER_ENDED = true in founding.mjs + OS mirror, closed for everyone new, existing signed founding terms honoured. Same day it was TAKEN OFF THE WEBSITE (Bryson: "on the website lets get rid of the founding offer"); both banners and their script removed, the offer itself in the OS untouched. The setup fee ($1,500 to $4,900) is waived for BoldLine's first three clients. Bryson decided this 2026-08-27 and asked for it to be advertised; it was on NO page until 2026-08-28. Now a banner on the homepage hero and on the ads landing page, sentinel-wrapped so both come out together when the third client signs.
verified: 2026-08-28
---

## 🔴 ENDED FULLY (2026-12-22)
Asked "should Deal Prep stop offering it on calls too?", Bryson picked **"End the offer fully"**.
- `FOUNDING_OFFER_ENDED = true` in `netlify/lib/founding.mjs` (and the mirror `const FOUNDING_OFFER_ENDED = true;` in
  index.html). `foundingOfferActive` is false and `foundingSlotsLeft` is 0 at EVERY count, so: the Deal Prep AI briefing
  gets no founding block (standard setup fee quoted), the Deal Prep screen shows standard prices with no founding note,
  the marketing site's `founding-status` answers inactive, and the "offer is spent" alert never fires (he ended it).
- **The free first month of lead fees:** the Contract tab checkbox now only appears for a client who ALREADY has it
  ticked (with a gold note that the offer ended and it stays until unticked). Nobody new can be given it.
- 🔴 **Existing promises are kept.** A signed/sent agreement freezes `contractFoundingFreeMonth`; `foundingFreeMonthOf`
  still reads it and billing still bills those leads at $0. A client's agreed setup comes from their own contract
  terms, never from the offer, so nothing already agreed changes.
- To bring it back one day: set both flags to false (the count logic underneath is intact) and re-add a banner.
- `verify-founding-in-deal-prep` checks the ended state: closed at every count, no places, empty prompt block, OS mirror
  agrees, checkbox gated, signed free month still billed free, alert quiet.

## 🔴 OFF THE WEBSITE (2026-12-22)
Bryson: *"on the website lets get rid of the founding offer"*. Removed the homepage banner (`marketing-src/founding-home.html`,
deleted, plus its CSS line) and the get-started banner and their show-if-still-open scripts. Nothing on the site mentions it now.
**Not changed:** the offer in the OS (Deal Prep still quotes founding terms, the count, the "offer is spent" alert, the
`founding-status` function, which nothing on the site calls any more). Asked Bryson whether the offer itself is over.
`verify-founding-offer` (both or neither), `verify-founding-in-deal-prep` and `verify-complete-plan-site` now accept a
silent site and check it is silent on BOTH pages; their banner checks only run while a banner exists.

## 🔴 WIDENED FROM 3 TO 5 (2026-09-20)

Bryson: *"I want to change the founding client offer from first 3 to first 5"*.

**Nothing on the site changed visibly.** One client is signed, so the banner was already showing
and still is. What changed is the wording (first five) and the fact that Deal Prep will now quote
founding terms for two more deals than before.

**The number now lives in ONE place: `FOUNDING_CLIENT_COUNT` in `netlify/lib/founding.mjs`.**
Everything else reads it or is checked against it. Before this change the figure was ALSO typed
out by hand in four places, two of which were the sales prompt, so widening the offer meant
finding them all.

| Where | How it gets the number now |
|---|---|
| OS mirror in `index.html` | Its own constant, **pinned equal to the lib's by a test** |
| Deal Prep sales prompt | Reads the constant (was `first 3 clients`, twice) |
| Marketing site banners (home + get-started) | Still English prose, but the **expected word is derived from the constant** in `verify-founding-offer`, so the site cannot advertise a different count from the one the code grants |
| "Offer is spent" alert | Reads the constant |

**Four holes this turned up, all found by mutation, all closed:**

1. 🔴 **The OS mirror could sit at 3 while the server said 5 and every test passed.** Deal Prep
   would quote founding terms and then show "0 of 3 places left" beside the quote.
2. 🔴 **The sales prompt quotes the figure TWICE.** Re-hardcoding one of them left the other
   reading from the constant, so the old check (`block.includes(String(COUNT))`) still passed
   while the model was told "the first 3 clients" in the sentence that leads the pitch. Now no
   other count may appear at all.
3. 🔴 **A banner saying both numbers passed.** The check found the right phrase and never looked
   for a second one.
4. 🔴 **The "founding offer is spent" alert could only ever fire ONCE in the lifetime of the
   business.** It deduped on a bare flag, which was fine while the limit was fixed. Spend the
   offer at three, widen to five, and the day the fifth signs his pitch changes in total silence,
   which is the exact thing the alert exists to prevent. It now stores
   `foundingOfferSpentAt: <the limit it fired at>`, so **raising the limit re-arms it** and
   lowering it does not double fire. The old boolean is read as "alerted at 3" so nobody gets a
   duplicate for a limit they were already told about.

**Raising the limit re-opens the offer, on purpose.** `foundingOfferActive` compares a live signed
count against the constant, so going 3 to 5 with three already signed would turn the banner back
on. Not relevant today at one signed client, but it is the behaviour to expect.

**9 mutations, all caught.** 108 suites, 0 failures.


## 🔴 SIGNED MEANS IN THE OS, AND NOTHING MOVES BEFORE THAT (Bryson, 2026-09-14)

*"until they are in the os still act as if we only have one that means dont change the banners
the offers or anything yet"* — said after being told "congrats on the third client" when the
third was only likely.

A verbal yes, a handshake, or "he's signing Friday" is **not** a client. Nothing that depends on
the count may move until the signed contract is on the record: not the site banner, not the
offer, not Deal Prep's quoted prices, not package copy, and not a number said back to him in
conversation.

The code already works this way and must keep working this way: `isFoundingClient` counts only
on `contractSigned` or `contractStatus === "active"`, so a client record that merely exists (a
prospect being prepared, someone who agreed on a call) counts for nothing. Verified again
2026-09-14. **When in doubt, count lower** — a deal that slips after the offer came down means
the site withdrew a free build worth $1,500 to $4,900 from prospects who could still have had
it, and the pitch changed on the strength of something that never happened.

As of 2026-09-14 the real count is **one**: Stencil & Thread, signed 30 August. Springbok
Wellness agreed on a call 10 September with the contract not yet sent, so it counts for nothing.


Bryson, 2026-08-27: *"for my first 3 clients I am waiving the set up fee entirely that way I
can get clients and get case studies. **I also want to advertise this as well.**"*

**It was advertised nowhere.** Checked 2026-08-28: zero mentions on the homepage, zero on the
ads landing page. He was giving away **$1,500 to $4,900** of build work and telling no one,
while an ad ran for eight days and brought 88 people to a page that never mentioned it.

## Where it is now

| Marker | File | Placement |
|---|---|---|
| `CS:FOUNDING:START home` | `marketing-site/index.html` | Under the hero "Book a Call" button |
| `CS:FOUNDING:START get-started` | `marketing-site/get-started/index.html` | Under the free-audit form, where paid traffic lands |

Above the fold at 390 / 768 / 1280 / 1600, verified in a real browser, no overflow, no errors.

## 🔴 Three wording decisions worth not re-litigating

1. **The price is stated in the same breath.** The site had **never mentioned a setup fee
   anywhere**, so "setup fee waived" would have landed on a reader who did not know one
   existed. Without the number it is a sentence, not an offer.
2. **No count of remaining spots.** *"Two spots left"* becomes a lie the moment a client signs
   and nobody edits the page, and that is the kind of thing nobody notices for months.
   *"Our first three clients"* stays true throughout. The test fails if a countdown claim
   appears.
3. **It repeats that the client pays their own ad spend.** A free build is exactly the moment
   a reader might assume BoldLine covers the advertising too, and not holding or fronting ad
   spend is the hard business rule.

## Taking it down

**When the third client signs.** Removal instructions in `docs/FOUNDING-OFFER.md`; delete
each block including its sentinels.

**🔴 `tests/verify-founding-offer.mjs` fails if ONE copy is removed and the other is left.**
A half-removed offer is worse than either state: the site would promise a free build on one
page and stay silent on the page the ads point at. Removing both together passes.

The wording itself is deliberately **not** pinned, so the pitch can be rewritten without a
test arguing about it. Six mutations, all caught: half-removal both ways, a rotting countdown
claim, a dropped price anchor, a dropped ad-spend line, and a dash creeping into the copy.

As of 2026-08-28 **zero clients have signed.** Stencil & Thread's agreement is out and their
setup fee is already waived in the OS, so they are founding client one when they sign.

## 🔴 2026-09-07 — IT TAKES ITSELF DOWN NOW. NOBODY HAS TO REMEMBER.

Bryson: *"Make sure once I land a third client that once the contract is signed that triggers
the copy and website banner to take down the offer."*

**Why a switch was not good enough.** Earlier the same day the offer was moved out of website
copy and into a constant, `FOUNDING_OFFER_ACTIVE`, after Deal Prep quoted the standard prices to
a live prospect. A constant is still a thing to forget on the single day it matters: the day the
third client signs, the site would keep advertising a free build worth **$1,500 to $4,900**, and
he would find out when somebody asked for it.

**The source of truth is now the clients themselves** (`netlify/lib/founding.mjs`). It counts
signed, real, non-internal, non-demo clients and compares to three. It cannot drift from reality
because it IS reality.

| Rule | Why |
|---|---|
| `contractSigned` OR `contractStatus === "active"` counts | Stencil & Thread signed an **emailed PDF**, not DocuSign. A signature-only test would have missed the first client |
| Demo and internal never count | The demo exists so empty screens look alive; letting it eat a founding place would be absurd |
| **Monotonic** — never re-opens if a client churns | *"We gave the first three a free build"* is a statement about history, not about current headcount. Re-opening would re-advertise something already given away |

### What changed on each surface

- **The marketing site** (both pages) — the banner is now `hidden` in the HTML and revealed only
  when `/.netlify/functions/founding-status` explicitly answers `active === true`.
- **Deal Prep's briefing** — reads the live count before writing, and **falls back to STANDARD
  prices if the lookup fails**. Quoting more than the offer is a conversation. Quoting a giveaway
  that is gone is a promise he then has to break.
- **The OS package card** — computes from the loaded client list and now shows *"2 of 3 places
  left"* rather than a fixed sentence.
- **An alert** — one message, on the transition, telling him the offer is spent and that the
  banner and pricing have already switched themselves off. A pitch that changes silently is a
  pitch he learns about from a prospect.

### 🔴 A deliberate exception to "never gate content on JS", and the reasoning

KB `content-visibility-no-js` says never hide content behind JS, because a scroll-reveal once
left the whole page blank to crawlers. **That rule still holds and is not being broken:** the
hero, packages, FAQ and reviews are all in the HTML. Verified with scripts disabled, the page
still renders **12,139 characters** of visible text.

This is one promotional claim, and it is the one thing on the page where being wrong costs real
money. So it **fails closed** in every direction: endpoint spent, endpoint 500, endpoint
unreachable, JS off — all four hide the banner. Only an explicit `active: true` shows it. Worst
case he loses a line of persuasion. The other fail direction hands out a free build.

**Verification:** `tests/verify-founding-in-deal-prep.mjs`, 33 checks, **10 of 10 mutations
caught**, plus a real browser run of all five states above.

> 🔴 **And a caught mistake worth keeping.** The first version of those tests was appended
> BELOW the file's `process.exit()`, so the whole block never ran, and the suite still printed
> "17 passed, 0 failed". Nine mutations came back NOT CAUGHT in a row, which is what exposed it.
> **A green suite is not evidence a test executed.** Mutation-test new assertions, always.
