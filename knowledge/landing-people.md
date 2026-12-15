---
name: landing-people
topic: Landing Pages
task: a "meet who you'll be working with" section on landing pages (owner, doctor, team), editable in the OS page editor, placed ahead of building photos
keywords: [meet the owner, meet the team, meet who you'll be working with, meet your doctor, people section, ppl-sec, landingPage.people, peopleTitle, team photos, owner photo, bio, role, People tab, landing editor]
status: verified
summary: 2026-12-03. Bryson - "for clients landing pages i also gotta be able to edit the meet the owner and meet the team sections or a meet who youll be working with sections and the pictures ... for springbok wellness there is now a picture of the doctor/owner and I want to highlight him more then the images of the clinic because people dont care about the look of the clinic they care about whos going to be working on them". New people section on every landing page (both designs) placed right after the top review (`people` key in the section order, editable/hideable). One person = a feature (portrait photo, title as the small label, name as the heading, role in brand colour, short bio); 2 to 4 = cards (compact photo-left rows on phones). Data: `landingPage.people` [{photoPath, name, role, bio}] + `peopleTitle` set in the page editor's new People tab (title presets: Meet who you'll be working with / Meet the owner / Meet the team / Meet your doctor, or typed). Without it, photos marked Owner or team make the section by themselves (no names). People photos leave the "Take a look inside" building gallery. Regenerate keeps people + title; long dashes stripped on save.
verified: 2026-12-03
---

## Notes

- To set Springbok up: mark the doctor's photo "Owner and team" (Client Media) or just open Edit this page > People >
  Add a person, tap his photo, type name/role/bio, Save.
- Tests: `verify-landing-editor` 2a (6 checks + People tab in the click-through); `verify-photo-subjects` updated
  (team photos are no longer a "Meet the team" gallery).

## 2026-12-04: one person, title on top (Bryson, screenshot of Springbok: "I want the actual meet the owner/who your working with thing above the picture and then the option for a brief description below")
- One-person layout is now a single centred column at every width: the section title ("Meet who you'll be working with",
  "Meet the owner", ...) is the big heading ABOVE the photo; under the photo come the name (`h3.ppl-name`), the role and
  the short description, each only if filled in. The old side-by-side layout put the business name ("Springbok
  Chiropractic, LLC") as the heading beside the photo when no name was typed; that fallback is gone.
- Editor: the description box now says "Short description, shown under the photo (optional)".
- Tests: verify-landing-editor (title above photo, photo-only case), verify-photo-subjects updated.

## On the website's About page too (2026-12-09)
Bryson: "for springbok wellness and other businesses it makes sense for I want to have a meet the doctor (or whoever the
customer will be working with) in the about section". `sitePeopleOf(cl)` (site-render.mjs) reads the SAME
`landingPage.people` + `peopleTitle`; `peopleSection` draws it on the About page right after the opening story, all four
designs: one person = big photo + small title label + name + role in brand colour + bio; 2 to 4 = cards (count-aware grid).
No names: photos marked team/owner make it. Their photos leave the About page's other photo. Editable from the website
editor too ("Meet the doctor, owner or team", saves to landingPage once); the landing editor's People tab says the website
shows the same people. Test: tests/verify-site-people.mjs (44, incl. browser 1 to 4 people at 390/768/1280).

**2026-12-15:** the website side now has its own "Meet the doctor / owner" tab in "Edit the website" (it was buried in the old Website Edit form, so Bryson never found it). Same data. KB website-site-check.
