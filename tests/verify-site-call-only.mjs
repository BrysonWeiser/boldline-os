// Call only means no form on the website's contact page (KB landing-contact-ways). Bryson, 2026-12-09: "make sure that if
// a website is set to call only that in the contact page there isnt a form someone can fill out".
import { renderSite } from "../netlify/lib/site-render.mjs";
import { LANDING_DEMOS } from "../scripts/site-showcase-demo.mjs";
let pass = 0, fail = 0;
const ok = (n, c, why = "") => { if (c) pass++; else { fail++; console.log("  FAIL ", n, why ? `(${why})` : ""); } };
const d = LANDING_DEMOS.find((x) => x.slug === "car-detailing").demo;
const page = (extra, th) => renderSite({ ...d, businessPhone: "(480) 558-0474", ...extra, website: { ...d.website, theme: th } }, "contact", { base: "https://b.netlify.app/site/x", theme: th });
for (const th of ["showcase", "cinematic", "editorial", "aurora"]) {
  const a = page({ contactWays: "phone" }, th), b = page({ intake: { how: "call" } }, th), both = page({ contactWays: "both", intake: { how: "quote" } }, th);
  ok(`${th}: phone only, no form, a call button`, !/<form/.test(a) && /href="tel:4805580474"[^>]*>Call \(480\) 558-0474/.test(a.replace(/class="btn" /g, "")) || (!/<form/.test(a) && /Call \(480\) 558-0474/.test(a)));
  ok(`🔴 ${th}: "main buttons call", no form either`, !/<form/.test(b) && /Call \(480\) 558-0474/.test(b));
  ok(`${th}: phone and form, the form stays`, /<form id="sf"/.test(both));
  ok(`${th}: main buttons call but no number to call, the form stays`, /<form id="sf"/.test(renderSite({ ...d, businessPhone: "", callTrackingNumber: "", intake: { how: "call" }, website: { ...d.website, theme: th } }, "contact", { base: "https://b.netlify.app/site/x", theme: th })));
}
console.log(fail ? `\n✗ verify-site-call-only: ${pass} passed, ${fail} FAILED` : `✓ verify-site-call-only: ${pass} checks passed`);
process.exit(fail ? 1 : 0);
