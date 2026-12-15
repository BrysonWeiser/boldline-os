// "Meet the doctor" on the website's About page (KB landing-people). Bryson, 2026-12-09: "for springbok wellness and
// other businesses it makes sense for I want to have a meet the doctor (or whoever the customer will be working with)
// in the about section". Same people as the landing page; any count from 1 to 4 sits right at every width.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const { renderSite, sitePeopleOf } = await import("../netlify/lib/site-render.mjs");
const { LANDING_DEMOS } = await import("../scripts/site-showcase-demo.mjs");
let pass = 0, fail = 0;
const ok = (n, c, why = "") => { if (c) pass++; else { fail++; console.log("  FAIL ", n, why ? `(${why})` : ""); } };

const d = LANDING_DEMOS.find((x) => x.slug === "car-detailing").demo;
const lib = [...(d.mediaLibrary || []), ...[1, 2, 3, 4].map((i) => ({ path: "p" + i, url: `https://x.supabase.co/p${i}.jpg`, category: "photo", subject: "team", label: "Person " + i }))];
const person = (i) => ({ photoPath: "p" + i, name: `Dr. Person ${i}`, role: "Chiropractor", bio: "Listens first, then explains the plan — in plain words." });
const site = (people, th = "showcase", title) => renderSite({ ...d, mediaLibrary: lib, landingPage: { ...(d.landingPage || {}), people, ...(title ? { peopleTitle: title } : {}) }, website: { ...d.website, theme: th } }, "about", { base: "https://b.netlify.app/site/x", theme: th });

// 1. The data.
const P1 = sitePeopleOf({ mediaLibrary: lib, landingPage: { people: [person(1)], peopleTitle: "Meet your doctor" } });
ok("one person with name, role, photo", P1.people.length === 1 && P1.people[0].name === "Dr. Person 1" && !!P1.people[0].photo);
ok("long dashes never reach the page", !/[—–]/.test(P1.people[0].bio));
ok("his title is used", P1.title === "Meet your doctor");
ok("default title for one person", sitePeopleOf({ mediaLibrary: lib, landingPage: { people: [person(1)] } }).title === "Meet who you'll be working with");
ok("no names: photos marked owner or team still make the section", sitePeopleOf({ mediaLibrary: lib, landingPage: {} }).people.length === 4);
ok("nobody at all: no section", sitePeopleOf({ mediaLibrary: [], landingPage: {} }).people.length === 0);
ok("at most four", sitePeopleOf({ mediaLibrary: lib, landingPage: { people: [1, 2, 3, 4, 1].map(person) } }).people.length === 4);

// 2. On the About page, in every design.
for (const th of ["showcase", "cinematic", "editorial", "aurora"]) {
  const h = site([person(1)], th, "Meet your doctor");
  ok(`${th}: About page has the section with the name, role and title`, /class="sec ppl"/.test(h) && h.includes("Dr. Person 1") && h.includes("Meet your doctor") && h.includes("ppl-role"));
  ok(`${th}: his photo is not repeated as the About page's other photo`, (h.match(/p1\.jpg/g) || []).length === 1, (h.match(/p1\.jpg/g) || []).length);
}
ok("not on the home page", !/class="sec ppl"/.test(renderSite({ ...d, mediaLibrary: lib, landingPage: { people: [person(1)] }, website: d.website }, "home", { base: "https://b.netlify.app/site/x" })));
const empty = renderSite({ ...d, mediaLibrary: d.mediaLibrary || [], landingPage: { ...(d.landingPage || {}), people: [] }, website: d.website }, "about", { base: "https://b.netlify.app/site/x" });
ok("nobody to show: no empty section", !/class="sec ppl"/.test(empty));

// 3. The OS: editable from the website editor, saved once to the shared record.
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
ok("🔴 the website editor has its own Meet the doctor / owner tab (it used to be buried in the old Edit form)", /tab\("people","Meet the "\+sePeopleWord\(client\)\)/.test(html) && /open==="people"&&/.test(html) && /\+ Add \{ppl\.length\?"another person":`the \$\{word\}`\}/.test(html));
ok("website editor saves people to the landing page record (one source)", /\{landingPage:\{\.\.\.lp0,people:ppl,peopleTitle:pTitle\}\}/.test(html));
ok("a health business is offered \"Meet your doctor\" first", /word==="doctor"\?\["Meet your doctor"/.test(html));
ok("landing editor says the website shows the same people", /Their website's About page shows the same people\./.test(html));

// 4. In a browser: 1 to 4 people at phone, tablet and laptop. No sideways scroll; every row full or centred.
let chromium = null;
try { ({ chromium } = createRequire(import.meta.url)("/opt/node22/lib/node_modules/playwright")); } catch {}
if (chromium) {
  const b = await chromium.launch();
  for (const n of [1, 2, 3, 4]) for (const w of [390, 768, 1280]) {
    const p = await b.newPage({ viewport: { width: w, height: 900 } });
    await p.route(/^https:.*/, (r) => (/p\d\.jpg/.test(r.request().url()) ? r.fulfill({ status: 200, contentType: "image/svg+xml", body: "<svg xmlns='http://www.w3.org/2000/svg' width='800' height='1000'><rect width='800' height='1000' fill='#a87'/></svg>" }) : r.abort()));
    await p.setContent(site([1, 2, 3, 4].slice(0, n).map(person)), { waitUntil: "load" }); await p.waitForTimeout(300);
    const r = await p.evaluate(() => { const sec = document.querySelector(".ppl"); if (!sec) return { none: true };
      const kids = [...sec.querySelectorAll(".ppl-card, .split>.ph")].map((e) => e.getBoundingClientRect());
      const box = (sec.querySelector(".grid") || sec.querySelector(".split")).getBoundingClientRect();
      const rows = {}; kids.forEach((k) => { const y = Math.round(k.top); (rows[y] = rows[y] || []).push(k); });
      const lop = Object.values(rows).map((row) => { const l = Math.min(...row.map((k) => k.left)) - box.left, rr = box.right - Math.max(...row.map((k) => k.right)); return Math.abs(l - rr); });
      return { sideways: document.documentElement.scrollWidth - innerWidth, worst: Math.max(0, ...lop), rows: Object.keys(rows).length }; });
    ok(`${n} people @${w}: shown, no sideways scroll`, !r.none && r.sideways <= 0, JSON.stringify(r));
    ok(`${n} people @${w}: every row full width or centred`, r.none || n === 1 || r.worst <= 4, JSON.stringify(r));
    await p.close();
  }
  await b.close();
} else console.log("  (browser part skipped: no browser here)");

console.log(fail ? `\n✗ verify-site-people: ${pass} passed, ${fail} FAILED` : `✓ verify-site-people: ${pass} checks passed`);
process.exit(fail ? 1 : 0);
