// The brand kit's server pieces, shared by the OS (biz-email.mjs, signed in) and the client portal (portal.mjs, by
// portal token). KB brand-kit.
//
// Bryson, 2026-11-30: "For the client portal they need to be able to add their brand colors and see all the options I
// see." So the portal gets the same Brand kit as the OS, and both sides read files and websites the same way here.
import Anthropic from "@anthropic-ai/sdk";
import { BRAND_READ_PROMPT, BRAND_FILE_TYPES, parseBrandRead, parseColor } from "./brand-kit.mjs";
import { humanize } from "./humanize.mjs";
import { brandFromHTML, safePublicUrl } from "./biz-email.mjs";

// Fetch a public page, following at most three redirects by hand so every hop passes the same check.
export async function fetchPage(url, fetchImpl = fetch) {
  let u = safePublicUrl(url);
  for (let hop = 0; u && hop < 4; hop++) {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 8000);
    try {
      const r = await fetchImpl(u, { redirect: "manual", signal: ctl.signal, headers: { "user-agent": "Mozilla/5.0 (compatible; brand-check)", accept: "text/html" } });
      if (r.status >= 300 && r.status < 400 && r.headers.get("location")) { u = safePublicUrl(new URL(r.headers.get("location"), u).href); continue; }
      // Plain words, never a status code: a 403 or 429 is the site's own security turning automatic visitors away.
      if (r.status === 401 || r.status === 403 || r.status === 429) return { error: "That website blocks automatic visits, so its colours can't be read from here. Use Get colours from a file with the logo or a screenshot of the site instead." };
      if (!r.ok) return { error: "That website didn't load just now. Try again later, or use Get colours from a file with the logo or a screenshot of the site." };
      const reader = r.body.getReader(); const parts = []; let n = 0;
      while (n < 1500000) { const { done, value } = await reader.read(); if (done) break; parts.push(value); n += value.length; }
      try { reader.cancel(); } catch (e) {}
      return { html: Buffer.concat(parts.map((p) => Buffer.from(p))).toString("utf8"), url: u };
    } catch (e) { return { error: "The site did not answer in time." }; }
    finally { clearTimeout(t); }
  }
  return { error: "That address has to be a public website starting with https://." };
}

// A website's logo and main colour, read from its own page.
export async function sniffBrand(url, fetchImpl) {
  const page = await fetchPage(url, fetchImpl);
  if (page.error) return { ok: false, error: page.error };
  return { ok: true, brand: brandFromHTML(page.html, page.url), website: page.url };
}

// The colours and typefaces in an uploaded brand file (a PDF guide, or a picture). Only a file in this client's own
// brand-file folder can be read, so no path elsewhere can be named.
export async function readBrandFile(db, clientId, path, type, { anthropic } = {}) {
  path = String(path || "");
  if (!path.startsWith(`${clientId}/brand-file/`) || path.includes("..")) return { ok: false, status: 400, error: "That file could not be found." };
  const kind = BRAND_FILE_TYPES[String(type || "")];
  if (!kind) return { ok: false, status: 400, error: "Use a PDF, PNG, JPG or WEBP file." };
  const { data: pub } = db.storage.from("client-media").getPublicUrl(path);
  const block = { type: kind, source: { type: "url", url: pub.publicUrl } };
  const ai = anthropic || new Anthropic();
  let lastErr = null;
  for (const model of ["claude-sonnet-5-5", "claude-sonnet-5"]) {
    try {
      const msg = await ai.messages.create({ model, max_tokens: 1200, messages: [{ role: "user", content: [block, { type: "text", text: BRAND_READ_PROMPT }] }] });
      const text = (msg.content || []).filter((c) => c.type === "text").map((c) => c.text).join("");
      const read = parseBrandRead(text);
      read.colors = read.colors.map((c) => ({ ...c, name: humanize(c.name) }));   // house rule: NEVER use a dash in anything shown
      if (!read.colors.length && !read.headingFont && !read.bodyFont) return { ok: false, error: "No brand colours or fonts were found in that file. Type them in instead." };
      return { ok: true, ...read };
    } catch (e) { lastErr = e; }
  }
  console.error("read-brand failed:", lastErr && lastErr.message);
  return { ok: false, error: "The file could not be read just now. Try again in a minute, or type the colours in." };
}

// A brand kit someone typed, made safe: real colours only (a bad code is refused, never saved), fonts as plain words.
const font = (f) => String(f || "").replace(/[^A-Za-z0-9 \-']/g, "").replace(/\s+/g, " ").trim().slice(0, 60);
export function cleanBrandKit(input) {
  const i = input && typeof input === "object" ? input : {};
  const bad = ["primary", "secondary", "accent"].filter((k) => String(i[k] || "").trim() && !parseColor(i[k]));
  if (bad.length) return { error: "Fix the colour codes in red first (like #1D4ED8)." };
  return { kit: { primary: parseColor(i.primary), secondary: parseColor(i.secondary), accent: parseColor(i.accent), headingFont: font(i.headingFont), bodyFont: font(i.bodyFont) } };
}

// Put a brand kit on the record exactly the way the OS card does, so the website, landing page and emails all
// follow it: the main colour also becomes the brand colour everywhere one is read.
export function applyBrandKit(cl, kit, at = new Date().toISOString()) {
  const c = cl || {}, br = c.brand || {};
  // Anything else on the kit (the uploaded font files) stays; the five typed fields are always replaced.
  const brandKit = { ...(c.brandKit && typeof c.brandKit === "object" ? c.brandKit : {}), ...kit, updatedAt: at };
  const next = { ...c, brandKit, brand: { ...br, ...(kit.primary ? { color: kit.primary } : {}) }, ...(kit.primary ? { brandColor: kit.primary } : {}) };
  if (kit.primary && c.website && typeof c.website === "object") next.website = { ...c.website, brandColor: kit.primary };
  return next;
}

// Ten AI file reads or website looks a day per client from the portal: a stuck or curious finger can't run up a bill.
export function underDailyCap(cl, key, max = 10, now = Date.now()) {
  const day = new Date(now - 7 * 3600e3).toISOString().slice(0, 10);   // Phoenix day
  const u = ((cl && cl.portalUse) || {})[key] || {};
  const n = u.day === day ? u.n || 0 : 0;
  return { ok: n < max, next: { ...((cl && cl.portalUse) || {}), [key]: { day, n: n + 1 } } };
}
