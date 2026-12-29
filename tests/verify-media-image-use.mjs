// Photo, logo, or both for any image (Bryson, 2026-11-30: "I also want an easy way to move images from regular images to
// logo and vise versa I also want the option to be able to use one image for both the logo and a regular image").
// Run: node tests/verify-media-image-use.mjs
import { readFileSync } from "node:fs";
let pass = 0; const fails = [];
const ok = (what, cond, detail = "") => { if (cond) pass++; else fails.push(`${what}${detail ? " — " + detail : ""}`); };
const src = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const M = await import("../netlify/lib/media-roles.mjs");
const { renderSite } = await import("../netlify/lib/site-render.mjs");
const { renderLandingPage } = await import("../netlify/functions/landing.mjs");
const { _internal } = await import("../netlify/functions/portal.mjs");
const PB = await import("../netlify/lib/portal-brand.mjs");

const U = "https://x.supabase.co/storage/v1/object/public/client-media/c1/";
const lib = () => [
  { path: "c1/photo/1-truck.jpg", url: U + "truck.jpg", category: "photo", label: "truck" },
  { path: "c1/logo/1-old.png", url: U + "old.png", category: "logo", label: "old logo" },
  { path: "c1/video/1-v.mp4", url: U + "v.mp4", category: "video", label: "v" },
];
const cl = () => ({ id: "c1", name: "Desert Gloss", brandLogo: U + "old.png", brand: { logoUrl: U + "old.png" }, mediaLibrary: lib() });

// 1. The switch itself.
const toLogo = M.applyImageUse(cl(), "c1/photo/1-truck.jpg", "logo");
ok("🔴 a photo moved to logo becomes THE logo everywhere", toLogo.mediaLibrary[0].category === "logo" && toLogo.brandLogo === U + "truck.jpg" && toLogo.brand.logoUrl === U + "truck.jpg" && M.logoEntryOf(toLogo).url === U + "truck.jpg");
ok("…and stops being a photo", !M.isPhotoImg(toLogo.mediaLibrary[0]));
const toPhoto = M.applyImageUse(cl(), "c1/logo/1-old.png", "photo");
ok("🔴 the logo moved to photo is a photo, and no page keeps pointing at it as the logo", toPhoto.mediaLibrary[1].category === "photo" && !toPhoto.brandLogo && !toPhoto.brand.logoUrl && !M.logoEntryOf(toPhoto));
const both = M.applyImageUse(cl(), "c1/photo/1-truck.jpg", "both");
ok("🔴 one image as BOTH: it is the logo and still a photo", M.isLogoImg(both.mediaLibrary[0]) && M.isPhotoImg(both.mediaLibrary[0]) && both.brandLogo === U + "truck.jpg" && M.imageUseOf(both.mediaLibrary[0]) === "both");
const back = M.applyImageUse(both, "c1/photo/1-truck.jpg", "photo");
ok("switching Both back to Photo hands the logo back to the other logo", !back.mediaLibrary[0].both && back.brandLogo === U + "old.png");
ok("the switch is refused for videos, unknown images and nonsense", !!M.applyImageUse(cl(), "c1/video/1-v.mp4", "logo").error && !!M.applyImageUse(cl(), "c1/nope.jpg", "logo").error && !!M.applyImageUse(cl(), "c1/photo/1-truck.jpg", "banner").error);
ok("nothing else in the library changes", JSON.stringify(both.mediaLibrary.slice(1)) === JSON.stringify(lib().slice(1)));

