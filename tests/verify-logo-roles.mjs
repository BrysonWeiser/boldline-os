// Main logo, icon, other (Bryson, 2026-12-29: "in assets i need a way to select primary logo and secondary logo ... a big
// logo that says the full name and everything and then also other logos that are just the icon"). KB logo-roles.
import { readFileSync } from "node:fs";
let pass = 0, fail = 0;
const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("  ✗ " + name + (info !== undefined ? "  " + JSON.stringify(info) : "")); } };
const M = await import("../netlify/lib/media-roles.mjs");
const R = await import("../netlify/lib/site-render.mjs");
const E = await import("../netlify/lib/biz-email-shell.mjs");

const U = (n) => `https://x.supabase.co/storage/v1/object/public/client-media/c1/logo/${n}.png`;
const lib = [
  { path: "c1/logo/icon.png", url: U("icon"), category: "logo", w: 512, h: 512 },
  { path: "c1/logo/full.png", url: U("full"), category: "logo", w: 1200, h: 400 },
  { path: "c1/logo/white.png", url: U("white"), category: "logo", w: 1200, h: 400 },
  { path: "c1/photo/p.jpg", url: U("p"), category: "photo" },
];
const cl = { id: "c1", name: "Covet Detailing", mediaLibrary: lib, brandLogo: U("full"), brand: { logoUrl: U("full"), iconUrl: U("icon") } };

ok("each logo knows its job", M.logoRoleOf(cl, lib[1]) === "main" && M.logoRoleOf(cl, lib[0]) === "icon" && M.logoRoleOf(cl, lib[2]) === "other" && M.logoRoleOf(cl, lib[3]) === "");
ok("🔴 with nothing chosen, the newest logo that ISN'T the icon is the main one", M.logoEntryOf({ ...cl, brandLogo: "" }).url === U("full"));

let n = M.applyLogoRole(cl, "c1/logo/white.png", "main");
ok("picking a new main logo moves the website logo to it", n.brandLogo === U("white") && n.brand.logoUrl === U("white") && n.brand.iconUrl === U("icon"));
ok("and the old main becomes an other logo", M.logoRoleOf(n, lib[1]) === "other");
n = M.applyLogoRole(cl, "c1/logo/white.png", "icon");
ok("picking a new icon replaces the icon, the main logo stays", n.brand.iconUrl === U("white") && n.brandLogo === U("full"));
n = M.applyLogoRole(cl, "c1/logo/full.png", "icon");
ok("🔴 making the main logo the icon hands the main job to another logo, never to the icon", n.brand.iconUrl === U("full") && n.brandLogo === U("white"));
n = M.applyLogoRole(cl, "c1/logo/icon.png", "main");
ok("making the icon the main logo leaves no icon (never the same picture twice)", n.brandLogo === U("icon") && !n.brand.iconUrl);
n = M.applyLogoRole(cl, "c1/logo/icon.png", "other");
ok("the icon set to other: no icon, main unchanged", !n.brand.iconUrl && n.brandLogo === U("full"));
ok("a photo can't be given a logo job", !!M.applyLogoRole(cl, "c1/photo/p.jpg", "main").error);
ok("an unknown job is refused", !!M.applyLogoRole(cl, "c1/logo/icon.png", "banner").error);
ok("🔴 the record it was given is never changed", cl.brandLogo === U("full") && cl.brand.iconUrl === U("icon"));

// Switching a logo to Photo / Both keeps the jobs straight.
n = M.applyImageUse(cl, "c1/logo/icon.png", "photo");
ok("the icon turned into a photo stops being the icon", !n.brand.iconUrl && n.brandLogo === U("full"));
n = M.applyImageUse(cl, "c1/logo/icon.png", "both");
ok("🔴 the icon marked Both stays the icon, it doesn't take over the website logo", n.brand.iconUrl === U("icon") && n.brandLogo === U("full"));
n = M.applyImageUse(cl, "c1/logo/full.png", "photo");
ok("🔴 the main logo turned into a photo hands over to another logo, not the icon", n.brandLogo === U("white"));
ok("square pictures read as icons, wide ones don't", M.looksLikeIcon(lib[0]) && !M.looksLikeIcon(lib[1]) && !M.looksLikeIcon({}));

