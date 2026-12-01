---
name: photo-subjects
topic: Client Media
task: sort photos by what they show (results, owner and team, customers, building and tools) in the OS and client portal, and place them correctly on landing pages and websites
keywords: [photo categories, photo types, subject, results, team, owner, employees, customers, clients, building, tools, clinic, place, PHOTO_SUBJECTS, subjectOf, isResultsPhoto, aboutGallerySection, photoPicks, OS_PHOTO_SUBJECTS, upSubject, media-cat, USE_OPTS]
status: verified
summary: 2026-12-01. Bryson - "I need a section for me and for clients in their client portal to add picture in categories such as owner/employee images, results, customers/clients, building/tools" and "For springbok wellness they added pictures of their clinic but it's being shown as results on the landing page". Each photo now has an optional `subject` (results, team, customers, place). Picked at upload (portal "What are you uploading?" list; OS Brand kit "Photos of:" dropdown beside Upload) and changeable on every photo (portal row dropdown, merged with Logo / Logo and photo; OS Client Media "Shows:" dropdown, amber until sorted). Landing page "See the results" gallery takes only results + unsorted photos; team / customers / building photos get their own section ("Meet the team", "The people we work with", "Take a look inside", or "Get to know us" when mixed). Health practices' results gallery is titled "A closer look". Websites: About page leads with a team photo (then building), the story with a building photo, unless picked by hand. The AI page writer is told what each photo shows.
verified: 2026-12-01
---

## Important

- Photos uploaded before this have NO type and keep behaving as before (results gallery). Springbok's clinic photos must
  be switched to "Building or tools" (OS: Assets > Client Media > Shows; or the client in their portal) to move them.
- `subject` lives on the media entry; `applyImageUse(cl, path, use, subject)` and `media.mjs` `use`/`confirm` actions
  accept it (only the four keys; a logo-only image has none). OS mirror: `OS_PHOTO_SUBJECTS` in index.html.

## Tests

- `tests/verify-photo-subjects.mjs` (19). `verify-brand-kit` and `verify-media-image-use` repointed to the new pickers.
  Portal rows wrap on phones (measured 0 overflow at 390 and 1280).
