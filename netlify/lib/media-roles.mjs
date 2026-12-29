// What each file in a client's media library is FOR, and which ones an ad may use.
//
// Bryson, 2026-09-04:
//   *"the image i select to use as a background image also got saved into the assets tab to
//    be used for ads which i dont want only the finalized image or images should be saved"*
//   *"i dont want the current ad we have running for leads to use the storm related images I
//    want them using the your leads arent sold to other roofers images"*
//
// ─────────────────────────────────────────────────────────────────────────────
// 🔴 PROBLEM ONE: THE RAW BACKGROUND HAD TO BE SAVED, AND THEN BEHAVED LIKE A FINISHED AD.
//
// Picking a stock photo as the background for a creative COPIES it into the library, and that
// copy is not optional: the creative is drawn on a canvas and read back with `toBlob()`, and
// drawing an image from another origin taints the canvas so the read throws. The preview
// looks perfect and the download fails. Copying it makes it same-origin and fixes that.
//
// But it was copied in as `category: "photo"`, the same category an uploaded picture gets, so
// a bare stock photo with no words on it became a candidate for the ad itself and appeared in
// the Assets tab as though he had chosen it. It is raw material, not a deliverable. It is now
// saved as `source`: still stored, still usable by the canvas, never offered as an ad.
//
// 🔴 PROBLEM TWO: "NEWEST WINS" IS NOT "THE ONE I PICKED".
//
// The launch card took the newest `ad-creative` in the library. The Creative Studio saves the
// SAME design at four placement sizes in one press, so a set is four files. Make a second
// angle later and the newest four are the new angle, and the running ad silently switches to
// whatever was made most recently. That is exactly the storm-vs-leads complaint: two angles in
// one library, and the ad follows the clock rather than the choice.
//
// So each save now stamps a `group`, and an ad uses ONE group. Files in a group are the same
// picture at different sizes, which is precisely what he asked for: "the one I selected and
// the ones that look exactly like it just at different sizes".

// Anything an ad may be built from. `source` is deliberately absent.
export const AD_CATEGORIES = ["ad-creative"];

// Files that are raw material rather than something he made. Hidden from the Assets gallery
// and never offered to an ad, but kept, because the canvas needs a same-origin copy.
export const isSourceOnly = (m) => String((m || {}).category || "") === "source";

// Every category the library accepts. Anything else is rejected rather than stored under a
// name nothing filters on, which is how the background ended up looking like a deliverable.
export const MEDIA_CATEGORIES = ["ad-creative", "photo", "logo", "video", "source"];
export const isKnownCategory = (c) => MEDIA_CATEGORIES.includes(String(c || ""));

// 🔴 THE ONE LIST EVERY AD PICKER MUST USE. Three places chose images independently before
// this (the Meta launch card, the creative swap on a live ad, and the launch card's hint),
// and a fix applied to one of them would have left the others picking a stock photo.
export const adImages = (client) =>
  ((client || {}).mediaLibrary || []).filter((m) =>
    m && m.url && !isSourceOnly(m) && String(m.category || "") !== "video");

// Which set a file belongs to. The Creative Studio stamps this on every size it writes in one
// press. Older files predate it and fall back to their own path, so each is its own group of
// one rather than silently joining somebody else's set.
export const groupOf = (m) => String((m || {}).group || "") || `single:${(m || {}).path || (m || {}).url || ""}`;

// The library in group order, newest group first, with the files inside a group kept together.
// Returns [{ key, label, at, items }].
export function creativeGroups(client) {
  const imgs = adImages(client).filter((m) => String(m.category || "") === "ad-creative");
  const byKey = new Map();
  for (const m of imgs) {
    const k = groupOf(m);
    if (!byKey.has(k)) byKey.set(k, { key: k, label: "", at: "", items: [] });
    const g = byKey.get(k);
    g.items.push(m);
    // The newest timestamp in the set stands for the set, so a group sorts where its most
    // recent file would have.
    const at = String(m.uploadedAt || "");
    if (at > g.at) g.at = at;
    if (!g.label) g.label = String(m.groupLabel || "").trim();
  }
  const out = [...byKey.values()];
  for (const g of out) {
    // 🔴 A SET WITH NO NAME IS A ROW OF IDENTICAL TIMESTAMPS he cannot choose between, which
    // is the whole problem restated. Fall back to the design's own name from the filename,
    // which the studio has always written as `ad-<angle>-<w>x<h>-<stamp>.jpg`.
    if (!g.label) {
      const first = g.items[0] || {};
      const m = /^ad-(.+?)-\d+x\d+-\d+/.exec(String(first.label || ""));
      g.label = m ? m[1].replace(/[-_]+/g, " ") : (first.label || "Saved creative");
    }
    g.items.sort((a, b) => (Number(b.w || 0) * Number(b.h || 0)) - (Number(a.w || 0) * Number(a.h || 0)));
  }
  out.sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
  return out;
}

