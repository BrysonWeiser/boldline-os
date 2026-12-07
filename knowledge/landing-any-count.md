---
name: landing-any-count
topic: Client sites
task: make every list on landing pages and websites (reviews, benefits, steps, people, photos, services) look right with any number of items
keywords: [any count, sideways scroll, swipe strip, no horizontal scroll, booking days wrap, two reviews, grid columns, orphan, lopsided row, empty column, steps n1 n2, gallery g6, revs n1 n2 n4 n5, SITE_COUNT_CSS, bento n5, verify-any-count]
status: verified
summary: Lists now fit their count. Landing page reviews show every review (no longer cut to 2) in a grid sized to the count (classes revs.n1..n6); steps n1/n2 centre; six gallery photos use g6 (3 across, nothing hidden on a phone). The proof quote only takes a review out of the list when there are 4+, the band snippets when 5+. Websites got SITE_COUNT_CSS (1 item centred, 2 as a pair, 4 as 2x2, 5 as 3 then 2 centred) and the Showcase tile wall's 5th tile spans the row. Policed in a browser by verify-any-count (standing rule in CLAUDE.md). 2026-12-07: nothing scrolls sideways any more; the swipe photo strip is gone for good and booking days wrap.
verified: 2026-12-07
---

**Ask (Bryson, 2026-12-03):** "always make sure with anything for the landing pages and websites that they are always formatted no matter how many there are or how big they are. like for this there is only two reviews (even though there is 3 and I want the 3 shown) but they are not formatted properly even if there were only two."

**What was wrong:** two reviews sat in a three-column grid with an empty column; the new design pulled a review out as the big quote, leaving 2 of 3 in the list; one or two steps sat in a third of the width; six photos on a phone lost one to the "hide the odd one" rule; website grids were fixed at 3 or 4 columns.

**Where:** `netlify/functions/landing.mjs` (`countStyle`, `revs n${count}`, `steps n${count}`, gallery `g6` plus the recount script), `netlify/lib/landing-mix.mjs` (quote only with 4+ reviews), `netlify/lib/site-render.mjs` (`SITE_COUNT_CSS`, uses `:has()`).

**The test:** `tests/verify-any-count.mjs` renders landing pages (classic and four mixes) and all four website designs with 1 to 6 of everything, at 390, 768 and 1280, and fails any grid row that hugs one side with more than 24px of extra gap on the other. Mutation-checked: removing the two-review rule or the website pair rule makes it fail. Intentional uneven layouts are skipped: the mosaic gallery, the bento benefits with 2+ lines, and the Showcase tile wall (big-tile rows at 3 and 4). A new list goes into this test.

## Nothing scrolls sideways (2026-12-07)
**Ask (Bryson, screenshot of the Springbok "Take a look inside" swipe strip):** "with the pictures i also never want to have to scroll like this for anything on websites or landing pages."

**Changed:** the mix's `strip` gallery option is removed from `MIX_SLOTS.gallery` (now grid or mosaic; mosaic only at 3 or 5 photos) along with its CSS and the "Swipe for more" hint. Booking widget days (`.bk-days`) were a sideways flex row; now an auto-fill grid that wraps. Bento benefits needs 2+ lines (one line alone left half the row empty, exposed by the new seeds).

**Enforced:** `verify-any-count` now also fails any element with `overflow-x:auto|scroll` whose content is wider than its box, on every page and width it renders (mix seeds 1 to 6). Static checks: the booking widget has no sideways overflow and the mix can never pick `strip`. Mutation-checked: forcing `.gal` back into a sideways row fails it at every width.
