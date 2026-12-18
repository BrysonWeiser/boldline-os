---
name: site-write
topic: Websites
task: let Bryson have the AI write one piece of website text (Meet the doctor role and bio, headlines, service lines, About story, gallery heading) from the website editor
keywords: [write it for me, AI write, generate copy, meet the doctor bio, about story, site-tools, write action, writeSpot, ai copy button]
status: verified
summary: 2026-12-17. Bryson - "I also want there to be an option to ai generate copy such as the meet the doctor thing and other things". "Write it for me" links in the website editor - Meet the doctor (Write what they do / Write a few lines about them), every Words field, "Write the rest for me" on each service / reason / step / question, the About story and the gallery heading. Words land in the DRAFT and preview; Save is still his. Server - netlify/functions/site-tools.mjs action "write" (owner only) -> netlify/lib/site-write.mjs writeSpot (Sonnet then Haiku, 9s budget), prompt built from the website builder's own buildPrompt so every rule applies. Never reviews.
verified: 2026-12-17
---

## How it works
- OS: `aiRun` / `aiText` / `wBtn` in SiteEditorCard (index.html). `osSiteCall(body, "site-tools")`.
- Server: site-tools.mjs loads the client row by id (owner JWT), refuses any spot mentioning reviews, calls `writeSpot`.
- `writePrompt`: buildPrompt(cl) with the first line swapped for "Write ONE piece of text", plus the spot, current text
  (improve it, keep its facts), max length, and for a person their typed name (the only name allowed) and role.
- `cleanWritten`: strips quotes, emojis, every dash (humanize + a final em/en dash sweep), clips at a sentence.
- Lengths per Words field: `SE_MAX` in index.html.

## 🔴 Gotcha: site.mjs ships with every client website
sites/functions/website.mjs reuses netlify/functions/site.mjs, so anything site.mjs imports is bundled into the
client-websites deploy (sites/deps.mjs follows the imports; verify-demo-host fails on report-shared). That's why these
OS-only tools live in a separate function, site-tools.mjs. Put new OS-only website actions there, not in site.mjs.