// The images an ad should actually use: the chosen set if it still exists, otherwise the
// newest set, otherwise anything usable.
//
// 🔴 THE FALLBACK MATTERS AS MUCH AS THE CHOICE. A campaign pinned to a set he later deleted
// must not stop having an image, and it must not silently keep pointing at a file that is
// gone. It falls back to the newest set and the caller can say so.
export function adImagesFor(client, groupKey) {
  const groups = creativeGroups(client);
  if (!groups.length) return { images: adImages(client), group: null, fellBack: false };
  const wanted = groupKey ? groups.find((g) => g.key === groupKey) : null;
  const g = wanted || groups[0];
  return { images: g.items, group: g, fellBack: !!groupKey && !wanted };
}

// ─── LOGO, PHOTO, OR BOTH ─────────────────────────────────────────────────────
//
// Bryson, 2026-11-30: "I also want an easy way to move images from regular images to logo and vise versa I also
// want the option to be able to use one image for both the logo and a regular image". KB media-image-use.
//
// An image keeps its `category` ("photo" or "logo"); `both: true` means it also counts as the other one. Every
// reader asks these two questions instead of comparing the category itself, so a "both" image is a photo on the
// website gallery AND the logo in the header. THE logo is the one the record points at (`brandLogo`, set when a
// logo is uploaded or chosen), falling back to the newest logo in the library.
export const IMAGE_USES = ["photo", "logo", "both"];
const catOf = (m) => String((m || {}).category || "");
export const isLogoImg = (m) => !!m && (catOf(m) === "logo" || (catOf(m) === "photo" && !!m.both));
export const isPhotoImg = (m) => !!m && (catOf(m) === "photo" || (catOf(m) === "logo" && !!m.both));
export const imageUseOf = (m) => (catOf(m) !== "photo" && catOf(m) !== "logo") ? "" : m.both ? "both" : catOf(m);
export function logoEntryOf(cl) {
  const logos = ((cl && cl.mediaLibrary) || []).filter((m) => isLogoImg(m) && m.url);
  const icon = iconUrlOf(cl);
  // With nothing chosen, the newest logo that is not the icon: the icon is never promoted to main by accident.
  return logos.find((m) => cl.brandLogo && m.url === cl.brandLogo) || logos.find((m) => m.url !== icon) || logos[0] || null;
}

