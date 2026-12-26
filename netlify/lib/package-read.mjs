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
const MAX_TEXT = 30000;

export const PACKAGE_READ_PROMPT = `This is a business's price list or menu of services. Pull out every package or service a customer could book on its own.

Reply with JSON only, no other words:
{"packages":[{"name":"","price":"","minutes":0,"desc":""}],"addons":[""]}

- name: the package or service name as written, short.
- price: the price as a customer would read it, like "$199" or "From $149". If it changes by size (car, home, pet), put the lowest as "From $X" here and the full breakdown in desc.
- minutes: how long it takes, in minutes, only if the list says so (2 hours is 120). Otherwise 0.
- desc: what is included and any size breakdown, in one or two plain sentences. Empty if the list says nothing.
- addons: extras that can only be added to a package (like "Pet hair removal $30"), each as one short line with its price. They are not packages.
- Keep the business's own words and prices. Never invent a price, a time or a service.
- Never use a dash to join or interrupt a sentence: no em dash, no en dash, no spaced hyphen. Use a comma. No emojis.
- At most ${MAX_FOUND} packages. If there are more, keep the main ones.`;

const s = (v, n) => noEmoji(noDash(String(v == null ? "" : v).replace(/\s+/g, " ").trim())).trim().slice(0, n);
export const snapMinutes = (m) => { const n = Number(m) || 0; if (n <= 0) return 0; return MINUTE_STEPS.reduce((a, b) => (Math.abs(b - n) < Math.abs(a - n) ? b : a)); };

// The AI's answer, made safe: real names only, no repeats, capped, minutes snapped to the choices the OS offers.
export function parsePackages(text) {
  const raw = String(text || "");
  const m = raw.match(/\{[\s\S]*\}/);
  let j = {};
  try { j = JSON.parse(m ? m[0] : raw); } catch { return { packages: [], addons: [] }; }
  const seen = new Set();
  const packages = (Array.isArray(j.packages) ? j.packages : []).map((p) => ({
    name: s(p && p.name, 80), price: s(p && p.price, 30), minutes: snapMinutes(p && p.minutes), desc: s(p && p.desc, 300),
  })).filter((p) => p.name && !seen.has(p.name.toLowerCase()) && seen.add(p.name.toLowerCase())).slice(0, MAX_FOUND);
  const addons = (Array.isArray(j.addons) ? j.addons : []).map((a) => s(a, 100)).filter(Boolean).slice(0, 20);
  return { packages, addons };
}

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
      if (!read.packages.length) return { ok: false, error: "No packages or prices were found in that file. Check it's the price list, or add them by hand." };
      return { ok: true, ...read };
    } catch (e) { lastErr = e; }
  }
  console.error("read-packages failed:", lastErr && lastErr.message);
  return { ok: false, error: "The file could not be read just now. Try again in a minute." };
}
