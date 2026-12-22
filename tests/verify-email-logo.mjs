// Which logo a business's emails show (Bryson, 2026-12-22: "i wouldnt want my full main logo there id want my logo icon
// but i still want my main logo as the full thing"). KB email-logo-icon. What has to stay true:
//  1. With a small logo on file the emails show it (name beside it unless switched off); "Full logo" brings the full one
//     back; with no small logo nothing changes from before.
//  2. The website keeps the full logo: the small one is uploaded outside the media library and never becomes brandLogo.
//  3. The OS preview reads the same rule as the email.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
const ROOT = join(fileURLToPath(new URL(".", import.meta.url)), "..");
const UI = readFileSync(join(ROOT, "index.html"), "utf8");
let pass = 0; const fails = [];
const ok = (what, cond, detail = "") => { if (cond) pass++; else fails.push(`${what}${detail ? " — " + detail : ""}`); };
const E = await import("../netlify/lib/biz-email-shell.mjs");

const FULL = "https://cdn.example.com/full-logo.png", ICON = "https://cdn.example.com/icon.png";
const cl = (brand = {}) => ({ name: "Covet Detailing", brandLogo: FULL, brand: { logoUrl: FULL, ...brand } });
const html = (c) => E.bizEmailHTML(c, { heading: "You're booked", paras: ["Hi"] });

ok("no small logo: the full logo, exactly as before", html(cl()).includes(`src="${FULL}"`) && !html(cl()).includes(ICON));
ok("🔴 a small logo on file: the emails show it", html(cl({ iconUrl: ICON })).includes(`src="${ICON}"`) && !html(cl({ iconUrl: ICON })).includes(`src="${FULL}"`));
ok("with the business name beside it", />Covet Detailing<\/td>/.test(html(cl({ iconUrl: ICON }))));
ok("unless he switched the name off", !/>Covet Detailing<\/td>/.test(html(cl({ iconUrl: ICON, emailName: false }))));
ok("🔴 choosing Full logo brings the full one back", html(cl({ iconUrl: ICON, emailLogo: "full" })).includes(`src="${FULL}"`) && !html(cl({ iconUrl: ICON, emailLogo: "full" })).includes(ICON));
ok("a non-https small logo is ignored", html(cl({ iconUrl: "javascript:alert(1)" })).includes(`src="${FULL}"`));
ok("🔴 the full logo is still the brand's logo (the website uses it)", E.bizBrand(cl({ iconUrl: ICON })).logo === FULL);
ok("no emoji and no dashes in the header", !/[\u2014\u2013]/.test(html(cl({ iconUrl: ICON })).split("<body")[1].split("You're booked")[0]));

ok("🔴 the small logo upload stays OUT of the media library (confirm:false), so it can't become the site logo", /bkUpload\(client,f,"logo",\{confirm:false\}\)/.test(UI) && /setBrand\(\{iconUrl:r\.publicUrl,emailLogo:"icon"\}\)/.test(UI));
ok("the picker sits under How the emails look", /<div style=\{sub\}>How the emails look<\/div>\s*<EmailLogoPicker/.test(UI));
ok("the OS preview follows the same rule (icon unless Full chosen)", /const emailIconOS = \(cl\) => \{.*b\.emailLogo!=="full"/.test(UI) && /emailIconOS\(client\) \? <span/.test(UI));

if (fails.length) { console.log(`✕ ${fails.length} failed, ${pass} passed`); for (const f of fails) console.log("  ✕ " + f); process.exit(1); }
console.log(`✓ verify-email-logo: ${pass} checks passed`);
