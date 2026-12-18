---
name: no-staff-names
topic: Websites
task: keep staff names out of anything the AI writes for a client (website, pitch preview, AI site editor, landing page, Write it for me)
keywords: [staff names, employee names, generalize names, our massage therapists, NO_NAMES_RULE, no names, writer rules, Melanie, Josue]
status: verified
summary: 2026-12-17. Bryson - "lets never put specific names like just generalize so as an example instead of melanie and josue it should just be our massage therapists". One rule (netlify/lib/no-names.mjs NO_NAMES_RULE) now sits in every client copy writer - the website builder buildPrompt (which also writes the pitch preview and extra pages), the AI site editor siteAISystem, the landing page writer and Write it for me. Names Bryson types himself (Meet the doctor) are his call; reviews are never rewritten. Copy written BEFORE the rule keeps its names until rewritten - press "Rebuild the preview" (pitch) or use Write it for me / Ask the AI on a built site.
verified: 2026-12-17
---

## The rule
`NO_NAMES_RULE`: never name a person who works at the business (owner included), even if a name is in the facts; say the
role ("our massage therapists", "our chiropractor", "the doctor"). Only the business name and place names.
Written without dashes on purpose (a model mirrors the style it's given).

## Exception (same evening, 2026-12-17)
"for the specific pricing like the table massages use the actual names of the massage therapists so Josue and Melanie".
A service the facts tie to named people names them in THAT service's description, next to its prices. Everywhere else,
roles. The writer can only do this if the names are in the facts, so the services list should say who does what
(e.g. "Table massage with Josue or Melanie, 50 min $65, 60 min $80").

## Where it is injected
- `buildPrompt` in netlify/functions/site-build-background.mjs (site build, pitch preview via pitchWriterOf, extra pages via pagePrompt, Write it for me)
- `siteAISystem` in netlify/lib/site-ai.mjs, with an exception for a name he types to the chat or one already in a team section
- generate-landing.mjs client system prompt (not the BoldLine audience page)
- `writePrompt` (site-write) allows ONE name: the one he typed for the person being written about in Meet the doctor.

## Not done (deliberately)
No automatic name scrubber on existing copy: which words are names can't be known safely. Existing names go away by
rewriting (Rebuild the preview / Write it for me / Ask the AI). Pinned by tests/verify-website-copy-photos-reviews.mjs.