// ─── MAIN LOGO, ICON LOGO, OTHER LOGOS ────────────────────────────────────────
//
// Bryson, 2026-12-29: "in assets i need a way to select primary logo and secondary logo. I also need the os to be able to
// distinguish between a main logo and other logos used for other things ... i have a big logo that says the full name and
// everything and then also other logos that are just the icon". KB logo-roles.
//   main   THE logo (brandLogo): website and landing page headers, the pay page, the full logo in emails.
//   icon   the small logo (brand.iconUrl, the same one the email setting uses, KB email-logo-icon): the browser tab icon
//          on the website and landing page, and the top of customer emails.
//   other  kept in the library for him, used automatically nowhere.
export const LOGO_ROLES = ["main", "icon", "other"];
export const iconUrlOf = (cl) => { const u = String(((cl && cl.brand) || {}).iconUrl || ""); return /^https:\/\//i.test(u) ? u : ""; };
export function logoRoleOf(cl, m) {
  if (!isLogoImg(m) || !m.url) return "";
  if (iconUrlOf(cl) === m.url) return "icon";
  // The logo the pages actually show (the landing page's own field first, as logoSourceOf reads it).
  const shown = String(((cl && cl.landingPage) || {}).logo || (cl && cl.brandLogo) || "");
  if (shown && (cl.mediaLibrary || []).some((x) => x && x.url === shown && isLogoImg(x))) return m.url === shown ? "main" : "other";
  const main = logoEntryOf(cl);
  return main && main.url === m.url ? "main" : "other";
}
// Square-ish, like an app icon or a badge, rather than a wide logo with the full name in it.
export const looksLikeIcon = (m) => { const w = Number(m && m.w), h = Number(m && m.h); return w > 0 && h > 0 && w / h >= 0.75 && w / h <= 1.33; };
const withIcon = (c, url) => { const brand = { ...(c.brand || {}) }; if (url) brand.iconUrl = url; else delete brand.iconUrl; return { ...c, brand }; };
// Give one logo a job. Returns the next record, or { error }.
export function applyLogoRole(cl, path, role) {
  const c = cl || {};
  if (!LOGO_ROLES.includes(role)) return { error: "Pick main logo, icon or other." };
  let m = (c.mediaLibrary || []).find((x) => x && x.path === path);
  if (!m || !m.url || !imageUseOf(m)) return { error: "That image could not be found." };
  let next = c;
  // A picture still filed as a photo can be picked straight in (Bryson picks his logo from Assets): it becomes a logo.
  if (!isLogoImg(m)) { const lm = { ...m, category: "logo" }; delete lm.subject; delete lm.both;
    next = { ...c, mediaLibrary: (c.mediaLibrary || []).map((x) => (x === m ? lm : x)) }; m = lm; }
  const wasIcon = iconUrlOf(c) === m.url, wasMain = logoRoleOf(c, m) === "main";
  if (role === "main") { if (wasIcon) next = withIcon(next, ""); return pointLogoAt(next, m.url); }
  if (role === "icon") { next = withIcon(next, m.url); return wasMain ? dropLogo(next, m.url) : next; }
  if (wasIcon) next = withIcon(next, "");
  return wasMain ? dropLogo(next, m.url) : next;
}

// Change what one image is used for. Returns the next record, or { error }.
export function applyImageUse(cl, path, use, subject) {
  const c = cl || {};
  if (!IMAGE_USES.includes(use)) return { error: "Pick photo, logo, or both." };
  const lib = c.mediaLibrary || [];
  const cur = lib.find((m) => m && m.path === path);
  if (!cur || !imageUseOf(cur)) return { error: "That image could not be found." };
  const nextEntry = { ...cur, category: use === "both" ? (catOf(cur) || "photo") : use };
  if (use === "both") nextEntry.both = true; else delete nextEntry.both;
  // What the photo shows (KB photo-subjects). Only a real subject is kept; a logo-only image has none.
  if (use === "logo") delete nextEntry.subject;
  else if (subject !== undefined) { if (SUBJECT_KEYS.includes(subject)) nextEntry.subject = subject; else delete nextEntry.subject; }
  let next = { ...c, mediaLibrary: lib.map((m) => (m === cur ? nextEntry : m)) };
  // An image that stops being a logo stops being the icon too.
  if (use === "photo" && iconUrlOf(c) === cur.url) next = withIcon(next, "");
  // Marking the icon as Both keeps it the icon; anything else marked a logo becomes the main logo, as before.
  if (use !== "photo") return iconUrlOf(c) === cur.url ? next : pointLogoAt(next, nextEntry.url);
  return c.brandLogo === cur.url ? dropLogo(next, cur.url) : next;
}

// The chosen image becomes THE logo everywhere one is read (website, landing page, emails, portal).
// 🔴 The landing page's own logo field WINS over brandLogo on both page types (logoSourceOf), so a logo set there once
// (often copied from their old website) made every later "Main logo" choice invisible (Bryson, 2026-12-29: "under assets
// it doesnt let me change the main logo"). Choosing a main logo now moves that field too. KB logo-roles.
export const pointLogoAt = (c, url) => ({ ...c, brandLogo: url, brand: { ...(c.brand || {}), logoUrl: url },
  ...(c.landingPage && c.landingPage.logo ? { landingPage: { ...c.landingPage, logo: url } } : {}) });
// An image that WAS the logo stops being one: the next logo in the library takes over, or there is none.
export function dropLogo(c, url) {
  const cands = (c.mediaLibrary || []).filter((m) => isLogoImg(m) && m.url && m.url !== url && m.url !== iconUrlOf(c));
  // A wide logo with the name in it before a square icon-looking one (KB logo-roles).
  const nextLogo = cands.find((m) => !looksLikeIcon(m)) || cands[0];
  if (nextLogo) return pointLogoAt(c, nextLogo.url);
  const out = { ...c }; delete out.brandLogo;
  if (out.landingPage && out.landingPage.logo === url) { out.landingPage = { ...out.landingPage }; delete out.landingPage.logo; }
  if (out.brand && out.brand.logoUrl === url) { out.brand = { ...out.brand }; delete out.brand.logoUrl; }
  return out;
}

// ─── WHAT A PHOTO SHOWS ───────────────────────────────────────────────────────
//
// Bryson, 2026-12-01: "I need a section for me and for clients in their client portal to add picture in categories such
// as owner/employee images, results, customers/clients, building/tools" and "For springbok wellness they added pictures
// of their clinic but it's being shown as results on the landing page". A photo's `subject` says what it shows, so the
// landing page's "See the results" gallery only takes results (or photos nobody has sorted yet, as before), and photos
// of the team, customers or the building get a section of their own; the website's About page leads with them. KB
// photo-subjects.
export const PHOTO_SUBJECTS = [["results", "Results or our work"], ["team", "Owner and team"], ["customers", "Customers and clients"], ["place", "Building, office or tools"]];
export const SUBJECT_KEYS = PHOTO_SUBJECTS.map(([k]) => k);
export const subjectOf = (m) => (m && SUBJECT_KEYS.includes(m.subject) ? m.subject : "");
// The results gallery: photos marked results, plus unsorted ones (so nothing already live disappears).
export const isResultsPhoto = (m) => isPhotoImg(m) && (subjectOf(m) === "results" || !subjectOf(m));
