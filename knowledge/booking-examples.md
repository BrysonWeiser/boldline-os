---
name: booking-examples
topic: Website
task: upload pictures or videos of booking pages he likes as a brief for the booking page; put a photo on each booking package's card
keywords: [booking examples, bookingLikes, BookingExamples, study-booking, Copy for Claude, booking page design, package photo, bk-pi, photo on its card]
status: verified
summary: 2026-12-22. Bryson - "send pictrues or video examples of what i want for the booking system on the webistes" and "set which images are what". (1) Booking card > "Examples of what you want" (own businesses only): a note plus up to 6 pictures/videos per example, stored privately (owner-files folder "booking"), the AI describes each picture in plain lines (not videos), and "Copy for Claude" copies the whole brief to paste in a chat with the pictures. It does NOT restyle the page by itself. (2) Each booking package can show one of the business's own photos on its card (https only), on the website Book page and booking landing pages.
verified: 2026-12-22
---

- `cl.bookingLikes[{id,note,files[{path,name,type}],read,addedAt}]`, max 12. owner-files `ownPath` allows `<id>/booking/`;
  action `study-booking` (BOOKING_STUDY_PROMPT, no dashes; answer cleaned of dashes).
- Package `photo`: `bookingConfig` keeps it only if https; widget `.bk-pi` (16:10 cover) + `.bk-p{align-content:start}`
  (cards stretch to equal height; without it the text floated mid-card). Driven at 390/768/1280/1600 in all four designs.
- A future restyle of the booking widget: ask Bryson for the "Copy for Claude" text and the pictures (sessions can't read
  Supabase storage).
- Test: `tests/verify-owned-business-tools.mjs`.
