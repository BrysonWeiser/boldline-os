// One website AI request, prepared the same way whoever answers it (KB site-custom-build and site-claude).
// Two answerers share this: the paid robot (netlify/functions/site-ai-background.mjs) and Claude working from his plan
// (netlify/functions/site-claude.mjs, Bryson 2027-01-01: "lets make it only you. i dont want to spend more money").
// Everything here used to live inside the robot; it moved, unchanged, so both see the same draft, photos, pictures,
// conversation and rules, and both hand back an answer the OS already knows how to show.
import { isPhotoImg } from "./media-roles.mjs";
import { isOwned } from "./owned.mjs";
import { termsOf, extraPageAllowance } from "./website-deal.mjs";
import { homeLayout, renderSite } from "./site-render.mjs";
import { designStructure } from "./site-design.mjs";
import { bookingOn } from "./booking.mjs";
import { siteHost } from "./site-likes.mjs";
import { humanize, humanizeDeep } from "./humanize.mjs";

export const OWNER_FILES = "owner-files";         // the business's private file store (BUCKET in owner-files.mjs)
export const LIKE_PICS = 24, BOOK_PICS = 8, OWN_PICS = 16;
export const MAX_TURNS = 16, TURN_CHARS = 6000;

// His own businesses, and clients on the Signature website (the premium tier the AI editor is part of).
export const siteAiAllowed = (cl) => isOwned(cl) || termsOf(cl).tier === "signature";

export async function writeJob(db, clientId, job) {
  const { data: row } = await db.from("clients").select("data").eq("id", clientId).maybeSingle();
  if (!row || !row.data) return;
  const { error } = await db.from("clients").update({ data: { ...row.data, siteAiJob: job }, updated_at: new Date().toISOString() }).eq("id", clientId);
  if (error) console.error("site-job: could not store the answer:", error.message);
}

// ── Pictures ─────────────────────────────────────────────────────────────────────────────────────────────────────
// 🔴 A smaller copy from storage, never the file itself: the stored file keeps its full size (KB os-photo-weight), and a
// full-page screenshot could be too tall for the AI to take at all.
export const signedSmall = async (db, path, px) => { try {
  const { data } = await db.storage.from(OWNER_FILES).createSignedUrl(path, 600, { transform: { width: px, height: px, resize: "contain", quality: 75 } });
  return (data && data.signedUrl) || ""; } catch (e) { return ""; } };
export const publicSmall = (u, px) => { const s = String(u || "").split("?")[0], mark = "/storage/v1/object/public/", i = s.indexOf(mark);
  return i < 0 || /\.svg$/i.test(s) ? "" : `${s.slice(0, i)}/storage/v1/render/image/public/${s.slice(i + mark.length)}?width=${px}&height=${px}&resize=contain&quality=70`; };
// A fair share for every group: one each in turn until the cap, so every site he likes is seen.
const fair = (groups, cap) => { const take = groups.map(() => 0); let left = cap, more = true;
  while (left > 0 && more) { more = false; groups.forEach((g, i) => { if (left > 0 && take[i] < g.length) { take[i]++; left--; more = true; } }); }
  return groups.map((g, i) => g.slice(0, take[i])); };
export const pool = async (items, n, fn) => { const out = new Array(items.length); let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k]); } }));
  return out; };

export const PICTURE_SECTIONS = {
  like: "PICTURES OF WEBSITES HE LIKES. This is the direction for the look and the layout. Take the feel, never their words, names, logos or offers.",
  book: "PICTURES OF BOOKING PAGES HE LIKES. Style the Book page and the booking steps in this direction.",
  own: "SMALL COPIES OF THE BUSINESS'S OWN PHOTOS, so you know what each one shows. On a page, use the address written above it.",
};

