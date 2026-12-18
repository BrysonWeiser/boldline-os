// The client portal shows how to take good photos, right where they upload them (Bryson, 2026-12-17, after AI photo
// touch-ups were parked: better photos from the client beat any editing). KB portal-photo-tips, ai-photo-editing.
import { readFileSync } from "node:fs";
const { _internal: I, PHOTO_TIPS } = await import("../netlify/functions/portal.mjs");
let pass = 0, fail = 0;
const ok = (n, c, why = "") => { if (c) pass++; else { fail++; console.log("  FAIL ", n, why ? `(${why})` : ""); } };
const all = [...PHOTO_TIPS.before, ...PHOTO_TIPS.shots, PHOTO_TIPS.after].join(" ");
ok("🔴 client facing: no dashes between words, no emojis", !/[—–]| - /.test(all) && !/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(all));
ok("the list he approved: light, clear clutter, sideways, no zoom, no filters; 6 shots; consent", PHOTO_TIPS.before.length === 5 && PHOTO_TIPS.shots.length === 6 && /agreed in writing/.test(PHOTO_TIPS.after));
for (const c of [{ name: "Springbok", packageId: "google-growth", portalToken: "t" }, { name: "Site Only", websiteOnly: true, portalToken: "t" }]) {
  const h = I.makePortalHTML(c, I.findPkg(c.packageId));
  const card = h.indexOf("Your Photos &amp; Video"), tips = h.indexOf("How to take great photos");
  ok(`${c.name}: the tips sit inside "Your Photos & Video", before the upload`, card > 0 && tips > card && tips - card < 2500 && h.indexOf("id=\"media-file\"", card) > tips, `${card} ${tips}`);
  ok(`${c.name}: folded away until they open it`, /<details class="ptips"/.test(h));
}
console.log(`verify-portal-photo-tips: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
