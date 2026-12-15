// The website's phone and email can be set to PHONE ONLY, and it stays saved.
// Bryson, 2026-12-14: "make sure when i edit something like the phone and email for the website it saves. I just tried
// getting rid of the email and only have the phone number ... it wouldnt let me save it to only the phone number".
// The OS box used to refill an empty email from the client's own address, so clearing it never seemed to stick.
// Run: node tests/verify-phone-only-contact.mjs   KB website-needs.
import { readFileSync } from "node:fs";
import { needsStatus } from "../netlify/lib/website-needs.mjs";
import { currentContact } from "../netlify/lib/edit-requests.mjs";
import { renderSite } from "../netlify/lib/site-render.mjs";
const { LANDING_DEMOS } = await import("../scripts/site-showcase-demo.mjs");

let pass = 0, fail = 0;
const ok = (n, c, x = "") => { if (c) pass++; else { fail++; console.log("  FAIL ", n, x); } };
const UI = readFileSync(new URL("../index.html", import.meta.url), "utf8");

// The OS box, pulled out and run.
const line = UI.slice(UI.indexOf("contact:{val:"), UI.indexOf("} };", UI.indexOf("contact:{val:")) + 1);
const WN_S = (v) => String(v == null ? "" : v).trim();
const mk = (client) => { const wv = client.website || {}; return new Function("client", "wv", "WN_S", `return {${line}};`)(client, wv, WN_S).contact; };
const cl = { name: "Springbok", email: "owner@springbok.test", businessPhone: "(480) 558-0474", website: { publicEmail: "owner@springbok.test" } };
ok("the box starts with the phone and the email", mk(cl).val === "(480) 558-0474\nowner@springbok.test", JSON.stringify(mk(cl).val));
const saved = mk(cl).save("(480) 558-0474");
ok("🔴 saving the phone alone keeps no email on the site", saved.website.publicEmail === "" && saved.website.noEmail === true, JSON.stringify(saved.website));
ok("🔴 and the box shows the phone alone afterwards (it does not refill the email)", mk(saved).val === "(480) 558-0474", JSON.stringify(mk(saved).val));
ok("the client's own email (for contracts and reports) is untouched", saved.email === "owner@springbok.test");
const back = mk(saved).save("(480) 558-0474\nhello@springbok.test");
ok("typing an email back in shows it again", back.website.publicEmail === "hello@springbok.test" && back.website.noEmail === false && mk(back).val.endsWith("hello@springbok.test"));

// Phone only counts as answered, in the OS list and the portal list.
const c2 = { ...saved, email: "" };
const st = needsStatus(c2).items ? needsStatus(c2).items.find((i) => i.id === "contact") : null;
ok("phone only counts as answered in the needs list", !!(st && st.isDone));
const osDone = new Function("WN_S", `return ${UI.slice(UI.indexOf("{id:\"contact\",title:\"Phone and email for the website\""), UI.indexOf("},", UI.indexOf("{id:\"contact\",title:\"Phone and email for the website\"")) + 1)}`)(WN_S).done;
ok("and in the OS's copy of it", osDone(c2) === true);
ok("the edit request form does not show the hidden email", currentContact(saved).email === "");

// The site itself shows no email.
const d = LANDING_DEMOS.find((x) => x.slug === "car-detailing").demo;
const html = renderSite({ ...d, ...saved, website: { ...d.website, ...saved.website } }, "contact", { base: "https://x/site/x", theme: "editorial" });
ok("the website shows no email anywhere", !/href="mailto:/.test(html) && !html.includes("owner@springbok.test"));

console.log(fail ? `✗ verify-phone-only-contact: ${pass} passed, ${fail} FAILED` : `✓ verify-phone-only-contact: ${pass} checks passed`);
process.exit(fail ? 1 : 0);
