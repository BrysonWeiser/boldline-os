// A FULLY CUSTOM LOOK, DESIGNED WITH THE AI (Bryson, 2026-12-29: "for my own businesses websites I want the option to
// fully custom build it but i still want to keep the option to do one of the templates", and he chose "AI designs it").
// KB `site-custom-design`.
//
// It designs a LOOK: colours, typefaces, corner shape and its own stylesheet, laid over one of the proven page structures
// (Showcase, Cinematic or Editorial). 🔴 Since 2026-12-29 it also BUILDS PAGES FROM SCRATCH (Bryson: "its using the templates
// we normally have for clients ... its not changing them or making anything custom"): `pages` holds its own HTML per page,
// cleaned and drawn by ./site-custom.mjs with the working parts (booking, the form, reviews, every service area) plugged in,
// so a page it has not built yet is the base design's page in the custom look. The stylesheet it writes is cleaned here
// before it can reach a page (cleanDesignCss), and a short guard stylesheet goes after it so the few things that must
// never change cannot be undone by it.
//
// Stored on `website.design` = { on, base, name, colors: {bg, surface, ink, muted, accent, accent2}, headingFont,
// bodyFont, radius, css, pages, at }. `on` says the live site uses it; switching to a template turns it off and keeps it, so
// switching back is one press.

export const DESIGN_BASES = ["showcase", "cinematic", "editorial"];
// Google Fonts the AI may pick (all of them read well on a phone). The business's own Brand kit fonts are allowed too.
export const DESIGN_FONTS = ["Inter", "Manrope", "DM Sans", "Outfit", "Sora", "Space Grotesk", "Syne", "Unbounded", "Archivo",
  "Bricolage Grotesque", "Plus Jakarta Sans", "Instrument Sans", "Instrument Serif", "Playfair Display", "Cormorant Garamond",
  "DM Serif Display", "Bodoni Moda", "Libre Caslon Text", "Lora", "Oswald", "Bebas Neue", "Anton", "Barlow", "Barlow Condensed",
  "Montserrat", "Poppins", "Work Sans", "IBM Plex Sans", "Archivo Black", "Big Shoulders Display", "Figtree", "Onest"];
// 🔴 2026-12-31: Covet's stylesheet (a whole custom site plus the booking steps) outgrew 60,000 characters, so every small
// change after that was cut off mid rule, its braces no longer matched, and the change was thrown away while the AI's reply
// said it was done. Room raised; an edit past it is now refused with the real reason (site-ai.mjs edit_css).
export const MAX_DESIGN_CSS = 120000;

const hex = (v) => { const t = String(v || "").trim(); const m = t.match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i); if (!m) return "";
  const h = m[1].length === 3 ? m[1].split("").map((c) => c + c).join("") : m[1]; return "#" + h.toUpperCase(); };
const tidy = (s, n) => String(s == null ? "" : s).replace(/\s*[—–]\s*/g, ", ").replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, "").replace(/\s+/g, " ").trim().slice(0, n);
const fontOk = (name, cl) => { const n = String(name || "").trim(); if (!n) return "";
  const k = (cl && cl.brandKit) || {}; const own = [k.headingFont, k.bodyFont].map((x) => String(x || "").trim().toLowerCase()).filter(Boolean);
  const hit = DESIGN_FONTS.find((f) => f.toLowerCase() === n.toLowerCase()); return hit || (own.includes(n.toLowerCase()) ? n.replace(/[^A-Za-z0-9 ]/g, "").slice(0, 40) : ""); };

