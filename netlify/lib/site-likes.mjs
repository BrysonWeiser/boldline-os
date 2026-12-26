// Websites Bryson likes, kept on one of his own businesses so its website is built in that direction (Bryson,
// 2026-12-13: "I also want a way to be able to upload example sites that I like"). KB `owner-files`.
//
// Each entry is { id, url, note, shots: [storage paths], design, closest, use, addedAt }:
//   url      the site's address (optional when he only has screenshots)
//   note     what HE likes about it, in his words
//   shots    screenshots he uploaded, stored PRIVATELY (owner-files bucket), never on a public address
//   videos   screen recordings of the site he uploaded (same private folder), kept for him to watch
//   frames   still pictures the OS took from those recordings, in order; the AI studies these
//   design   what the AI saw: layout, colours, type, feel, in plain words (written by "study")
//   closest  which of our website designs is nearest to it
//   use      false = keep it on the board but leave it out of the website writer
// The writers (site-build-background buildPrompt, site-ai siteAISystem) read likesFact(cl), which is DIRECTION only:
// the page still uses the business's own facts, colours and photos, and never copies another site's words.

const dash = (s) => String(s == null ? "" : s).replace(/\s*[—–]\s*/g, ", ").replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, "");
const clip = (s, n) => dash(s).replace(/[ \t]+/g, " ").trim().slice(0, n);
export const LIKE_MAX = 12, SHOT_MAX = 4;
// Screen recordings of a site (Bryson, 2026-12-26: "upload example websites and videos of websites that i like"). The AI
// reads pictures, not video, so the OS takes still frames from each recording in the browser and those are studied.
export const VIDEO_MAX = 2, FRAME_MAX = 8;
export const DESIGN_IDS = ["cinematic", "editorial", "showcase"];

export const httpsUrl = (u) => {
  let x; try { x = new URL(String(u || "").trim()); } catch (e) { return ""; }
  return x.protocol === "https:" ? x.href : "";
};
export const siteHost = (u) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch (e) { return ""; } };

// What the browser may store. Anything else on the entry is dropped.
export function cleanLike(e, clientId) {
  const o = e || {};
  const shots = (Array.isArray(o.shots) ? o.shots : []).map(String).filter((p) => p.startsWith(`${clientId}/likes/`) && !p.includes("..")).slice(0, SHOT_MAX);
  const own = (a, n) => (Array.isArray(a) ? a : []).map(String).filter((p) => p.startsWith(`${clientId}/likes/`) && !p.includes("..")).slice(0, n);
  const videos = own(o.videos, VIDEO_MAX), frames = own(o.frames, FRAME_MAX).filter((p) => /\.(png|jpe?g|webp)$/i.test(p));
  return {
    id: String(o.id || "").replace(/[^a-z0-9-]/gi, "").slice(0, 40) || Math.random().toString(36).slice(2, 10),
    url: httpsUrl(o.url), note: clip(o.note, 600), shots, videos, frames,
    design: clip(o.design, 900), closest: DESIGN_IDS.includes(o.closest) ? o.closest : "",
    use: o.use !== false, addedAt: String(o.addedAt || new Date().toISOString()).slice(0, 30),
  };
}

export const likesOf = (cl) => ((cl && cl.siteLikes) || []).filter((e) => e && e.use !== false && (e.note || e.design || e.url));

// One block for a writer's prompt. Empty when there is nothing to go on, so prompts stay as they were.
export function likesFact(cl) {
  const L = likesOf(cl).slice(0, 6);
  if (!L.length) return "";
  return L.map((e, i) => {
    const bits = [siteHost(e.url) || `Example ${i + 1}`];
    if (e.note) bits.push(`what the owner likes about it: ${clip(e.note, 300)}`);
    if (e.design) bits.push(`what it looks like: ${clip(e.design, 400)}`);
    return bits.join(". ");
  }).join("\n").slice(0, 2400);
}

// The rule that goes with it, so a model takes the direction without copying.
export const LIKES_RULE = "Websites the owner likes are there for direction only: the feel, the pace, how bold or calm it is, how much text sits on each screen. Match that feel with this business's own facts. Never copy their words, names, claims or offers.";

