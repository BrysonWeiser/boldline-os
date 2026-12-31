---
name: website-booking-intake
topic: Website
task: set or change how a business takes customers through its website (quote form, online booking with packages and times, its own booking link like Square or Calendly, or call first), set up booking packages and hours, block time, see or cancel bookings
keywords: [booking, vehicle size, size pricing, vip, how often, pick one, oneOf, questions, depositPct, progress bar, back button, verify-booking-steps, book online, online booking, packages, time slots, book page, intake, how customers book, quote form, booking link, square, calendly, housecall pro, call first, intakeOf, bookingOn, booking.mjs, book.mjs, booking-widget.mjs, BookingCard, /book, travel time, buffer, block time, WA-3, two rounds of changes, deposit, mark paid, landing page booking, calendar bookings, address question, askAddress, bk-phone]
status: verified
summary: 2026-12-29: STEPS ONE AT A TIME + VEHICLE SIZE PRICING + VIP + PICK-ONE ADD-ONS + QUESTIONS + DEPOSIT % (Covet spec) - progress bar, Back/Continue on every step; booking.vehicle (sizes with examples, unsure line, optional year/make/model/color), package prices per size (set, else read from the description "Truck $280"), VIP = the subscription packages themselves (How often: One time or each plan package, frequency from its name, money off from its Money off box or "$X off" text, first visit full price, hidden as cards), add-on oneOf groups, booking.questions, booking.depositPct (half of total). All off unless set. 2026-12-26: ADD-ONS + GROUPS - booking.addons (name, price, extra minutes, desc, only:[package ids]) ticked after a package on the Book page, time added so only long-enough slots show, on the booking/lead/email/dashboard payload, full online payment adds priced add-ons; packages have a group heading; the price-list reader sorts packages/add-ons/memberships/notes as the file does. 2026-12-25: "Upload a price list" in Packages - a PDF, photo of the menu, CSV or pasted text is read by the AI into packages (name, price, time, what is included; extras listed apart); he presses Add all or Replace, then Save booking setup. Bryson, 2026-10-07 - the detailing business should show its number for callers but let customers book by tapping a package, picking a day and time, and giving the address and their details; then "modify websites (my other businesses and my clients) to include whatever booking system they have ... and it won't count as one of the two client edits". Built one setting per business, `cl.intake.how` (quote | book | link | call), that decides where every main website button goes, plus a built-in Book page (packages, working hours, travel time between jobs, soonest-allowed window, blocked time, never double-booked), a "How customers book" card on every website's Website tab, and agreement WA-3 saying this setup is never a round of changes. 2026-10-08 ("do all those next"): landing pages follow the same choice with the same booking steps, packages can carry a deposit paid to the business's own payment link, and his own businesses' bookings show on the OS Calendar and in the morning digest.
verified: 2026-12-29
---

## What he asked (2026-10-07, about 9:40pm Phoenix)

1. "For the detailing business we will want it so our number is displayed if they want to call us but
   they can book by just pressing what package they want (which we will set up later) and then choose a
   date and time and put in the location plus their info"
2. Mid-build: "I essentially want to be able to modify websites (my other businesses and my clients) to
   include whatever booking system they have whether it is requesting a quote and they fill out a form or
   they do what I just described and book directly through the website and any other possible ways to get
   clients for whatever business ... (and it won't count as one of the two client edits because it's just
   to fit how their business takes clients)"

## The setting: `cl.intake`

`netlify/lib/booking.mjs` `intakeOf(cl)` resolves `cl.intake.how`:

| how | Every main button (header, hero, footer pill, closing band) | Falls back to the quote form when |
|---|---|---|
| `quote` (default) | the Contact page form, as every site worked before | never |
| `book` | the built-in Book page `/book/` | there is no package yet |
| `link` | their own booking system, `intake.link`, opened in a new tab | the address is not `https://` (scripts and bare domains are refused) |
| `call` | `tel:` the business phone (`intake.callLabel`, default "Call now") | there is no phone number |

