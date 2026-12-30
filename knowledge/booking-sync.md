---
name: booking-sync
topic: Website
task: connect a business's website booking to its own booking dashboard or internal booking system (Covet Detailing's dashboard), send website bookings to another system, stop the website offering times booked elsewhere
keywords: [booking sync, dashboard, internal booking system, webhook, connection key, BOLDLINE_BOOKING_KEY, booking-sync.mjs, externalBusy, bookingSync, X-BoldLine-Signature, busy times, double booking, Covet dashboard, send to dashboard again]
status: verified
summary: 2026-12-30 - dashboard confirmed the VIP contract: vip = weekly|every-2-weeks|monthly (tiers Platinum/Gold/Silver shown to customers), add-on prices ALWAYS regular (the dashboard takes members' 10% off; never on the website), price = regular size price + add-ons, deposit half; field guide BOLDLINE-BOOKING-FIELDS.md lives in the detailing repo. 2026-12-29 - OUT booking now also carries vehicle {size,year,make,model,color}, vip (weekly|every-2-weeks|monthly, absent for One time), details [{label,value}], addons [{name,price}] with the charged price, price = TOTAL; "Copy setup steps for your dashboard" text updated so the detailing session can show them. 2026-12-25 UPDATE - he tested it: the test booking arrived, but his dashboard sends its jobs to the OS only every 30 min (built that way in the detailing repo). Website bookings were ALWAYS instant (book.mjs sends on create). Setup steps now demand "send right away, not on a timer" and a "Copy: make my dashboard send right away" button hands that session the fix; status line now says which direction is instant. 2026-12-22. Bryson - "connect that website booking system to my dashboard booking system that i already have made" (Covet Detailing has its own booking dashboard in its OWN repo). Built both directions on the BoldLine side. OUT - every website booking and OS cancel is POSTed (signed HMAC) to the dashboard address saved on the booking card. IN - the dashboard POSTs its own jobs to /booking-sync?token=<leadToken> (same signature) so the website never offers a time it holds, and can cancel a website booking. The dashboard side is NOT built: it must be done in the detailing repo's own Claude session, using the "Copy setup steps for your dashboard" button. Then the key goes into the detailing site's Netlify env var BOLDLINE_BOOKING_KEY (a 10pm-reminder job).
verified: 2026-12-25
---

## Where Bryson sees it
OS > his business > Website tab > How customers book > Book online > **Connect your own booking dashboard** (under the
booking setup). An ads-only business (KB owned-business-runs) has the same card on the Assets tab.
- Dashboard's booking address (https only) + Save address.
- Make a key (48 hex, browser secure random) with Show / Copy; Make a new key warns the old one stops.
- "Where your dashboard sends its jobs" (`<OS origin>/booking-sync?token=<leadToken>`) with Copy.
- **Copy setup steps for your dashboard**: `bsInstructions(cl)`, the full contract to paste into the detailing session.
  It deliberately does NOT contain the key (key lives only in that site's env var `BOLDLINE_BOOKING_KEY`).
- Send a test booking (event `booking.test`, record untouched), Sending is on switch, last send / last jobs status.
- Coming up: a booking that failed to reach the dashboard shows the reason + **Send to dashboard again**.

## The contract (both directions)
- Headers: `X-BoldLine-Timestamp` (unix seconds), `X-BoldLine-Signature: sha256=<hex HMAC-SHA256(key, ts + "." + raw body)>`,
  `X-BoldLine-Event` (outbound). More than 5 minutes off is refused. Constant-time compare.
- OUT body: `{event: booking.created|booking.cancelled|booking.test, source, sentAt, business, booking:{id,status,packageId,
  packageName,price,minutes,start,end,timezone,name,phone,email,address,notes,deposit,createdAt[,cancelledAt]}}`.
  Since 2026-12-26 also `addons:[{id,name,price,minutes}]`; since 2026-12-29 `vehicle`, `vip`, `details` (each left out
  when the booking has none) and `price` is the total (size price + add-ons). Unknown fields must be ignored by the
  dashboard until it is updated.
  `booking.id` is the dedupe key. 6s timeout; 5xx/408/429/network get ONE retry, 4xx none.
- IN body: `{action:"replace",busy:[{id,start,end,note}]}` (all upcoming jobs; simplest), `add`, `remove {ids}`,
  `cancel {ids: website booking ids}`. Past jobs and jobs over 14 days dropped; max 500; a job whose id is one of the
  website's own bookings is ignored (an echo can't hold a cancelled booking's time).

## Code
- `netlify/lib/booking-sync.mjs`: syncTarget, signSync, verifySync, syncPayload, sendBookingEvent (never throws), applySync.
- `netlify/functions/booking-sync.mjs`: token = signed inbound from the dashboard; no token = OS (Supabase JWT) ops `test`
  and `send`. 🔴 `send` does NOT write the record (a re-read could predate the OS's cancel save and undo it); the OS stamps
  `booking.sync` itself. `/booking-sync` redirect in netlify.toml.
- `book.mjs`: saves the booking FIRST, then sends `booking.created` alongside the emails, then re-reads and stamps `sync`.
- `booking.mjs` busyOf adds `cl.externalBusy` with the same travel buffer. `externalBusy` is in SERVER_OWNED_KEYS.
- Test: `tests/verify-booking-sync.mjs` (41 checks, a simulated dashboard both ways).

## Still to do (Bryson)
1. Open a session on the detailing repo, paste the copied setup steps, let it build its two endpoints.
2. Paste its booking address into the OS, press Make a key, put the key in the detailing site's Netlify env var
   `BOLDLINE_BOOKING_KEY` (Netlify job: goes on the 10pm list once step 1 is done), then Send a test booking.

## 2026-12-25: send right away (Bryson: "it said the os hasnt sent the leads yet ... send the bookings right away instead of in 30 minute incraments")
- Direction 1, website -> dashboard: already instant (sendBookingEvent at booking time, one retry). Nothing to change.
- Direction 2, dashboard -> OS: his dashboard (detailing repo) was built on a ~30 minute timer. That code is NOT ours to
  change from an agency session. Fix delivered as text: `bsSendNowNote(cl)` behind "Copy: make my dashboard send right
  away" (shown once connected), and `bsInstructions` step 3 now says SEND RIGHT AWAY, NOT ON A TIMER (timer only as an
  hourly backup). Status line explains both directions. Pinned in tests/verify-price-list-import.mjs.
