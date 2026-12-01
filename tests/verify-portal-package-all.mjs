// The portal's Your Package lists everything a client has, not just the ads package (Bryson, 2026-12-01: "for the
// clients portal make sure under 'your package' it also shows any other things they have like if they also have a
// webiste"). Run: node tests/verify-portal-package-all.mjs
let pass = 0; const fails = [];
const ok = (what, cond, detail = "") => { if (cond) pass++; else fails.push(`${what}${detail ? " — " + detail : ""}`); };
const { _internal: I } = await import("../netlify/functions/portal.mjs");
const base = { id: "c1", name: "Springbok Wellness", packageId: "g-growth", portalToken: "t", stage: "active", contractSigned: true, contractStatus: "active", docusignEnvelopeId: "E1", contractTermsVersion: 9, mediaLibrary: [] };
const web = (terms = {}) => ({ websiteDeal: { agreement: { status: "completed", envelopeId: "W", signedAt: "2026-11-20T18:00:00Z", terms: { price: 0, plan: "care", ...terms } } } });
const pkgSection = (c) => { const h = I.makePortalHTML(c, I.findPkg(c.packageId)); const i = h.indexOf(">Your Package<"); return i < 0 ? "" : h.slice(i, h.indexOf("Your Information", i)); };
const labels = (sec) => (sec.match(/<div class="lbl">[^<]*/g) || []).map((x) => x.slice(17));

const plain = labels(pkgSection(base));
ok("an ads-only client's package is just their ads package, as before", plain[0] === "Your Package: Growth System" && !plain.includes("Website") && !plain.includes("Google Profile Care"));
const both = pkgSection({ ...base, ...web() });
ok("🔴 an ads client who also has a website sees the website in Your Package", labels(both).includes("Website") && /Hosting, security and keeping it online/.test(both));
ok("a website agreement that's only been sent shows too", labels(pkgSection({ ...base, websiteDeal: { agreement: { status: "sent", envelopeId: "W", terms: { price: 0 } } } })).includes("Website"));
const addon = pkgSection({ ...base, ...web({ gbpCare: true, gbpMonthly: 130 }) });
ok("🔴 a signed add-on (Google profile care) shows with its price", /Google Profile Care/.test(addon) && /\$130\/mo, billed on its own/.test(addon));
ok("an add-on that's only been offered, not signed, does not", !/Google Profile Care/.test(pkgSection({ ...base, websiteDeal: { agreement: { status: "sent", envelopeId: "W", terms: { gbpCare: true, gbpMonthly: 130 } } } })));
const comp = pkgSection({ ...base, plan: "complete", contractPlan: "complete" });
ok("🔴 a Complete client sees their website as included in their plan", /Included in your Complete plan/.test(comp) && /Built for you, at no extra cost/.test(comp));
ok("…but not before they sign", !/Included in your Complete plan/.test(pkgSection({ ...base, plan: "complete", contractPlan: "complete", contractSigned: false })));
const wo = I.makePortalHTML({ ...base, packageId: "w-site", contractSigned: false, ...web({ gbpCare: true, gbpMonthly: 130 }) }, I.findPkg("w-site"));
ok("a website-only client's plan also lists their add-on", /Your Website Plan[\s\S]*Google Profile Care/.test(wo));
const words = [both, addon, comp].join(" ").replace(/<[^>]+>/g, " ");
ok("no dashes or emojis in what the client reads", !/[—–]/.test(words) && !/[\u{1F300}-\u{1FAFF}]/u.test(words));

if (fails.length) { console.log(`✕ ${fails.length} failed, ${pass} passed`); fails.forEach((f) => console.log("  ✕ " + f)); process.exit(1); }
console.log(`✓ verify-portal-package-all: ${pass} checks passed`);