- **Back-compat:** with no `intake.how`, `booking.on` true means book.
- **The phone number** now shows in the website header on computers (`.hph`, hidden under 1000px, where
  the footer pill already has a call button). It shows for every method except call, where the button
  already calls.
- **The quote form stays** on the Contact page whatever is picked.
- **One button builder:** `site-render.mjs` `ctaBtn(C, base)` builds every main button.
- **OS mirror:** `osIntake` in `index.html` gives the same outcome. `verify-booking` compares the two on
  seven cases.

## The built-in Book page

- **Data:** `cl.booking`:
  - `packages[{id,name,price,minutes,desc,deposit,depositLink}]` (up to 12);
  - `hours[7]` (minutes from midnight; default Mon to Sat 8 to 5, Sunday closed);
  - `buffer` travel time (default 30 min);
  - `leadHours` soonest-allowed window (default 12h);
  - `daysAhead` (21), `step` (30), `note` (line under the heading), `cta` ("Book now");
  - `blocks[{start,end,note}]`, `tz` (default America/Phoenix; DST-aware via Intl).
- **Bookings:** `cl.bookings[{id,packageId,packageName,price,minutes,start,end,address,name,phone,email,notes,status:"booked"|"cancelled"}]`.
- **Open times** = working hours, minus the soonest-allowed window, minus every live booking with travel
  time on both sides, minus blocked time. A cancelled booking frees its time.
- **The page** (`bookBody` plus the shared widget, in all three designs):
  1. Pick a package (cards with price and length).
  2. Pick a day and time (day strip, time grid).
  3. Where and who: the address (its wording is the business's own, or left out), name, phone, email
     (one of the two is required), and notes.
  - Then "You're booked".
  - The side panel has "Rather talk to a person? Call (number)" and the hours. On phones it comes first.
- **🔴 A preview never books:** `BKP` is true for `about:` documents (OS iframes) and for any
  `?preview=` link.
- **No internal `//` comments** in the shipped script. No emojis, no dashes, no BoldLine links.
- **🔴 Phone overflow gotcha:** the day strip is a horizontal scroller, so its grid column must be
  `minmax(0,1fr)` (and `.bk{min-width:0}`). With `1fr` the page was 1700px wide on a phone. Steps
  have `scroll-margin-top:96px`, so the fixed header does not cover them.

## The server

- **`netlify/functions/book.mjs`** (OS, redirect `/book`): looks up the business by `leadToken`.
  - GET returns `publicBooking` + phone + `bookingDays(pkg)`.
  - POST: 🔴 re-reads the record, runs `makeBooking` against it (a taken or never-offered time is
    409 and the page refetches times), and writes in this order: the booking, then a lead (`source:
    "booking"`, `leadId` = booking id, message with package, time and address), then the account log.
  - Only then does it email Bryson (`notifyOwnerOfLead`), the partner (`notifyTeamOfLead`), and the
    customer (`bookingConfirmEmail`, sent as the business, replies to the business, no emojis or dashes).
- **On a client's own domain:** `sites/functions/book.mjs` (path `/book`) passes GET/POST to the OS. If
  the OS does not answer: "Online booking is down for a moment. Please call us." It is in
  `sites/deps.mjs` ENTRIES, and `client-domain` PASS_PATHS has `/book`.

## The OS card ("How customers book", Website tab, every website: clients and owned businesses)

- **The choice:** four choice tiles. A line says where the buttons go right now, or why a choice is not
  ready yet ("Until then the buttons go to the quote form").
- **Book online** adds:
  - the packages editor and the working hours;
  - the rules: travel time, soonest booking, how far ahead, the line under the heading, the button wording;
  - Save booking setup;
  - "Coming up" with Call and Cancel. Cancel frees the time and does NOT tell the customer; it says so.
  - Block time off: a day, from and to, and a note.
- **Their own booking link** adds the https address and the button wording. **Call first** adds the
  button wording.
- **States it plainly:** "Changing this never counts as one of the client's website changes."

## The agreement: WA-3

`website-deal.mjs` `AGREEMENT_VERSION = "WA-3"` adds: "Setting up, and later changing, how customers reach
Client through the website (a quote form, online booking, a link to a booking system Client already uses,
or calling) is part of the build and the care plan. It never counts as a round of changes and is never
charged separately." Already-signed agreements keep their wording (DocuSign snapshots, KB
`contract-start-date`).