// Every picture the answerer should see, in order, each with a link to a smaller copy and the line written above it.
export async function pictureJobs(db, cl, photos) {
  const id = String(cl.id || "");
  const img = (p) => typeof p === "string" && p.startsWith(`${id}/`) && !p.includes("..") && /\.(png|jpe?g|webp|gif)$/i.test(p);
  const clip = (s, n) => String(s || "").replace(/\s*[—–]\s*/g, ", ").replace(/\s+/g, " ").trim().slice(0, n);
  // The websites he likes: every screenshot, then up to four frames spread through each video.
  const likes = (Array.isArray(cl.siteLikes) ? cl.siteLikes : []).filter((e) => e && e.use !== false).slice(0, 12);
  const likeGroups = fair(likes.map((e) => { const fr = (e.frames || []).filter((p) => img(p) && p.startsWith(`${id}/likes/`));
    const spread = fr.length <= 4 ? fr : [0, 1, 2, 3].map((k) => fr[Math.round((k * (fr.length - 1)) / 3)]);
    return [...(e.shots || []).filter((p) => img(p) && p.startsWith(`${id}/likes/`)).slice(0, 4), ...spread]; }), LIKE_PICS);
  const bookLikes = (Array.isArray(cl.bookingLikes) ? cl.bookingLikes : []).filter(Boolean).slice(0, 12);
  const bookGroups = fair(bookLikes.map((x) => (x.files || []).map((f) => String((f && f.path) || "")).filter((p) => img(p) && p.startsWith(`${id}/booking/`))), BOOK_PICS);
  const own = photos.filter((p) => p.own).slice(0, OWN_PICS);
  const jobs = [
    ...likeGroups.flatMap((g, i) => g.map((path, k) => ({ kind: "like", i, k, n: g.length, path }))),
    ...bookGroups.flatMap((g, i) => g.map((path, k) => ({ kind: "book", i, k, n: g.length, path }))),
    ...own.map((p) => ({ kind: "own", p })),
  ];
  const urls = await pool(jobs, 8, async (j) => j.kind === "own" ? publicSmall(j.p.url, 400) : await signedSmall(db, j.path, 1568));
  jobs.forEach((j, x) => { j.url = urls[x];
    if (j.kind === "like") { const e = likes[j.i]; j.label = `Website he likes, example ${j.i + 1}${siteHost(e.url) ? ` (${siteHost(e.url)})` : ""}, picture ${j.k + 1} of ${j.n}${j.k === 0 && e.note ? `. What he likes about it: ${clip(e.note, 300)}` : ""}`; }
    else if (j.kind === "book") { const b = bookLikes[j.i]; j.label = `Booking page he likes, example ${j.i + 1}, picture ${j.k + 1} of ${j.n}${j.k === 0 && b.note ? `. What he wants from it: ${clip(b.note, 300)}` : ""}`; }
    else j.label = `Photo ${j.p.url}${j.p.subject ? ` (${j.p.subject})` : ""}${j.p.label ? ` ${clip(j.p.label, 60)}` : ""}`; });
  return { jobs, likes, bookLikes, clip };
}

