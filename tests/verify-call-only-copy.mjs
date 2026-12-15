// A call-only website or landing page never offers a form, a message or the contact page in its words.
// Bryson, 2026-12-14, Springbok's "How it works" step 1 ("Give us a call or send a message through the contact page")
// on a site with no form: "make sure when a website is set to call only that everything else is updated towards that".
// Run: node tests/verify-call-only-copy.mjs   KB landing-contact-ways.
import { callOnlyCopy, isCallOnly, CALL_ONLY_RULE } from "../netlify/lib/call-only.mjs";
import { renderSite, SITE_PAGES } from "../netlify/lib/site-render.mjs";
import { renderLandingPage } from "../netlify/functions/landing.mjs";
import { buildPrompt } from "../netlify/functions/site-build-background.mjs";
const { LANDING_DEMOS } = await import("../scripts/site-showcase-demo.mjs");

let pass = 0, fail = 0;
const ok = (n, c, x = "") => { if (c) pass++; else { fail++; console.log("  FAIL ", n, x); } };

// 1. The cleaner, on lines like the ones the writers produce.
const cases = [
  ["Give us a call or send a message through the contact page to set up your visit.", "Give us a call to set up your visit."],
  ["Send us a message or give us a call today.", "Give us a call today."],
  ["Call us or fill out our quick contact form.", "Call us."],
  ["Use the contact form below to tell us about your project.", "Give us a call to tell us about your project."],
  ["Message us on our website any time.", "Give us a call any time."],
  ["Book online through our contact page.", "Give us a call."],
  ["Call (480) 555-0172 for a free quote.", "Call (480) 555-0172 for a free quote."],
  ["https://example.com/contact-form", "https://example.com/contact-form"],
];
for (const [a, b] of cases) ok(`cleans: ${a}`, callOnlyCopy(a) === b, JSON.stringify(callOnlyCopy(a)));
ok("nothing changes in a line that has no form or message in it", callOnlyCopy("Gentle care at honest prices.") === "Gentle care at honest prices.");
ok("the writer's rule uses no dash", !/[—–]/.test(CALL_ONLY_RULE));

// 2. Websites, every design, every page.
const d = LANDING_DEMOS.find((x) => x.slug === "car-detailing").demo;
const BAD = /send (?:us )?a message|through the contact page|fill out|contact form|message us|the form below/i;
const words = (html) => html.replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<style[\s\S]*?<\/style>/g, " ").replace(/<[^>]+>/g, " ");
const content = { ...(d.website.content || {}), process: [
  { title: "Reach out", text: "Give us a call or send a message through the contact page to set up your visit." },
  { title: "Come on in", text: "We'll chat about what's going on." },
], cta: { ...((d.website.content || {}).cta || {}), sub: "Fill out the form below and we'll get back to you fast." } };
const callOnly = { ...d, businessPhone: "(480) 558-0474", contactWays: "phone", website: { ...d.website, content } };
const both = { ...callOnly, contactWays: "both" };
ok("a phone-only client is call only", isCallOnly(callOnly));
ok("a phone and form client is not", !isCallOnly(both));
ok("phone only with no number to call is not call only (the page keeps a way in)", !isCallOnly({ ...callOnly, businessPhone: "", callTrackingNumber: "" }));
for (const theme of ["showcase", "cinematic", "editorial", "aurora"]) for (const pg of SITE_PAGES) {
  const t = words(renderSite({ ...callOnly, website: { ...callOnly.website, theme } }, pg.id, { base: "https://x/site/x", theme }));
  ok(`🔴 ${theme}/${pg.id}: a call-only website never offers a form or a message`, !BAD.test(t), (t.match(BAD) || [])[0]);
}
const tb = words(renderSite({ ...both, website: { ...both.website, theme: "editorial" } }, "home", { base: "https://x/site/x", theme: "editorial" }));
ok("a phone and form website keeps its words exactly", /send a message through the contact page/.test(tb));
ok("the site writer is told when the site is call only", buildPrompt(callOnly).includes(CALL_ONLY_RULE) && !buildPrompt(both).includes(CALL_ONLY_RULE));

// 3. Landing pages, every layout.
for (const layout of ["split", "centered", "overlay", "capture"]) {
  const lp = { ...(d.landingPage || {}), layout, headline: "Gentle care", subheadline: "Call us or fill out our quick contact form.",
    steps: [{ title: "Reach out", text: "Send us a message or give us a call today." }] };
  const t = words(renderLandingPage({ ...callOnly, landingPage: lp }));
  ok(`🔴 landing ${layout}: a phone-only page never offers a form or a message`, !BAD.test(t), (t.match(BAD) || [])[0]);
}

console.log(fail ? `✗ verify-call-only-copy: ${pass} passed, ${fail} FAILED` : `✓ verify-call-only-copy: ${pass} checks passed`);
process.exit(fail ? 1 : 0);