// 2. The server action: only this client's own images, and deleting the logo can't leave a dead link.
const MS = src("netlify/functions/media.mjs");
ok("🔴 the switch only runs after the 'is this file theirs' check", MS.indexOf("if (!path.startsWith(`${data.id}/`) && !fromTheirDemo)") < MS.indexOf('if (action === "use")') && /const MEDIA_ACTIONS = \[[^\]]*"use"/.test(MS));
ok("it answers with where the logo now points, so the OS can't save over it", /return json\(\{ ok: true, mediaLibrary: next\.mediaLibrary, brandLogo: next\.brandLogo \|\| "", brand: next\.brand \|\| \{\}, landingLogo: \(next\.landingPage \|\| \{\}\)\.logo \|\| "" \}/.test(MS));
ok("deleting the logo hands the job to the next logo", /if \(gone && gone\.url && client\.brandLogo === gone\.url\) nextData = dropLogo\(nextData, gone\.url\);/.test(MS));
ok("🔴 the portal preview can't switch anything (every POST refused there)", /if\(BL_PREVIEW\)\{var _blFetch=window\.fetch;window\.fetch=function\(u,o\)\{var m=\(\(o&&o\.method\)\|\|'GET'\)\.toUpperCase\(\);if\(m==='GET'/.test(src("netlify/functions/portal.mjs")));

// 3. What the visitor sees.
const site = (c, page = "home") => renderSite(c, page, { base: "https://boldlinemedia.netlify.app/site/x", theme: "aurora" });
const sBoth = site(both);
ok("🔴 website: a Both image is the header logo AND in the photos", /<img[^>]+truck\.jpg[^>]*>/.test(sBoth) && (sBoth.match(/truck\.jpg/g) || []).length >= 2 && !/old\.png/.test(sBoth.split("</header>")[0]), String((sBoth.match(/truck\.jpg/g) || []).length));
const sLogo = site(toLogo);
ok("website: a photo moved to logo leaves the photos", (sLogo.match(/truck\.jpg/g) || []).length <= 2);
const lp = (c) => renderLandingPage({ ...c, leadToken: "lt", landingSlug: "dg", niche: "Auto Detailing", landingPage: { headline: "Shine", layout: "split" } });
ok("🔴 landing page: a Both image is the logo and can be the hero", /truck\.jpg/.test(lp(both)) && !/old\.png/.test(lp(both).split("</header>")[0].split("<nav")[0] || ""));
ok("landing page: a logo moved to photo is no longer used as the logo", !/old\.png/.test(lp(toPhoto).slice(0, lp(toPhoto).indexOf("<h1"))));

// 4. The portal: a picker on every photo and logo, nothing on video.
const html = _internal.makePortalHTML({ ...both, packageId: "g-growth", portalToken: "t", stage: "onboarding" }, _internal.findPkg("g-growth"));
const rows = html.match(/<div class="media-item"[\s\S]*?<\/div>/g) || [];
ok("🔴 the portal shows Photo / Logo / Both on each image, set to what it is now", rows.length === 3 && /data-was="both"[^>]*>[\s\S]*<option value="both" selected>Logo and photo<\/option>/.test(rows[0]) && /<option value="photo:results">Results<\/option>/.test(rows[0]) && /data-was="logo"/.test(rows[1]));
ok("…and not on a video", !/media-use/.test(rows[2]) && /media-cat">video</.test(rows[2]));
ok("a change saves at once and reverts if it can't", /function mediaUse\(sel\)\{[\s\S]*?action=use[\s\S]*?sel\.value=was/.test(html));
ok("a freshly uploaded photo or logo gets the same picker", /if\(category==='photo'\|\|category==='logo'\)\{var cur=category==='photo'\?'photo:'\+subject:'logo';catSpan=document\.createElement\('select'\)/.test(html));
ok("the brand kit logo shows the chosen logo, and points the way", /src="[^"]*truck\.jpg"/.test(PB.brandKitCardHTML(both)) && /switch it to Logo, or Both/.test(PB.brandKitCardHTML(both)));
const words = (html.match(/Saved\. That image[^']*'/g) || []).join(" ");
ok("no dashes or emojis in what the client reads", words.length > 20 && !/[—–]/.test(words) && !/[\u{1F300}-\u{1FAFF}]/u.test(words));

// 5. The OS.
const S = src("index.html");
ok("🔴 the OS gallery has the same three buttons, on photos and logos only", /\{\(m\.category==="photo"\|\|m\.category==="logo"\)&&\(\s*<div role="group" aria-label="Use this image as"/.test(S) && /\[\["photo","Photo"\],\["logo","Logo"\],\["both","Both"\]\]/.test(S));
ok("🔴 the OS takes the server's logo back after a switch, so its next save can't undo it", /const handleMediaUse = async[\s\S]{0,700}onUpdate\(osTakeLogo\(client,/.test(S) && /if \(d\.brand\) \{ if \(d\.brandLogo\) next\.brandLogo = d\.brandLogo; else delete next\.brandLogo; \}/.test(S));
ok("cropping a Both image keeps it Both, and the logo follows the crop", /media\.both \? \{ \.\.\.x, both: true \}/.test(S) && /\{ brandLogo: fresh\.url, brand: \{ \.\.\.\(client\.brand \|\| \{\}\), logoUrl: fresh\.url \} \}/.test(S));
// Every reader asks the shared question, never the raw category.
for (const f of ["netlify/lib/site-render.mjs", "netlify/functions/landing.mjs", "netlify/lib/portal-brand.mjs", "netlify/lib/website-needs.mjs", "netlify/functions/site-ai-background.mjs"])
  ok(`${f} reads logos and photos the shared way`, !/category === "(logo|photo)"/.test(src(f)));

if (fails.length) { console.log(`✕ ${fails.length} failed, ${pass} passed`); fails.forEach((f) => console.log("  ✕ " + f)); process.exit(1); }
console.log(`✓ verify-media-image-use: ${pass} checks passed`);