// ── The request ──────────────────────────────────────────────────────────────────────────────────────────────────
// `body` is { draft, messages } as the OS sends it. Returns everything the answerer needs, or { error } to show him.
export function prepareSiteJob(cl, body) {
  const d0 = body.draft || {};
  const draft = { content: d0.content || (cl.website || {}).content || {}, layout: d0.layout || {}, blocks: Array.isArray(d0.blocks) ? d0.blocks : [], photoPick: d0.photoPick || {},
    extraPages: Array.isArray(d0.extraPages) ? d0.extraPages : (((cl.website || {}).extraPages) || []),
    ...((d0.design || (cl.website || {}).design) ? { design: d0.design || cl.website.design } : {}),
    headerLogo: (d0.headerLogo || (cl.website || {}).headerLogo) === "icon" ? "icon" : "main" };
  // A client's extra pages are paid for (KB website-builder): past what their agreement includes, a new page is a paid
  // extra. The answerer says so and still builds it in the draft when asked; the OS asks again before it is saved. (The
  // count of pages the site has now is in the state, so this line stays the same from one message to the next.)
  const owned = isOwned(cl), allow = owned ? Infinity : extraPageAllowance(termsOf(cl)), price = termsOf(cl).extraPagePrice;
  const pageRule = owned ? "" : `This is a client's website. Their agreement includes ${allow} extra page${allow === 1 ? "" : "s"}. If he asks for a page past that, tell him in one line that it's a paid extra page${price ? ` (${"$" + price} each on their agreement)` : ""} and needs adding to what they pay before it goes live, then build it if he still wants it.`;
  // The photos it may use: their own (minus any he switched off for the website) and the site's background photos.
  const off = new Set((Array.isArray(d0.photoOff) ? d0.photoOff : ((cl.website || {}).photoOff || [])).map((x) => String(x).split("?")[0]));
  const photos = [
    ...((cl.mediaLibrary || []).filter((m) => isPhotoImg(m) && /^https:\/\//.test(m.url || "") && !off.has(String(m.url).split("?")[0]))
      .map((m) => ({ url: m.url, own: true, subject: String(m.subject || "").slice(0, 30), label: String(m.label || "").slice(0, 60) }))),
    ...((((cl.website || {}).stock) || []).filter((x) => x && /^https:\/\//.test(x.url || "")).map((x) => ({ url: x.url, own: false, label: String(x.alt || "").slice(0, 60) }))),
  ];
  const videos = (cl.mediaLibrary || []).filter((m) => m && m.category === "video" && /^https:\/\//.test(m.url || "")).map((m) => m.url);
  const layout = homeLayout({ ...cl, website: { ...(cl.website || {}), layout: draft.layout, blocks: draft.blocks } });
  const bookOn = bookingOn(cl);
  // What its stylesheet styles: the header, phone menu and footer drawn around every page, a page of the base design
  // (for pages it has not built yet), and the booking steps. Drawn from the draft without its own pages.
  let structure = "", pageStructure = "", bookStructure = "";
  try {
    const dcl = { ...cl, website: { ...(cl.website || {}), content: draft.content, layout: draft.layout, blocks: draft.blocks, photoPick: draft.photoPick, extraPages: draft.extraPages,
      ...(draft.design ? { design: { ...draft.design, pages: {} } } : {}) } };
    const view = { base: "https://preview.invalid", theme: draft.design ? "custom" : undefined, noindex: true };
    const mainOf = (h) => { const a = h.indexOf("<main"), b = h.indexOf("</main>"); return a >= 0 && b > a ? h.slice(a, b + 7) : ""; };
    const home = renderSite(dcl, "home", view);
    const a = home.indexOf("<main"), b = home.indexOf("</main>");
    structure = designStructure(a >= 0 && b > a ? `${home.slice(0, a)}<main>(the page)</main>${home.slice(b + 7)}` : home, 9000);
    pageStructure = designStructure(mainOf(home), 9000);
    if (bookOn) bookStructure = designStructure(mainOf(renderSite(dcl, "book", view)), 7000);
  } catch (e) { console.error("site-job: structure:", e.message); }

  // The conversation, his messages and its answers (with what it changed, so it remembers), starting with him.
  const turns = [];
  const sent = Array.isArray(body.messages) ? body.messages : [];
  for (const m of sent.slice(-MAX_TURNS)) {
    const role = m && m.role === "assistant" ? "assistant" : "user", text = String((m && m.text) || "").slice(0, TURN_CHARS).trim();
    if (!text) continue;
    if (turns.length && turns[turns.length - 1].role === role) turns[turns.length - 1].text += `\n\n${text}`; else turns.push({ role, text });
  }
  while (turns.length && turns[0].role !== "user") turns.shift();
  if (!turns.length || turns[turns.length - 1].role !== "user") return { error: "Say what you'd like changed." };
  return { draft, photos, videos, layout, bookOn, structure, pageStructure, bookStructure, turns, sent, owned, allow, price, pageRule };
}

// The finished draft: the house writing rules on the words only, never on a link or photo address (the pages it built
// were cleaned word by word when they were applied), and the paid extra page warning.
export function finishSiteDraft(cur, job, skipped) {
  const out = { ...cur };
  out.content = humanizeDeep(out.content);
  out.blocks = out.blocks.map((b) => ({ ...b, ...(b.heading != null ? { heading: humanize(b.heading) } : {}), ...(b.body != null ? { body: String(b.body).split(/\n\s*\n/).map((p) => humanize(p)).filter(Boolean).join("\n\n") } : {}),
    ...(b.text != null ? { text: humanize(b.text) } : {}), ...(b.note != null ? { note: humanize(b.note) } : {}),
    ...(b.items ? { items: b.items.map((i) => ({ ...i, name: humanize(i.name), text: humanize(i.text) })) } : {}), ...(b.places ? { places: b.places.map((x) => humanize(x)) } : {}),
    ...(b.people ? { people: b.people.map((x) => ({ ...x, name: humanize(x.name), role: humanize(x.role) })) } : {}) }));
  out.extraPages = out.extraPages.map((p) => ({ ...p, title: humanize(p.title), content: humanizeDeep(p.content) }));
  const { owned, allow, price, draft } = job;
  const over = !owned && out.extraPages.length > allow && out.extraPages.length > draft.extraPages.length;
  if (over) skipped.push(`Heads up: that's ${out.extraPages.length} extra pages and their agreement includes ${allow}. The extra one is a paid page${price ? ` (${"$" + price} each)` : ""}, so add it to their agreement before you save.`);
  return out;
}
