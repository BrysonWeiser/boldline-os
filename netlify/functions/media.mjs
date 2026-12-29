import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "../lib/report-shared.mjs";
import { gbpReady, loadConn, accessToken, addPhoto, photoAllowed, PHOTO_CATS } from "../lib/gbp.mjs";
import { dispatchAlert } from "../lib/alerts-shared.mjs";
import { applyImageUse, applyLogoRole, dropLogo, iconUrlOf, looksLikeIcon, logoEntryOf, pointLogoAt, SUBJECT_KEYS } from "../lib/media-roles.mjs";
import { applyLogoClean } from "../lib/logo-cutout.mjs";

const BUCKET = "client-media";

const MEDIA_ACTIONS = ["sign", "confirm", "delete", "google", "logoclean", "use", "logo-role"];
const json = (body, status) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

const sanitizeFilename = (name) => String(name || "file").replace(/[^a-zA-Z0-9._-]/g, "_").slice(-120);

export default async (req) => {
  if (req.method !== "POST") return json({ ok: false, error: "Method not allowed" }, 405);

  const url = new URL(req.url);
  const token = url.searchParams.get("token");
  const action = url.searchParams.get("action");
  if (!token) return json({ ok: false, error: "Missing token" }, 400);
  // 🔴 Every action handled below must be on this list. "logo-role" was missing, so every Main logo / Icon / Other press
  // answered "Invalid action" (Bryson, 2026-12-29). verify-logo-roles checks each handled action is listed here.
  if (!MEDIA_ACTIONS.includes(action)) return json({ ok: false, error: "Invalid action" }, 400);

  let body;
  try {
    body = JSON.parse(await req.text() || "{}");
  } catch {
    return json({ ok: false, error: "Invalid JSON" }, 400);
  }

  const supabaseAdmin = createClient(SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
  const { data, error } = await supabaseAdmin.from("clients").select("id, data").eq("data->>portalToken", token).maybeSingle();
  if (error) {
    console.error("Media lookup failed:", error);
    return json({ ok: false, error: "lookup failed" }, 500);
  }
  if (!data) return json({ ok: false, error: "Invalid token" }, 404);

  const category = String(body.category || "photo").slice(0, 30);

  if (action === "sign") {
    const filename = sanitizeFilename(body.filename);
    const path = `${data.id}/${category}/${Date.now()}-${filename}`;

    await supabaseAdmin.storage.createBucket(BUCKET, { public: true }).catch(() => {});

    const { data: signed, error: signError } = await supabaseAdmin.storage.from(BUCKET).createSignedUploadUrl(path);
    if (signError) {
      console.error("Media sign failed:", signError);
      return json({ ok: false, error: "sign failed" }, 500);
    }
    return json({ ok: true, signedUrl: signed.signedUrl, path }, 200);
  }

  // ── A LOGO WITHOUT ITS BOX (Bryson, 2026-12-07; KB logo-cutout). The browser cleaned one of THIS client's current
  // logos and uploaded the see-through copy to their logo-clean folder (or found nothing to clean); this records it
  // against the original address. Bryson's "Keep its background" switch lands here too. The upload itself is never
  // touched. A preview can't reach it: the portal preview refuses every POST and pages never call it while rendering.
  if (action === "logoclean") {
    const pubUrl = (p) => supabaseAdmin.storage.from(BUCKET).getPublicUrl(p).data.publicUrl;
    const { data: fresh } = await supabaseAdmin.from("clients").select("data").eq("id", data.id).maybeSingle();
    const r = applyLogoClean((fresh && fresh.data) || data.data || {}, data.id, body, pubUrl);
    if (r.error) return json({ ok: false, error: r.error }, 400);
    const { error: lcErr } = await supabaseAdmin.from("clients").update({ data: r.next, updated_at: new Date().toISOString() }).eq("id", data.id);
    if (lcErr) { console.error("Logo clean save failed:", lcErr); return json({ ok: false, error: "save failed" }, 500); }
    if (r.dropped) await supabaseAdmin.storage.from(BUCKET).remove([r.dropped]).catch(() => {});
    return json({ ok: true, logoClean: r.next.logoClean }, 200);
  }

  // "confirm" and "delete" both operate on a path scoped to this client
  const path = String(body.path || "");
  // A photo that came with their demo (KB demo-sites, "their own photos") lives under demo/, not their folder. It is
  // theirs to remove only when it is in THEIR library, so no path elsewhere can be named.
  const fromTheirDemo = path.startsWith("demo/") && !path.includes("..") && ((data.data && data.data.mediaLibrary) || []).some((m) => m && m.path === path);
  if (!path.startsWith(`${data.id}/`) && !fromTheirDemo) return json({ ok: false, error: "Invalid path" }, 400);

  // ── 🔴 A CLIENT PUTS ONE OF THEIR OWN PHOTOS ON THEIR GOOGLE PROFILE (Bryson, 2026-11-25: "make sure it works for clients
  // too so if they want to add a photo to their google profile they can through our bot/system"). Only a photo already in
  // THEIR library, only when their profile is linked in the OS, ten a day at most, and Bryson is told each time.
  // The portal preview can never reach this: its fetch wrapper refuses every POST (KB preview-safety). KB google-listing.
  if (action === "google") {
    const cl = data.data || {};
    const entry = (cl.mediaLibrary || []).find((m) => m && m.path === path);
    if (!entry) return json({ ok: false, error: "That photo isn't in your library." }, 400);
    if (!cl.gbp || !cl.gbp.location) return json({ ok: false, error: "Your Google profile isn't connected with us yet. Ask us and we'll set it up." }, 400);
    if (!photoAllowed(cl, entry.url)) return json({ ok: false, error: "Google takes JPG or PNG photos. Upload it as one of those and try again." }, 400);
    if ((cl.gbpLog || []).some((x) => x && x.type === "photo" && x.url === entry.url)) return json({ ok: true, already: true });
    const today = (cl.gbpLog || []).filter((x) => x && x.type === "photo" && x.by === "client" && Date.now() - Date.parse(x.at || 0) < 864e5).length;
    if (today >= 10) return json({ ok: false, error: "That's ten photos today. Add more tomorrow." }, 429);
    if (!gbpReady()) return json({ ok: false, error: "Google isn't switched on for us yet. Try again later." }, 503);
    if (!(await loadConn(supabaseAdmin))) return json({ ok: false, error: "Our Google connection needs a quick fix. We've been told." }, 503);
    const category = /logo/i.test(String(entry.category || "")) ? "LOGO" : "ADDITIONAL";
    try { await addPhoto(await accessToken(supabaseAdmin), cl.gbp, { url: entry.url, category }); }
    catch (e) { console.error("media google:", e.message); return json({ ok: false, error: "Google didn't take that photo. Try a different one, or ask us." }, 502); }
    const at = new Date().toISOString();
    const { data: fresh } = await supabaseAdmin.from("clients").select("data").eq("id", data.id).maybeSingle();
    const d = (fresh && fresh.data) || cl;
    const phxDate = new Date(at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/Phoenix" });
    await supabaseAdmin.from("clients").update({ data: { ...d,
      gbpLog: [{ type: "photo", url: entry.url, category, at, by: "client" }, ...(d.gbpLog || [])].slice(0, 100),
      commLog: [{ date: phxDate, note: `${d.name} added a photo (${PHOTO_CATS[category]}) to their Google profile from their portal.`, cat: "update", ts: Date.now() }, ...(d.commLog || [])].slice(0, 200) },
      updated_at: at }).eq("id", data.id);
    try { await dispatchAlert({ severity: "blue", title: `${d.name} added a photo to their Google profile`, body: `${d.name} sent "${entry.label || "a photo"}" to their Google profile from their portal. It shows on Google within about a day.\n\n${entry.url}` }); } catch (e) {}
    return json({ ok: true }, 200);
  }

  // ── Photo, logo, or both (Bryson, 2026-11-30: "an easy way to move images from regular images to logo and vise versa
  // ... use one image for both"). Only an image already in THIS client's library; nothing is uploaded or removed, and
  // an image made the logo becomes THE logo everywhere. The portal preview can't reach it (every POST refused). KB
  // media-image-use.
  if (action === "use") {
    const next = applyImageUse(data.data || {}, path, String(body.use || ""), body.subject === undefined ? undefined : String(body.subject || ""));
    if (next.error) return json({ ok: false, error: next.error }, 400);
    const { error: useErr } = await supabaseAdmin.from("clients").update({ data: next, updated_at: new Date().toISOString() }).eq("id", data.id);
    if (useErr) { console.error("Media use save failed:", useErr); return json({ ok: false, error: "save failed" }, 500); }
    return json({ ok: true, mediaLibrary: next.mediaLibrary, brandLogo: next.brandLogo || "", brand: next.brand || {}, landingLogo: (next.landingPage || {}).logo || "" }, 200);
  }

  // Main logo, icon logo or other (KB logo-roles).
  if (action === "logo-role") {
    const next = applyLogoRole(data.data || {}, path, String(body.role || ""));
    if (next.error) return json({ ok: false, error: next.error }, 400);
    const { error: roleErr } = await supabaseAdmin.from("clients").update({ data: next, updated_at: new Date().toISOString() }).eq("id", data.id);
    if (roleErr) { console.error("Media logo-role save failed:", roleErr); return json({ ok: false, error: "save failed" }, 500); }
    return json({ ok: true, mediaLibrary: next.mediaLibrary, brandLogo: next.brandLogo || "", brand: next.brand || {}, landingLogo: (next.landingPage || {}).logo || "" }, 200);
  }

  if (action === "delete") {
    const { error: removeError } = await supabaseAdmin.storage.from(BUCKET).remove([path]);
    if (removeError) console.error("Media storage remove failed (entry still unlinked):", removeError);
    const client = data.data;
    const gone = (client.mediaLibrary || []).find((m) => m && m.path === path);
    let nextData = { ...client, mediaLibrary: (client.mediaLibrary || []).filter((m) => m.path !== path) };
    // Deleting the logo hands the job to the next logo, or leaves none, never a link to a file that no longer exists.
    if (gone && gone.url && client.brandLogo === gone.url) nextData = dropLogo(nextData, gone.url);
    if (gone && gone.url && iconUrlOf(nextData) === gone.url) { nextData = { ...nextData, brand: { ...(nextData.brand || {}) } }; delete nextData.brand.iconUrl; }
    const { error: updateError } = await supabaseAdmin.from("clients").update({ data: nextData, updated_at: new Date().toISOString() }).eq("id", data.id);
    if (updateError) {
      console.error("Media delete save failed:", updateError);
      return json({ ok: false, error: "save failed" }, 500);
    }
    return json({ ok: true, mediaLibrary: nextData.mediaLibrary, brandLogo: nextData.brandLogo || "", brand: nextData.brand || {}, landingLogo: (nextData.landingPage || {}).logo || "" }, 200);
  }

  const { data: pub } = supabaseAdmin.storage.from(BUCKET).getPublicUrl(path);
  const entry = {
    url: pub.publicUrl,
    path,
    category,
    label: String(body.label || "file").slice(0, 200),
    uploadedAt: new Date().toISOString(),
    // 🔴 WHICH SET THIS FILE BELONGS TO. The Creative Studio saves one design at four
    // placement sizes in a single press, and without this the only thing an ad could say was
    // "newest", so a second angle made later silently took over a running ad. Optional: an
    // uploaded photo has no set and simply omits it.
    ...(body.group ? { group: String(body.group).slice(0, 120) } : {}),
    ...(body.groupLabel ? { groupLabel: String(body.groupLabel).slice(0, 120) } : {}),
    // The pixel size, so the sizes in a set can be ordered without parsing the filename.
    ...(Number(body.w) > 0 ? { w: Number(body.w) } : {}),
    ...(Number(body.h) > 0 ? { h: Number(body.h) } : {}),
    // What the photo shows, picked when it was uploaded (KB photo-subjects).
    ...(category === "photo" && SUBJECT_KEYS.includes(String(body.subject || "")) ? { subject: String(body.subject) } : {}),
  };

  const client = data.data;
  const nextData = { ...client, mediaLibrary: [entry, ...(client.mediaLibrary || [])] };
  // A logo becomes THE logo everywhere one is read (website, landing page, emails), the same as the OS Brand kit does.
  // 🔴 TELLING THE MAIN LOGO FROM THE ICON (KB logo-roles). Every logo upload used to become the main logo, so uploading
  // the small icon replaced the full logo on the website. Now: a role picked in the OS wins; otherwise a square image
  // uploaded next to an existing main logo becomes the icon (when there isn't one), and anything else is the main logo.
  if (category === "logo" && /^image\//.test(String(body.contentType || "image/")) ) {
    const main = logoEntryOf(client), role = ["main", "icon", "other"].includes(body.role) ? body.role
      : main && looksLikeIcon(entry) && !looksLikeIcon(main) && !iconUrlOf(client) ? "icon" : "main";
    if (role === "main") { nextData.brandLogo = entry.url; nextData.brand = { ...(client.brand || {}), logoUrl: entry.url }; if (client.landingPage && client.landingPage.logo) nextData.landingPage = pointLogoAt(client, entry.url).landingPage; }
    if (role === "icon") nextData.brand = { ...(client.brand || {}), iconUrl: entry.url };
  }
  const { error: updateError } = await supabaseAdmin.from("clients").update({ data: nextData, updated_at: new Date().toISOString() }).eq("id", data.id);
  if (updateError) {
    console.error("Media save failed:", updateError);
    return json({ ok: false, error: "save failed" }, 500);
  }

  return json({ ok: true, mediaLibrary: nextData.mediaLibrary, brandLogo: nextData.brandLogo || "", brand: nextData.brand || {}, landingLogo: (nextData.landingPage || {}).logo || "" }, 200);
};