// Where each one shows.
const site = { ...cl, leadToken: "T", landingSlug: "covet", website: { published: true, content: { hero: { headline: "Covet" } } } };
const html = R.renderSite(site, "home", { base: "https://covet.example", theme: "aurora" });
ok("the website's browser tab shows the icon", html.includes(`<link rel="icon" href="${U("icon")}">`) && html.includes(`apple-touch-icon" href="${U("icon")}"`));
ok("no icon, no tab icon tag", !/rel="icon"/.test(R.renderSite({ ...site, brand: { logoUrl: U("full") } }, "home", { base: "https://covet.example", theme: "aurora" })));
const b = E.bizBrand({ ...cl, brandLogo: "", brand: { iconUrl: U("icon") }, mediaLibrary: [lib[0], lib[1]] });
ok("🔴 the email's full logo never falls back to the icon", b.logo !== U("icon"), b.logo);

const src = (f) => readFileSync(new URL(f, import.meta.url), "utf8");
const lp = src("../netlify/functions/landing.mjs");
ok("the landing page's browser tab shows the icon too", /<title>\$\{esc\(lp\.headline\)\} \| \$\{esc\(name\)\}<\/title>\$\{iconUrlOf\(cl\) \? `<link rel="icon"/.test(lp));
const md = src("../netlify/functions/media.mjs");
ok("the server has the pick-a-job action", /action === "logo-role"/.test(md) && /applyLogoRole\(data\.data/.test(md));
ok("🔴 uploading a square icon next to a full logo no longer replaces the full logo", /looksLikeIcon\(entry\) && !looksLikeIcon\(main\) && !iconUrlOf\(client\) \? "icon" : "main"/.test(md));
ok("deleting the icon clears it", /iconUrlOf\(nextData\) === gone\.url/.test(md));
const ui = src("../index.html");
ok("Assets shows Main logo / Icon / Other on each logo", /\["main","Main logo",/.test(ui) && /\["icon","Icon",/.test(ui) && /handleLogoRole\(m,v\)/.test(ui));
ok("the Brand kit's logo upload is always the main logo", /bkUpload\(client, file, "logo", \{ role:"main" \}\)/.test(ui));
ok("a cropped logo keeps its job", /osLogoRole\(client, media\)/.test(ui) && /lRole === "icon" \? \{ brand:/.test(ui));

// "Meet the doctor" only where a customer sees a doctor (Bryson, 2026-12-29). The old check read "Covet" as a vet.
{
  const i = ui.indexOf("const SE_DOCTOR_RE="), j = ui.indexOf("const seDraftOf=", i);
  const word = new Function(ui.slice(i, j) + "; return sePeopleWord;")();
  const w = (name, niche, people) => word({ name, niche, landingPage: { people: people || [] } });
  ok("🔴 a detailing business is never 'Meet the doctor' (Covet is not a vet)", w("Covet Detailing", "Auto Detailing") === "owner");
  ok("trades and others are 'Meet the owner'", ["Velvet Roofing|Roofing", "Calm Massage|Massage therapy", "Glow Med Spa|Med spa", "Medic Plumbing|"].every((x) => w(...x.split("|")) === "owner"));
  ok("chiropractors, dentists, vets, doctors' offices are 'Meet the doctor'", ["Springbok Wellness|Chiropractic", "Bright Smiles|Dentistry", "Paws Vet Clinic|Vet clinic", "Family Care|Family medicine"].every((x) => w(...x.split("|")) === "doctor"));
  ok("a person he typed as Dr. counts", w("Springbok Wellness", "Wellness", [{ name: "Dr. Brendon Gibb", role: "Owner" }]) === "doctor");
  ok("the landing page only offers 'Meet your doctor' where it fits", /\.\.\.\(sePeopleWord\(client\)==="doctor"\?\["Meet your doctor"\]:\[\]\)/.test(ui));
}

console.log(`${fail ? "✕" : "✓"} verify-logo-roles: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
