---
name: domain-registrars
topic: Website
task: get a website client's domain pointed at their new site when their registrar has no invite or delegate access (Hover), and which registrars do
keywords: [hover, hover.com, delegate access, domain access, dns records, A record, CNAME www, nameservers, screen share, registrar, springbok domain]
status: verified
summary: Hover has no delegate access or team members (checked against Hover's support pages 2026-12-09), so the OS's default "invite us to your domain account" message doesn't work for a Hover domain. Recommended - a 10 minute screen-share where the client clicks; fallback - the domain card's "Can't get access? Copy the records for them" message. Never ask for the client's registrar password. Springbok Wellness bought springbokwellness.com at Hover.
verified: 2026-12-09
---

**Ask (Bryson, 2026-12-09):** "for springbok wellness to give me the access to their domain they bought their domain from hover.com. Give me a step by step on how to do it".

**Hover:** no way to invite another person into an account (support pages describe only a support-assisted "domain push" between accounts, which moves the domain and is NOT what we want: the domain stays in the client's name). DNS can be edited in Hover only when the domain uses Hover's nameservers; otherwise it lives wherever the nameservers point (Wix, Squarespace, Cloudflare...).

**Steps given (Hover):** Sign In -> click the domain -> DNS tab -> edit or add an A record, host @, value from the OS message -> edit or add a CNAME, host www, value from the OS message -> never touch MX (email) -> wait up to a few hours; the OS domain card shows it live.

**Registrars WITH an invite:** GoDaddy (Delegate Access), Namecheap (Share Access), Squarespace Domains (permissions), Cloudflare (Members). The OS access message fits those.

**Possible improvement (not built):** a registrar picker on the domain card that swaps the message for Hover-style registrars automatically.

**Springbok finding (2026-12-09, checked live public DNS):** springbokwellness.com is registered at Hover but its nameservers are **Cloudflare** (chan/doug.ns.cloudflare.com), so Hover's DNS tab is EMPTY - an empty Hover DNS tab means "managed elsewhere". Email is **Google Workspace** (aspmx MX records) - never touch MX. Current A records are Cloudflare-proxied. Fix path: Cloudflare Manage Account -> Members -> Invite bryson@boldlinemedia.com (Administrator), or edit in Cloudflare: one A @ 75.2.60.5 (delete the other A), CNAME www -> the target the OS domain card shows (boldline-sites.netlify.app since the client-websites site split; I wrongly said boldlinemedia.netlify.app in chat first and corrected it), proxy OFF (grey cloud, DNS only) so Netlify can issue the certificate. Do NOT switch nameservers back to Hover without first recreating the Google MX records.

**Lesson:** before giving registrar steps, check public DNS first (dns.google/resolve?name=<domain>&type=NS) to see WHERE the records actually live.

**Order of operations given to Bryson (2026-12-09):** get access first (safe any time: Cloudflare Members invite), switch the records only once the site is launched in the OS, because the switch replaces the client's current website immediately. The Netlify side is automatic (NETLIFY_API_TOKEN set 2026-10-06), so no 10pm reminder is needed for a client domain.

**Springbok update (2026-12-09, later):** Brendon's own Cloudflare (Google sign-in) does NOT contain the domain - the active Cloudflare zone belongs to his current web company's account. Public records seen: A @ and A www (Cloudflare-proxied, origin hidden, so the old site cannot be copied over), 5 Google MX (1 aspmx.l.google.com; 5 alt1/alt2; 10 alt3/alt4.aspmx.l.google.com), no TXT/DKIM/DMARC visible. **Plan given:** add springbokwellness.com to BRENDON'S OWN Cloudflare (Free) now; delete imported A/AAAA/CNAME, add A @ 75.2.60.5 + CNAME www boldline-sites.netlify.app (grey), keep the 5 MX; photo the 2 assigned nameservers; invite bryson@boldlinemedia.com as Administrator. The pending zone changes nothing. **Launch day:** domain-set in the OS card, then Brendon swaps Hover nameservers (domain Overview > Nameservers > Edit) from chan/doug to the new pair; old site goes away, email keeps working. Recommended over asking the old web company (slow, may charge, keeps control).

**Springbok Cloudflare scan (2026-12-10, Brendon's own account, "review scanned records" screen):** 17 records found. 6 A (apex x2, www x2, **lp.springbokwellness.com** x2), 4 AAAA (apex/www), all proxied to Cloudflare IPs (172.67.145.2 / 104.21.95.138 / 2606:4700:...), so the real server behind them is hidden. 5 Google MX (DNS only). 2 SRV for Microsoft Teams/Skype calling (`_sipfederationtls` -> sipfed.online.lync.com 5061, `_sip._tls` -> sipdir.online.lync.com 443, DNS only). **lp. is NOT ours** (no KB record of us setting a Springbok page address; public DNS shows proxied A records in the old company's zone, no CNAME), so it is the old web company's landing page and dies on nameserver swap regardless. **Told Bryson:** delete all A + AAAA (lp included, unless Brendon says his ads or links currently point at lp, in which case leave it and we re-point it at launch), add A @ 75.2.60.5 + CNAME www boldline-sites.netlify.app both grey cloud, keep the 5 MX AND both SRV records, then Continue to activation, photograph the 2 nameservers, do NOT touch Hover yet, invite bryson@boldlinemedia.com (Manage Account > Members > Invite, Administrator). Gotcha: Cloudflare's scan only guesses common names, so any other subdomain the old company runs (booking., portal., etc.) would not be imported - ask Brendon before swap day.
