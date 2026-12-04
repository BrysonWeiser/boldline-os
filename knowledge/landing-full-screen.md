---
name: landing-full-screen
topic: OS app
task: open a client's landing page full screen in the OS, as a visitor arriving from the ad would see it, without it being able to post a real lead
keywords: [full screen, landing preview, as if from the ad, overlay, srcdoc, esc to close, preview safety]
status: verified
summary: A "Full screen" button on the OS landing preview opens the page over the whole OS window (phone or computer). Esc or "Close preview" shuts it. It is deliberately NOT a new tab: a tab would get the OS's address and the form could post a real lead. It renders the same HTML in an about:srcdoc frame, so the landing page's own about: guard shows the thank-you without sending anything and keeps the pixels off. Row added to verify-preview-safety; driven in a browser by verify-landing-full-screen.
verified: 2026-12-04
---

**Ask (Bryson, 2026-12-03):** "i also want to be able to open up the landing page full screen as if i just came from the ad it will be attached to".

**How it works:** `LandingPreview` in index.html has `full` state. The button shows once the page has loaded. The overlay is a React portal on `document.body` at z-index 2147483000, holding an iframe with `srcDoc={html}` and `sandbox="allow-scripts allow-same-origin"`. Esc works from the OS and from inside the frame (a keydown listener is added on the frame's load). The page behind stops scrolling while it is open.

**Why not a new tab:** a blob or new-window page inherits the OS's origin and real address, so the landing page's preview guard (location starting with `about:`) would not fire and a test submit would reach `/lead` as a real lead. That is the exact class of bug the preview-safety rule exists for.

**Tests:** `tests/verify-landing-full-screen.mjs` (14 checks at 390 and 1280: fills the screen, real h1, frame is about:, submitting makes no /lead request, Esc and Close both work). Harness gotcha: embed the page HTML with `<` escaped as `<`, or a `</script>` inside it ends the harness script early.
