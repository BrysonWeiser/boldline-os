---
name: email-logo-icon
topic: Email
task: use a small logo (icon) at the top of a business's customer emails while the website keeps the full logo
keywords: [email logo, logo icon, small logo, iconUrl, emailLogo, emailName, EmailLogoPicker, emailMark, biz-email-shell, How the emails look]
status: verified
summary: 2026-12-22. Bryson - "i wouldnt want my full main logo there id want my logo icon but i still want my main logo as the full thing". Overview > Customer emails > How the emails look - "Full logo" or "Small logo (icon)", Upload/Replace the small logo, "Show the business name beside it", live preview. The icon is uploaded OUTSIDE the media library (`brand.iconUrl`), so it can never become the website's logo. Applies to every customer email built by biz-email-shell (booking confirmations, reminders, review requests, rebook).
verified: 2026-12-22
---

- `brand.iconUrl`, `brand.emailLogo` ("icon" | "full"; icon on file = icon unless full chosen), `brand.emailName` (default on).
- `emailMark()` in netlify/lib/biz-email-shell.mjs; `bizBrand().logo` stays the full logo (pay page, website).
- OS: `emailIconOS`, `EmailLogoPicker` (upload via `bkUpload(...,"logo",{confirm:false})`).
- BoldLine's OWN emails already use a small mark (gold B + name, KB email-branding-2026-10); this is for his businesses
  and clients' customer emails.
- Test: `tests/verify-email-logo.mjs`.
