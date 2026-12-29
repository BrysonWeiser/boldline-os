// The client's own Brand kit in their portal, and the Website tab for a Complete client (Bryson, 2026-11-30: "For the
// client portal they need to be able to add their brand colors and see all the options I see ... make sure once a client
// signs a website agreement even if they were an ad client before that the website tab pops up"). Run:
// node tests/verify-portal-brand-kit.mjs
import { readFileSync } from "node:fs";
let pass = 0; const fails = [];
const ok = (what, cond, detail = "") => { if (cond) pass++; else fails.push(`${what}${detail ? " — " + detail : ""}`); };
const src = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const BR = await import("../netlify/lib/brand-read.mjs");
const PB = await import("../netlify/lib/portal-brand.mjs");
const PW = await import("../netlify/lib/portal-website.mjs");
const { _internal } = await import("../netlify/functions/portal.mjs");

// 1. The save is checked on the server the same way the OS checks it.
ok("🔴 a bad colour code is refused, never saved", !!BR.cleanBrandKit({ primary: "not a colour" }).error && !!BR.cleanBrandKit({ accent: "#12" }).error);
const c = BR.cleanBrandKit({ primary: "0f766e", secondary: "rgb(245, 158, 11)", accent: "", headingFont: "Montserrat<script>", bodyFont: "Inter" });
ok("codes are tidied, fonts are plain words", c.kit.primary === "#0F766E" && c.kit.secondary === "#F59E0B" && c.kit.accent === "" && c.kit.headingFont === "Montserratscript" && c.kit.bodyFont === "Inter");
const ap = BR.applyBrandKit({ name: "A", brand: { website: "a.com" }, website: { content: {} } }, c.kit, "2026-11-30T00:00:00Z");
ok("🔴 the main colour reaches the website, landing page and emails, the same as the OS card", ap.brandKit.primary === "#0F766E" && ap.brand.color === "#0F766E" && ap.brandColor === "#0F766E" && ap.website.brandColor === "#0F766E" && ap.brand.website === "a.com");
const cap1 = BR.underDailyCap({}, "brandRead", 10, Date.parse("2026-11-30T18:00:00Z"));
const full = { portalUse: { brandRead: { day: "2026-11-30", n: 10 } } };
ok("the AI file read and the website look are ten a day each (Phoenix day)", cap1.ok && cap1.next.brandRead.n === 1 && !BR.underDailyCap(full, "brandRead", 10, Date.parse("2026-11-30T18:00:00Z")).ok
  && BR.underDailyCap(full, "brandRead", 10, Date.parse("2026-12-01T08:00:00Z")).ok);
const db = { storage: { from: () => ({ getPublicUrl: (p) => ({ data: { publicUrl: "https://x/" + p } }) }) } };
const other = await BR.readBrandFile(db, "c1", "c2/brand-file/x.pdf", "application/pdf");
const climb = await BR.readBrandFile(db, "c1", "c1/brand-file/../../c2/x.pdf", "application/pdf");
ok("🔴 a client can only have THEIR OWN brand file read", !other.ok && other.status === 400 && !climb.ok);
ok("only PDFs and pictures go to the AI", (await BR.readBrandFile(db, "c1", "c1/brand-file/a.svg", "image/svg+xml")).status === 400);
const read = await BR.readBrandFile(db, "c1", "c1/brand-file/g.pdf", "application/pdf", { anthropic: { messages: { create: async () => ({ content: [{ type: "text", text: '{"colors":[{"hex":"#0F766E","name":"Deep teal"}],"headingFont":"Montserrat","bodyFont":""}' }] }) } } });
ok("a brand guide comes back as colours and fonts", read.ok && read.colors[0].hex === "#0F766E" && read.headingFont === "Montserrat");