// "Study it": the AI looks at his screenshots (and the page's own title and description) and writes what it sees.
export const STUDY_PROMPT = `You are a web designer looking at a website the owner of a small business likes. Describe what makes it look the way it does, so another designer could build something with the same feel for a different business.

Answer in exactly this shape, plain words, no dashes between words, no emojis:
DESIGN: three to five short sentences. Cover the layout (how the top of the page is built, how sections are laid out), the colours (light or dark, main colour), the type (big and bold, thin and elegant, serif or plain), the photos (full screen, small, people, work), the motion if you can tell, and the overall feel.
CLOSEST: one word, the nearest of these three designs. cinematic means split screen, photos pinned on one side and changing as you scroll a story. editorial means a magazine, a big cover headline, lots of white space, elegant serif type. showcase means photo first, their work fills the screen, star rating near the top, services as photo tiles.`;

export function parseStudy(text) {
  const t = String(text || "");
  const d = (t.match(/DESIGN:\s*([\s\S]*?)(?:\n\s*CLOSEST:|$)/i) || [])[1] || "";
  const c = ((t.match(/CLOSEST:\s*([a-z]+)/i) || [])[1] || "").toLowerCase();
  return { design: clip(d.replace(/\s+/g, " "), 900), closest: DESIGN_IDS.includes(c) ? c : "" };
}

// The title and description a page gives itself, for when there are no screenshots.
export function pageSummary(html) {
  const h = String(html || "").slice(0, 400000);
  const meta = (n) => ((h.match(new RegExp(`<meta[^>]+(?:name|property)=["']${n}["'][^>]*content=["']([^"']{1,300})`, "i")) || [])[1] || "");
  const title = ((h.match(/<title[^>]*>([^<]{1,160})<\/title>/i) || [])[1] || "").replace(/\s+/g, " ").trim();
  const heads = [...h.matchAll(/<h[12][^>]*>([\s\S]{1,200}?)<\/h[12]>/gi)].map((m) => m[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()).filter(Boolean).slice(0, 6);
  return [title && `Title: ${title}`, meta("description") && `Description: ${meta("description")}`, meta("og:description") && !meta("description") && `Description: ${meta("og:description")}`, heads.length && `Headings: ${heads.join(" | ")}`].filter(Boolean).join("\n");
}

// Private files on one of his businesses (Bryson, 2026-12-13: "upload files videos etc for my other businesses").
// Kept apart from the media library on purpose: the library feeds ads and pages, and a PDF or a contract in it would
// be offered as an ad picture. These never reach a page or an ad.
export const FILE_MAX = 200;
export const fileKind = (type, name) => {
  const t = String(type || ""), n = String(name || "").toLowerCase();
  if (/^video\//.test(t) || /\.(mp4|mov|m4v|webm|avi)$/.test(n)) return "video";
  if (/^image\//.test(t) || /\.(jpe?g|png|gif|webp|heic|heif|svg)$/.test(n)) return "photo";
  if (/pdf/.test(t) || /\.pdf$/.test(n)) return "pdf";
  if (/sheet|excel|csv/.test(t) || /\.(xlsx?|csv|numbers)$/.test(n)) return "sheet";
  if (/word|document|text/.test(t) || /\.(docx?|txt|pages|rtf|md)$/.test(n)) return "doc";
  if (/zip|compressed/.test(t) || /\.(zip|rar|7z)$/.test(n)) return "zip";
  if (/^audio\//.test(t) || /\.(mp3|m4a|wav)$/.test(n)) return "audio";
  return "file";
};
export function cleanFile(f, clientId) {
  const o = f || {};
  const path = String(o.path || "");
  if (!path.startsWith(`${clientId}/files/`) || path.includes("..")) return null;
  return { path, name: clip(o.name, 160) || "file", size: Math.max(0, Number(o.size) || 0), type: String(o.type || "").slice(0, 100),
    kind: fileKind(o.type, o.name), note: clip(o.note, 300), addedAt: String(o.addedAt || new Date().toISOString()).slice(0, 30) };
}