// The AI's stylesheet, made safe to put on a page. Nothing in it can load a script, leave the style tag, pull in another
// stylesheet or font file, reach an address that is not one of the business's own photos, put words on the page, or
// mention BoldLine. A stylesheet whose braces do not balance is dropped whole: a broken one could swallow the rules after it.
export function cleanDesignCss(css0, okUrls = []) {
  let s = String(css0 == null ? "" : css0).slice(0, MAX_DESIGN_CSS);
  s = s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\*[\s\S]*$/, "");
  s = s.replace(/[<\\]/g, "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "");
  s = s.replace(/@(import|charset|namespace)\b[^;{}]*;?/gi, "");
  s = s.replace(/@font-face\s*\{[^}]*\}/gi, "");
  s = s.replace(/javascript\s*:|vbscript\s*:|expression\s*\(|-moz-binding|behavior\s*:/gi, "x");
  const ok = new Set(okUrls.map((u) => String(u || "").trim()).filter((u) => /^https:\/\//.test(u)));
  s = s.replace(/url\(\s*(['"]?)([^'")]*)\1\s*\)/gi, (m, q, u) => (ok.has(u.trim()) ? `url("${u.trim()}")` : "none"));
  s = s.replace(/\bimage-set\s*\([^)]*\)/gi, "none");
  // Words drawn by the stylesheet would dodge every writing rule, so `content` may only hold a symbol or two.
  s = s.replace(/content\s*:\s*(["'])([^"']*)\1/gi, (m, q, t) => (t.length <= 2 ? m : 'content:""'));
  s = s.replace(/content\s*:\s*attr\([^)]*\)/gi, 'content:""');
  // Emojis go; typography such as ★ and ✓ stays (the house rule).
  s = s.replace(/[—–]/g, "").replace(/\p{Extended_Pictographic}/gu, "").replace(/boldline/gi, "");
  let depth = 0; for (const c of s) { if (c === "{") depth++; else if (c === "}") { depth--; if (depth < 0) return ""; } }
  return depth === 0 ? s.trim() : "";
}

// What the AI proposed, checked. `prev` is the design already in the draft: a change that only touches the stylesheet,
// say, keeps everything else. Null when there is nothing usable.
export function cleanDesign(d0, { prev = null, photos = [], cl = null } = {}) {
  const d = d0 || {}, p = prev || {};
  const pc = p.colors || {}, dc = d.colors || {};
  const colors = {};
  for (const k of ["bg", "surface", "ink", "muted", "accent", "accent2"]) { const v = hex(dc[k]) || hex(pc[k]); if (v) colors[k] = v; }
  const base = DESIGN_BASES.includes(d.base) ? d.base : DESIGN_BASES.includes(p.base) ? p.base : "showcase";
  if (!colors.bg || !colors.ink || !colors.accent) return null;
  const r = Number.isFinite(Number(d.radius)) ? Number(d.radius) : Number.isFinite(Number(p.radius)) ? Number(p.radius) : 14;
  const out = { on: true, base, name: tidy(d.name, 40) || p.name || "Custom", colors,
    headingFont: fontOk(d.headingFont, cl) || fontOk(p.headingFont, cl), bodyFont: fontOk(d.bodyFont, cl) || fontOk(p.bodyFont, cl),
    radius: Math.max(0, Math.min(40, Math.round(r))),
    css: d.css != null ? cleanDesignCss(d.css, photos.map((x) => (x && x.url) || x)) : String(p.css || ""),
    // The pages it built stay with the look (set_page in ./site-ai.mjs writes them).
    ...(p.pages && typeof p.pages === "object" ? { pages: { ...p.pages } } : {}), at: new Date().toISOString() };
  return out;
}

// The design a page should use, or null for a template. `override` is a preview's own choice: "custom" shows the
// custom look even while it is switched off, a template name shows that template.
export function designOf(cl, override) {
  const d = (cl && cl.website && cl.website.design) || null;
  if (!d || !d.colors || !hex(d.colors.bg) || !hex(d.colors.ink) || !hex(d.colors.accent)) return null;
  if (override === "custom") return d;
  if (override) return null;
  return d.on ? d : null;
}

// The record the page is drawn from under a custom look: its base structure and its typefaces.
export function designedClient(cl, D) {
  const w = (cl && cl.website) || {};
  const k = { ...((cl && cl.brandKit) || {}) };
  if (D.headingFont) k.headingFont = D.headingFont;
  if (D.bodyFont) k.bodyFont = D.bodyFont;
  return { ...cl, brandKit: k, website: { ...w, theme: D.base } };
}

// After the AI's stylesheet, always: nothing it writes can make the page scroll sideways or put the logo in a box.
export const DESIGN_GUARD = `html{overflow-x:clip}body{max-width:100%;overflow-x:hidden}
.hd .brand img,.x-logo{background:none!important;border:0!important;box-shadow:none!important;padding:0!important;outline:0!important}`;

// The page as the AI needs to see it to style it: tags and classes, words cut short, no styles, scripts or drawings.
export function designStructure(html, max = 18000) {
  let s = String(html || "");
  const body = s.indexOf("<body"); if (body >= 0) s = s.slice(body);
  s = s.replace(/<script[\s\S]*?<\/script>/gi, "").replace(/<style[\s\S]*?<\/style>/gi, "").replace(/<svg[\s\S]*?<\/svg>/gi, "<svg/>")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, "")
    .replace(/\s(src|srcset|href|sizes|alt|loading|decoding|width|height|style|content|data-[\w-]+|aria-[\w-]+|target|rel|title)="[^"]*"/gi, "")
    .replace(/>([^<]{40,})</g, (m, t) => `>${t.trim().slice(0, 36)}...<`)
    .replace(/\s+/g, " ").replace(/> </g, "><");
  return s.slice(0, max);
}