## Added 2026-10-08 ("Yea do all those next")

### One booking widget, two places
- **`netlify/lib/booking-widget.mjs`** holds the booking steps: `bookingWidgetHTML`, `BOOKING_WIDGET_CSS`
  (colours via `--bk-*` custom properties each page sets), `bookingWidgetJS`. The website's Book page
  (`site-render.mjs`, script only on the Book page) and a landing page that takes bookings both use it,
  so they can never work differently. `bookScript` in site-render is gone.

### Landing pages follow "How customers book"
- `landing.mjs`: only when `cl.intake.how` is explicitly set, the page is not a hand-off page, and it is
  not a shop (`storeUrl`). Not set = exactly the page it was before.
  - **book:** the booking steps replace the lead form inside `#lead-form` (the main button still scrolls
    there), with "Rather call? (number)" above them. The capture layout puts the form in the hero; booking
    is too tall for that, so a booking page keeps it in the closing section.
  - **link:** every main button goes to their booking address. **call:** every main button is `tel:`.
- 🔴 **Phone overflow, again:** the landing form grid needed `.form-g>*,#lead-form{min-width:0}`, or the day
  strip made the page 1,772px wide on a phone. Pinned in verify-booking.
- 🔴 **The morning page check** (`daily-check.mjs`) looked for the lead form's phone box. A booking page
  has none, so it accepts `id="bk-phone"` too, or it would have cried wolf every morning.

