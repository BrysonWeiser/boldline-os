// ── READ A PRICE LIST INTO BOOKING PACKAGES (Bryson, 2026-12-25, KB website-booking-intake) ─────────────────────
// "for the prices/packages section i want to be able to upload a file with everything in it". A PDF, a photo of a
// price sheet, or the text of a CSV / text file goes to the AI, which hands back the packages it finds. Nothing is
// saved here: the OS shows what was found, he adds them, then presses Save booking setup as usual.
// Package names and descriptions are shown to customers, so dashes and emojis come out (standing rules).
import Anthropic from "@anthropic-ai/sdk";
import { noDash, noEmoji } from "./site-extras.mjs";

export const PRICE_FILE_TYPES = { "application/pdf": "document", "image/png": "image", "image/jpeg": "image", "image/webp": "image", "image/gif": "image" };
export const MINUTE_STEPS = [30, 45, 60, 90, 120, 150, 180, 240, 300, 360, 480];
export const MAX_FOUND = 12;
export const MAX_ADDONS = 20;
const MAX_TEXT = 30000;

export const PACKAGE_READ_PROMPT = `This is a business's price list or menu of services. Sort everything in it the way the list itself sorts it.

Reply with JSON only, no other words:
{"packages":[{"name":"","price":"","minutes":0,"desc":"","group":"","plan":false}],"addons":[{"name":"","price":"","minutes":0,"desc":"","for":[""]}],"notes":[""]}

packages: every package or service a customer could book on its own.
- name: as written, short. price: as a customer reads it, like "$199" or "From $149". If it changes by size (car, home, pet), put the lowest as "From $X" and the full breakdown in desc.
- minutes: how long it takes, only if the list says so (2 hours is 120). Otherwise 0.
- desc: what is included and any size breakdown, one or two plain sentences. Empty if the list says nothing.
- group: the heading the list puts it under, like "Interior", "Exterior" or "Memberships". Empty if the list has no headings.
- plan: true only for a membership, subscription or monthly plan.
addons: extras that are added to a package and are not booked on their own (the list calls them add-ons, extras, upgrades, or "add to any package"). Never put an add-on in packages, and never put a package in addons.
- name, price, minutes (extra time, only if stated, else 0), desc as above.
- for: the exact names of the packages it can be added to, only if the list limits it. Empty means any package.
notes: other things the list says that a customer should know but that are not something to book, like deposit or cancellation rules, travel fees, or "prices may vary". One short line each.

- Keep the business's own words and prices. Never invent a price, a time, a service or a group.
- Never use a dash to join or interrupt a sentence: no em dash, no en dash, no spaced hyphen. Use a comma. No emojis.
- At most ${MAX_FOUND} packages and ${MAX_ADDONS} add-ons. If there are more, keep the main ones.`;

const s = (v, n) => noEmoji(noDash(String(v == null ? "" : v).replace(/\s+/g, " ").trim())).trim().slice(0, n);
export const snapMinutes = (m) => { const n = Number(m) || 0; if (n <= 0) return 0; return MINUTE_STEPS.reduce((a, b) => (Math.abs(b - n) < Math.abs(a - n) ? b : a)); };

// The AI's answer, made safe: real names only, no repeats, capped, minutes snapped to the choices the OS offers. An
// add-on that came back under packages too stays an add-on only.
export function parsePackages(text) {
  const raw = String(text || "");
  const m = raw.match(/\{[\s\S]*\}/);
  let j = {};
  try { j = JSON.parse(m ? m[0] : raw); } catch { return { packages: [], addons: [], notes: [] }; }
  const seenA = new Set();
  const addons = (Array.isArray(j.addons) ? j.addons : []).map((a) => (typeof a === "string" ? { name: a } : a || {})).map((a) => ({
    name: s(a.name, 80), price: s(a.price, 30), minutes: snapAddon(a.minutes), desc: s(a.desc, 200),
    for: (Array.isArray(a.for) ? a.for : []).map((x) => s(x, 80)).filter(Boolean),
  })).filter((a) => a.name && !seenA.has(a.name.toLowerCase()) && seenA.add(a.name.toLowerCase())).slice(0, MAX_ADDONS);
  const seen = new Set();
  const packages = (Array.isArray(j.packages) ? j.packages : []).map((p) => ({
    name: s(p && p.name, 80), price: s(p && p.price, 30), minutes: snapMinutes(p && p.minutes), desc: s(p && p.desc, 300),
    group: s(p && p.group, 60), plan: !!(p && p.plan),
  })).filter((p) => p.name && !seenA.has(p.name.toLowerCase()) && !seen.has(p.name.toLowerCase()) && seen.add(p.name.toLowerCase())).slice(0, MAX_FOUND);
  const notes = (Array.isArray(j.notes) ? j.notes : []).map((x) => s(x, 200)).filter(Boolean).slice(0, 10);
  return { packages, addons, notes };
}
// Add-on time: 0 when not stated, otherwise to the nearest 15 minutes (the OS offers 0 to 4 hours).
export const snapAddon = (m) => { const n = Number(m) || 0; return n <= 0 ? 0 : Math.min(240, Math.max(15, Math.round(n / 15) * 15)); };

// path: a file uploaded a moment ago to this business's own "price-list" folder. text: the words of a CSV / text file.
export async function readPackagesFile(db, clientId, { path, type, text } = {}, { anthropic } = {}) {
  let block;
  const words = String(text || "").trim();
  if (words) {
    block = { type: "text", text: `THE PRICE LIST:\n${words.slice(0, MAX_TEXT)}` };
  } else {
    path = String(path || "");
    if (!path.startsWith(`${clientId}/price-list/`) || path.includes("..")) return { ok: false, status: 400, error: "That file could not be found." };
    const kind = PRICE_FILE_TYPES[String(type || "")];
    if (!kind) return { ok: false, status: 400, error: "Use a PDF, a picture, a CSV or a text file. A Word or Excel file can be saved as a PDF or CSV first." };
    const { data: pub } = db.storage.from("client-media").getPublicUrl(path);
    block = { type: kind, source: { type: "url", url: pub.publicUrl } };
  }
  const ai = anthropic || new Anthropic();
  let lastErr = null;
  for (const model of ["claude-sonnet-5-5", "claude-sonnet-5"]) {
    try {
      const msg = await ai.messages.create({ model, max_tokens: 3000, messages: [{ role: "user", content: [block, { type: "text", text: PACKAGE_READ_PROMPT }] }] });
      const read = parsePackages((msg.content || []).filter((c) => c.type === "text").map((c) => c.text).join(""));
      if (!read.packages.length && !read.addons.length) return { ok: false, error: "No packages or prices were found in that file. Check it's the price list, or add them by hand." };
      return { ok: true, ...read };
    } catch (e) { lastErr = e; }
  }
  console.error("read-packages failed:", lastErr && lastErr.message);
  return { ok: false, error: "The file could not be read just now. Try again in a minute." };
}
