// Every agreement in its own section of the client's portal, and the portal shows what Bryson set in the OS
// (Bryson, 2026-11-30: "make sure any agreement that is signed website ads etc is put into its own respective category
// under the clients agreements page" and "make sure that anything I've updated or added or removed is also changed in
// the clients portal for the client"). Run: node tests/verify-agreements-by-kind.mjs
import { readFileSync } from "node:fs";
let pass = 0; const fails = [];
const ok = (what, cond, detail = "") => { if (cond) pass++; else fails.push(`${what}${detail ? " — " + detail : ""}`); };
const { _internal: I } = await import("../netlify/functions/portal.mjs");
const { pickEnvelope } = await import("../netlify/functions/contract-pdf.mjs");
const P = readFileSync(new URL("../netlify/functions/portal.mjs", import.meta.url), "utf8");

const base = { id: "c1", name: "Springbok Wellness", packageId: "g-growth", portalToken: "t", stage: "active", contractSigned: true, contractStatus: "active", docusignEnvelopeId: "E1", contractTermsVersion: 9, mediaLibrary: [] };
const web = { websiteDeal: { agreement: { status: "completed", envelopeId: "W1", signedAt: "2026-11-20T18:00:00Z", terms: { price: 0, plan: "care" } } } };
const hist = { contractHistory: [{ envelopeId: "E0", signedAt: "2026-10-05T18:00:00Z" }, { envelopeId: "", signedAt: "" }] };
const html = (c) => I.makePortalHTML(c, I.findPkg(c.packageId));
const titles = (h) => (h.match(/<div class="at">[^<]*Agreements?/g) || []).map((x) => x.replace('<div class="at">', ""));

// 1. Sections.
ok("an ads client with only the ads agreement sees it as before", JSON.stringify(titles(html(base))) === JSON.stringify(["Your Agreement"]));
const all = html({ ...base, ...web, ...hist });
ok("🔴 an ads client who ALSO signed a website agreement sees both, each in its own section, plus the replaced one",
  JSON.stringify(titles(all)) === JSON.stringify(["Your Ads Agreement", "Your Website Agreement", "Earlier Agreements"]), JSON.stringify(titles(all)));
ok("a Complete client's main agreement says it's the Complete plan", titles(html({ ...base, ...web, plan: "complete", contractPlan: "complete" }))[0] === "Your Complete Plan Agreement");
ok("a website-only client still sees just their website agreement", JSON.stringify(titles(html({ ...base, packageId: "w-site", contractSigned: false, docusignEnvelopeId: "", ...web }))) === JSON.stringify(["Your Agreement"]));
ok("a website agreement that's only been sent shows as waiting, with a dot", /Your Website Agreement<span class="accdot">/.test(html({ ...base, websiteDeal: { agreement: { status: "sent", envelopeId: "W1", terms: { price: 0 } } } })));
ok("🔴 each section downloads its OWN signed copy", /contract-pdf\?token=t"/.test(all) && /contract-pdf\?which=website&amp;token=t"/.test(all) && /contract-pdf\?which=earlier&amp;n=0&amp;token=t"/.test(all));
ok("only signed earlier agreements are listed", (all.match(/which=earlier/g) || []).length === 1);
ok("two agreements on one page print separately", /id="bl-contract-frame"/.test(all) && /id="bl-web-contract-frame"/.test(all) && /printContract\('bl-web-contract-frame'\)/.test(all) && /function printContract\(id\)\{var f=document\.getElementById\(id\|\|'bl-contract-frame'\)/.test(all));

// 2. The download only ever hands over an envelope on THIS client's record, and only once signed.
ok("ads: unchanged rules", pickEnvelope(base).id === "E1" && pickEnvelope({ ...base, contractSigned: false }).status === 409 && pickEnvelope({}).status === 404);
ok("🔴 website: only once signed", pickEnvelope({ ...web }, "website").id === "W1" && pickEnvelope({ websiteDeal: { agreement: { status: "sent", envelopeId: "W1" } } }, "website").status === 409);
ok("earlier: counted the same way the portal lists them, and nothing past the end", pickEnvelope(hist, "earlier", "0").id === "E0" && pickEnvelope(hist, "earlier", "1").status === 404 && pickEnvelope(hist, "earlier", "-5").id === "E0");

// 3. The phone/form choice Bryson sets shows in the client's portal, and they can change it.
const cw = html({ ...base, contactWays: "phone", businessPhone: "(480) 555-0100" });
ok("🔴 the portal shows the phone/form choice set in the OS", /How Customers Reach You[\s\S]{0,900}<option value="phone" selected>Phone only<\/option>/.test(cw));
ok("a shop's portal has no such switch", !/How Customers Reach You/.test(html({ ...base, storeUrl: "https://shop.example" })));
ok("only the three real choices are ever saved", /CONTACT_WAYS\.includes\(fields\.contactWays\)\) out\.contactWays = fields\.contactWays;/.test(P));
ok("Bryson sees it in the client's log when they change it", /Client changed how customers reach them to \$\{said\} in their portal\./.test(P));

if (fails.length) { console.log(`✕ ${fails.length} failed, ${pass} passed`); fails.forEach((f) => console.log("  ✕ " + f)); process.exit(1); }
console.log(`✓ verify-agreements-by-kind: ${pass} checks passed`);