// 2. The portal's server actions.
const P = src("netlify/functions/portal.mjs"), M = src("netlify/functions/media.mjs");
ok("the portal saves through the same checks", /const c = cleanBrandKit\(body\.brandKit\);\s*\n\s*if \(c\.error\) return out\(400/.test(P) && /applyBrandKit\(cur, c\.kit, at\.toISOString\(\)\)/.test(P));
ok("🔴 the AI read and website look are capped before they run", P.indexOf('underDailyCap(cur, "brandRead")') < P.indexOf("readBrandFile(supabaseAdmin, data.id") && P.indexOf('underDailyCap(cur, "brandSniff")') < P.indexOf("sniffBrand(body.sniffBrand.url)"));
ok("🔴 a before and after can only use photos already in their library", /if \(!lib\.has\(a\.before\) \|\| !lib\.has\(a\.after\)\) return out\(400/.test(P));
ok("Bryson is told when a client changes their brand kit", /title: `\$\{cur\.name \|\| "A client"\} updated their brand kit`/.test(P));
ok("a logo uploaded in the portal becomes the logo everywhere (or the icon, when it is a square one next to a full logo; KB logo-roles)", /if \(category === "logo"[^\n]*\n[\s\S]{0,400}if \(role === "main"\) \{ nextData\.brandLogo = entry\.url; nextData\.brand = \{ \.\.\.\(client\.brand \|\| \{\}\), logoUrl: entry\.url \}/.test(M));
ok("🔴 the portal preview can't save any of it (every POST refused there)", /if\(BL_PREVIEW\)\{var _blFetch=window\.fetch;window\.fetch=function\(u,o\)\{var m=\(\(o&&o\.method\)\|\|'GET'\)\.toUpperCase\(\);if\(m==='GET'/.test(P));

// 3. The card itself: every option the OS card has, written for the client.
const card = PB.brandKitCardHTML({ name: "A", brandKit: { primary: "#0F766E", headingFont: "Montserrat" }, mediaLibrary: [], beforeAfter: [{ id: "p1", before: "https://x/b.jpg", after: "https://x/a.jpg", caption: "Driveway" }] });
const has = (re) => re.test(card);
ok("🔴 the client sees every option the OS card has", has(/Main colour/) && has(/Second colour/) && has(/Accent colour/) && has(/Get colours from a file/) && has(/Pull from website/)
  && has(/id="bk-headingFont"/) && has(/id="bk-bodyFont"/) && has(/Upload my logo|Replace my logo/) && has(/Before and after/) && has(/Save my brand kit/));
ok("it opens with what's already saved", has(/id="bk-primary" value="#0F766E"/) && has(/id="bk-headingFont" placeholder="[^"]*" value="Montserrat"/) && has(/data-id="p1"/));
const words = card.replace(/<[^>]+>/g, " ") + PB.BRAND_KIT_JS.match(/'[^']{12,}'/g).join(" ");
ok("no dashes and no emojis in anything the client reads", !/[—–]/.test(words) && !/[\u{1F300}-\u{1FAFF}]/u.test(words));
const html = _internal.makePortalHTML({ id: "c1", name: "A", packageId: "g-growth", portalToken: "t", stage: "onboarding", mediaLibrary: [] }, _internal.findPkg("g-growth"));
ok("an ads client's portal has the brand kit, above their photos", html.indexOf('id="bk-card"') > 0 && html.indexOf('id="bk-card"') < html.indexOf("Your Photos &amp; Video") && html.includes("function bkSave("));
ok("🔴 the browser uses the same colour rules as the OS", (() => { const f = new Function(PB.BRAND_KIT_JS + "; return bkParse;")(); return f("0f766e") === "#0F766E" && f("#abc") === "#AABBCC" && f("rgb(29, 78, 216)") === "#1D4ED8" && f("nope") === ""; })());

// 4. The Website tab once they sign, ads client or not.
const complete = { id: "c1", name: "A", packageId: "g-growth", contractTermsVersion: 9, plan: "complete", contractPlan: "complete", docusignSentAt: "2026-11-01" };
ok("🔴 a Complete client gets the Website tab once they sign", PW.hasWebsite({ ...complete, contractSigned: true }) && !PW.hasWebsite(complete));
ok("an ads client gets it the moment a website agreement goes out", PW.hasWebsite({ id: "c2", packageId: "g-growth", websiteDeal: { agreement: { status: "sent" } } }) && !PW.hasWebsite({ id: "c2", packageId: "g-growth" }));
ok("a plain ads client never does", !PW.hasWebsite({ id: "c3", packageId: "g-growth", contractSigned: true, plan: "ads", contractPlan: "ads", contractTermsVersion: 9 }));
const cWeb = PW.websitePortalHTML({ ...complete, contractSigned: true }, {});
ok("🔴 a Complete client's Website tab says it's included, with nothing to pay for the build", /included in your Complete plan/.test(cWeb) && !/>Payments</.test(cWeb));
const portalC = _internal.makePortalHTML({ ...complete, contractSigned: true, portalToken: "t", stage: "onboarding", mediaLibrary: [] }, _internal.findPkg("g-growth"));
ok("and the tab is really in their portal", /show\('website',this\)">Website</.test(portalC));

if (fails.length) { console.log(`✕ ${fails.length} failed, ${pass} passed`); fails.forEach((f) => console.log("  ✕ " + f)); process.exit(1); }
console.log(`✓ verify-portal-brand-kit: ${pass} checks passed`);
