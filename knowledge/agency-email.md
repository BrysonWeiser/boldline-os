---
name: agency-email
topic: Brand & identity
task: which email address a client, partner or registrar is ever told to use for BoldLine (the agency address, never his personal Gmail)
keywords: [agency email, bryson@boldlinemedia.com, personal gmail, domain access request, delegate access, invite email, handover read-me, signed-in email]
status: verified
summary: Anything agency-facing names bryson@boldlinemedia.com. His personal Gmail is only his OS sign-in and must never reach a client. Fixed 2026-12-07 in the website domain access request (it read the signed-in email) and the handover read-me sign-off.
verified: 2026-12-07
---

**Ask (Bryson, 2026-12-07, copying the Springbok Wellness domain access request):** "it should be to bryson@boldlinemedia.com shouldnt it? the [personal Gmail] shouldnt be connected to any of the agency things".

**Rule:** every client-facing or partner-facing message, file, agreement and invite names **bryson@boldlinemedia.com**. His personal Gmail is the address he signs in to the OS with, nothing more.

**What was wrong:**
- The Website tab's "ask for access to their domain account" message told the client to invite whatever email the OS session was signed in with (the personal Gmail).
- The read-me inside the "buy it outright" website zip (handover export) signed off with the personal Gmail.

**Fixed:** the domain card now uses the agency address as a fixed value (no session lookup); the handover read-me signs off with the agency address. The service agreement already used it.

**Guarded:** `tests/verify-site-domain.mjs` fails if the access request reads the signed-in email again, or any Gmail address appears in the handover export or in an "Invite ..." line.

**Springbok:** if Brendon already invited the Gmail at his domain company, the access still works, but resend the corrected message so the agency address is the one on file.

**Does an invite to bryson@ actually arrive? (Bryson, 2026-12-07: "that email just sends emails to theboldlinemedia@gmail.com")** Yes. Checked live 2026-12-07: boldlinemedia.com's mail records point at Cloudflare Email Routing (route1/2/3.mx.cloudflare.net), which forwards bryson@ into theboldlinemedia@gmail.com (set up and tested 2026-10-05, KB account-email-map). A domain company's invite, and every sign-up code and login code after it, lands in the business Gmail. Forwarded mail can land in Spam, so check there first if one seems missing. Registrars (GoDaddy, Namecheap, Squarespace, Cloudflare) send the invite to the address and the link then asks you to sign in or create an account with them; creating it with bryson@ keeps all agency domain access on the agency address.