### Deposits
- Per package: `deposit` (the amount, as he types it, optional) and `depositLink` (an https payment page
  from the **business's own** Stripe, Square or PayPal; anything else is dropped).
- 🔴 **BoldLine never holds the money** (hard constraint). The link goes to the customer only after they
  book: in the booking answer, the "You're booked" panel ("Pay the deposit" button) and the confirmation
  email. `publicBooking` (the open-times answer) never carries it.
- Each booking keeps `deposit:{amount,link,paid}`. The OS cannot see a payment land on someone else's
  page, so the Website tab's "Coming up" list has **Mark paid / Mark unpaid** (`paidAt` recorded). The lead
  note and the Calendar both say "deposit not paid yet" until he marks it.
- `depositPhrase(amount)` keeps the wording right with no amount set ("Pay the deposit").

### The address question fits the business
- `booking.askAddress` (default on) and `booking.addressLabel` (default "Service address"). The detailer
  sets it to "Address where the vehicle will be"; a business customers come to switches it off, and the
  step reads "Your details". Before this it said "vehicle" for every business, clients included.

### On the OS Calendar and the morning digest
- `buildCalendarEvents` adds bookings from **his own businesses only** (a client's bookings are the
  client's schedule), on the business's own clock, cancelled ones left off, pink (`#F472B6`, "Bookings"
  in the legend; teal was too close to Tasks). The day list reads "Full Detail · Desert Gloss Detailing,
  10:00 AM · Ana Ruiz · address · deposit not paid yet". The Calendar is handed `[...realClients,
  ...myBusinesses]`.
- `calendar-digest-shared.mjs` lists today's bookings in the morning email/push, before it skips
  internal accounts.

## Not built yet

- **Text reminders before a job** (texts are off until the texting account is paid and registered).
- **Two-way sync with Google Calendar.**
- **Paying the deposit inside the booking itself** (it opens the business's own payment page; the
  OS does not learn it was paid until he marks it). Connecting to each business's payment account
  to learn this automatically is possible later but means holding their payment keys.

## Verification

- `tests/verify-booking.mjs` (73 checks):
  - the clock: Phoenix and New York;
  - open times: hours, soonest window, buffer, blocks, cancelled bookings;
  - the server: re-read, double-book refusal, 409, save-before-email, confirmation as the business;
  - the site: Book page only when on; buttons in all three designs; phone in the header; packages,
    steps and the call button; a preview never posts; no comments;
  - every intake way, with unsafe links refused; OS and site agree;
  - routing: `/book` on the OS, client domains and the websites site;
  - the OS card and WA-3.
- `verify-website-deal` checks WA-3.
- Sample sites rebuilt.
- Driven at 390 / 768 / 1280 / 1600 in Aurora (plus phone and laptop in Cinematic and Editorial), with a
  package and a time picked. No sideways scroll and no script errors. The OS card was checked on laptop
  and phone.
- Full suite 152/152.
- 2026-10-08: verify-booking 124 checks (adds deposits, the address question, landing pages in all four
  layouts plus hand-off and shop, the morning check, the Calendar and digest). Booking landing page driven
  in a browser at 390 / 768 / 1280 / 1600 in split and capture: package, time, details, booked, deposit
  button; no sideways scroll, no script errors. OS card ("Mark paid") and Calendar checked on laptop and phone.

## 2026-12-25: price list file into packages (Bryson: "for the prices/packages section i want to be able to upload a file with everything in it")
- OS: `PriceListImport` at the top of Packages in BookingCard. PDF/picture uploads to the business's own `price-list`
  folder (bkUpload, not added to the media library); CSV/TXT is read in the browser and only its words are sent; "Or paste it".
  Word/Excel are turned away with "save as PDF or CSV, or screenshot it".
- Server: biz-email action `read-packages` (any signed-in business, like read-brand) -> `netlify/lib/package-read.mjs`
  `readPackagesFile` (Sonnet 5.5, Sonnet 5 fallback; path must be `<clientId>/price-list/`), `parsePackages` (dedupe,
  max 12, minutes snapped to the OS choices, no dashes/emojis since customers read them). Nothing saved server-side.
- Unknown time becomes 2 hr in the OS; he sets it. Tests: tests/verify-price-list-import.mjs (23).

## 2026-12-26: add-ons and groups (Bryson: "itll add not only the packages but the add ons as well and dont add them as their own package but an add on section (and so on for future things categorizing them as the file says)")
- Data: `booking.addons[]` {id,name,price,minutes 0-480,desc,only[]} (MAX_ADDONS 20; `only` filtered to live package ids);
  package `group` (heading on the Book page). booking.mjs: `addonsFor`, `pickAddons`, `withAddons` (time added, cap 12 hr);
  `bookingDays(cl,pkg,now,addIds)`; GET /book `&add=id,id`; makeBooking takes `addons:[ids]`, puts `addons` on the booking,
  "Add-ons: ..." in the lead, a row in the confirmation email; booking-sync payload carries `addons`; pay in full adds the
  add-ons with a plain $ price (worded prices settled in person).
- Book page (booking-widget.mjs, website AND landing): packages under group headings in file order; "Add-ons (optional)"
  checkboxes appear after a package, only those that work with it; changing an add-on with time refetches open times.
- OS: Add-ons section under Packages (name, price, adds, what it is, "Works with" ticks), Group box per package.
- Price list reader: packages{group,plan}, addons{for:[package names] matched to ids on add}, notes (shown, never added).
  An add-on that also came back as a package stays only an add-on. Website chat brief lists add-ons.
- Tests: verify-price-list-import (43). Browser: Book page in all 4 designs x 4 widths, OS import at 4 widths.


## 2026-12-29: the Covet booking steps (vehicle size, VIP, pick-one add-ons, questions, half deposit)

**Asked** (Bryson, typed to the website AI, which rightly said it can't change booking): "Change the booking steps to this
order. Keep the look, progress bar and back buttons you already built. 1. Your car: required size choice (Coupe / Sedan,
Small SUV, Truck, Large SUV, Van / Minivan) with the "Ex." examples and the "Not sure?" line. Then optional Year, Make,
Model, Color. 2. Package ... showing the exact price for the size they picked and how long it takes. When they pick Full
Detail, show "How often?" ... VIP weekly: $100 off ... Never show a price per visit for VIP, only the $ off ... Remove the
separate "Maintenance Plans" cards. 3. Add ons ... Stain removal is pick one level only. 4. Day and time ... 5. Details ...
Gate code or parking notes, Any pets?, Is there water and power..., Anything else we should know? Then the deposit: half
the total." Plus the dashboard fields (KB booking-sync).

**Gotcha:** the "progress bar and back buttons you already built" did NOT exist in code. The AI's custom page had drawn
them as static decoration. They are now real, in the shared widget, for every business (website Book page + landing page).

**Built (all generic; each part is off until set in the OS Booking card on the Website tab):**
- Steps are now one at a time: progress bar (`.bk-prog`, step names, `#bkbar` width) + Back (`[data-back]`) on every step
  after the first + Continue (`[data-next]`) where there is more to fill in. Order: `#bkv` car (when on), `#bkp` package
  (+ `#bkpl` How often), `#bka` add-ons (own step now, skipped when none fit the package), `#bkd` day/time, `#bkf` details.
  Picking a package with no How often jumps on; a time jumps to details. 409 (time taken) goes back to `#bkd`.
- `booking.vehicle {on, sizes:[{id,name,ex}], note, details}`; size required server-side. "Use the usual car sizes" button
  fills the 5 sizes with examples (`BK_CAR_SIZES`).
- `package.prices {sizeId: "$x"}`; blank falls back to `sizePriceOf()` reading "Truck $280" from the description (slash
  spacing ignored), else the package price. The OS shows the read price as each box's placeholder. Cards carry
  `data-prices` and swap their price line when a size is picked.
- 🔴 **VIP = the subscription packages, nothing else** (Bryson, same evening, after seeing a separate VIP setup: "the
  things marked this is a subscription should automatically be the vip things and nothing else. the vip is just the weekly,
  bi weekly, and monthly packages"). Every package with `plan:true` becomes a "How often?" choice: key from its name
  (`vipKeyOf`: weekly / every-2-weeks for bi-weekly, every 2 weeks, every other week / monthly; else the package id), label
  = its name, money off = `package.off` (OS box "Money off each visit (VIP)" on subscription packages; a bare "50" becomes
  "$50"), else "$100 off" written in its price or description (`vipOffOf`). `booking.vip` now only holds `{packages:[ids
  the question shows under], note}`; nothing is offered until a package is ticked there. Only money off is ever shown
  ("$100 off every Full Detail"); note default "Your first visit is a full Full Detail. After that, every Full Detail is $X
  off, on a set schedule. Cancel anytime." First visit = normal price. While on, the subscription packages are hidden as
  cards and refused by makeBooking. The booking records `vip` (key), `vipLabel`, `vipOff`, `vipPackageId`.
- `addon.oneOf` (group name): same group = levels, radio-like in the page, and `pickAddons` keeps only the first per group.
- `booking.questions [{id,label}]` replace the single "Anything we should know?" box; answers -> `booking.details
  [{label,value}]` (blank left out), and a one-line copy in `notes`.
- `booking.depositPct` (20/25/30/40/50): deposit = that share of (size price + priced add-ons), only when there is a way
  to pay online or a payment link, never when the business charges the full price. Stored on the booking, so pay.mjs
  charges it as-is. Cards say "50% deposit".
- Booking record gains `packagePrice`, `price` = total, `vehicle`, `vip`/`vipLabel`/`vipOff`, `details`; `plan` true for
  VIP (no "time for another" emails). Lead message and confirmation email list vehicle, plan and total.
- The website AI is told which steps are set (facts row "Booking steps") and rule 5: booking steps/fields/prices are set in
  the OS Booking card, never by it; it may only style them (new classes listed in site-custom's token help).
- Tests: `verify-booking-steps` (176: server rules, payload, markup, OS wiring, and a browser drive of the website Book page
  AND the landing page at 390/768/1280/1600, plus a plain business). Harness for the OS card:
  scratchpad `bkos/run.mjs` pattern (cut `const BK_DAYS` .. `const bsHttps`, stub Card/Label/PriceListImport etc).

**What Bryson still has to do:** fill the Booking card for Covet (tick Vehicle first + Use the usual car sizes, tick Full Detail under How often and fill each
subscription package's Money off box, Pick-one group "Stain removal" on both stain add-ons, the four questions,
Deposit = Half), Save; and paste the dashboard steps into his detailing session (KB booking-sync).

**Same evening, two more (Bryson):** (1) "whenever a customer selects a vehicle option instead of having the continue button
pop up just automatically continue to the next prompt" (he asked the website AI first; it rightly can't). Tapping a size now
always moves to the packages; the car step has no Continue, and the optional year/make/model/color moved to the details step
under "Your vehicle (optional)" (same ids bkvy/bkvm/bkvo/bkvc). (2) "for the detailing vip packages vip members get 10% off
add ons": `booking.vip.addonPct` (OS "Members' money off add-ons", 0/5/10/15/20/25). With a VIP choice picked, priced add-ons
are charged at the member price FROM THIS FIRST BOOKING (my call, told him; his earlier spec said the first visit is the
regular package price, which still holds): the add-on record's `price` is the charged price (`listPrice` keeps the full one),
total and half deposit use it, the lead says "Add-ons at the member price (10% off)", the page re-prices the add-on step and
shows "VIP members get 10% off add-ons." under the choices. Gotcha: a regex inside the shipped-script template literal needs
DOUBLE backslashes (`\\$\\s?\\d`), or `\s`/`\d` silently become `s`/`d`.

**2026-12-30, the Covet dashboard's rules (pasted by Bryson from his detailing session; supersedes the add-on discount above):**
- Tiers are VIP Platinum (every week, $100 off every Full Detail), VIP Gold (every 2 weeks, $80), VIP Silver (every month,
  $50). A name no longer says how often, so a subscription package has a "How often" choice (`package.every`: weekly /
  every-2-weeks / monthly); blank = read from its name, then its description (`vipEveryOf`). The choice shows "VIP Platinum"
  + "Every week · $100 off every Full Detail"; the dashboard is SENT `vip: "weekly" | "every-2-weeks" | "monthly"`.
- 🔴 **The website NEVER takes the members' add-on discount.** "Do NOT take 10% off on the website too, or VIP members get it
  twice." Add-ons are charged and sent at the regular price; total and half deposit use the regular prices; the dashboard
  matches members by phone/email and takes 10% off on the final bill (so a VIP's final bill can be lower than the website
  total, which is expected). `booking.vip.addonPct` is now wording only: "VIP members: 10% off add-ons is taken off your
  final bill." shown under the choices once a tier is picked; lead says "Members get 10% off add-ons on the final bill."
- Car size is required for VIP (it is required whenever the vehicle step is on). booking.cancelled of the first booking ends
  the plan on their side. 201 reply may carry `"vip": "VIP Gold"`; nothing needed here.
- 🔴 **Size prices are locked into the boxes on Save.** The new "What's included" text has no prices in it, and the size
  prices were being read from the old text. On Save, any blank size box is filled from the description as typed, else from
  the description as it was when the card opened (`bkSizeRead`), so swapping the text can't lose them.
- Wording rule from the dashboard: "spray sealant", never "ceramic coating", never how long it lasts. Not enforced in code;
  lives in his package text.

**2026-12-30, calendar + "Friday shows no times" (Bryson):** He asked the website AI for Sunday far left / Saturday far
right; it can't change the widget. The day step is now a real calendar: weekday headings Sun..Sat, blank cells before the
first date, each date under its own weekday, 7 equal columns at every width (`#bkdays.bk-days` grid pinned with !important
so an AI page style can't undo it), date number big + month small, aria-label keeps "Fri, Jan 1". Pinned in
verify-booking-steps at 390/768/1280/1600.
"Friday has times but none show": a time is only offered when the WHOLE job (package minutes + add-on minutes) fits before
closing, minus anything his dashboard sends as busy (`externalBusy`). Full Detail is ~5h, so a Friday shorter than that
offers nothing. The OS hours editor now warns under any open day shorter than a package ("Too short for Full Detail (5 hr):
a job has to finish by closing ..."). If the warning doesn't show and Friday is still empty, the cause is busy time from his
dashboard (or the soonest-allowed window), not the website.

**2026-12-30, hours = START times (Bryson, after seeing the warning: "I only want people to be able to book during those
times. I can finish later than that but i dont want people to be able to book past the time i said so get rid of that
safety feature"):** By default a business's working hours are now the window a job may START in. The last start offered is
the closing time itself (close 7 PM -> 7:00 PM is offered), and the job runs on past it. Jobs still never overlap a booking,
its travel time, blocked time or the dashboard's busy times. `booking.finishBy: true` brings back the old "must finish by
closing" rule, set in the OS by "Closing time means": "Last start time (jobs can run later)" (default) / "Jobs must be
finished by then". The "Too short for ..." warning shows only with finishBy on. Pinned in verify-booking.

**2026-12-31, VIP money off starts with the FIRST visit (Covet dashboard update pasted by Bryson; supersedes "first visit
full price"):** a VIP sign-up is charged the member price. `vipPriceOf(pkg, plan, size, off)`: the tier package's own Price
by size box for that size, else a size price written in its description ("Truck $180"), else the Full Detail size price
minus the tier's money off, else the full price. makeBooking sets pkg0.price to it, so packagePrice, price (= member price
+ regular add-ons), the half deposit and what the dashboard gets all follow; `fullPrice` is kept on the booking when it
differs. packageName stays "Full Detail", vip stays weekly / every-2-weeks / monthly. Lead: "VIP Platinum, $100 off every
Full Detail, starting with this one ($180 instead of $280)". Customers still only see the money off (the Full Detail card
shows the regular size price; no per-visit VIP price anywhere). Default line under the choices: "$X off every NAME,
starting with your first. Cancel anytime."; the separate "10% off add-ons ... final bill" line is dropped when his own line
already mentions add-ons. OS card note + dashboard setup text updated. Covet's numbers (for his VIP cards' boxes):
Platinum 130/155/180/205/215, Gold 150/175/200/225/235, Silver 180/205/230/255/265 (Sedan, Small SUV, Truck, Large SUV,
Van). Pinned in verify-booking-steps.

**2026-12-31, "Fill in the VIP details for me" button** (Bryson: "can you update all of that for me so i dont have to do it
manually"; this session can't write his saved data, so it's a button): in the How often? (VIP) part of the booking card.
`bkVipFill(cfg)` in index.html: for each subscription package with a frequency and money off, writes "What's included"
("A NAME every week, at $100 off every NAME, starting with your first visit. Members also get N% off add-ons and priority
scheduling: ... Cancel anytime."), fills Price by size = main package's size price minus the money off, sets `every`/`off`,
and sets the line under the choices. Only changes the draft; he presses Save booking setup. Pinned in verify-booking-steps.
