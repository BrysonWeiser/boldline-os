// The whole brand from one file (Bryson, 2026-12-22: "I also want a way to quickly upload images fonts etc. from one big
// file"). KB brand-kit. The OS opens a .zip (or a dropped folder, or many picked files) in the browser, sorts it, shows
// what it found, and only then adds it. What has to stay true:
//  1. Real zips open, including the Mac kind whose sizes sit only in the list at the end, and both packing methods.
//  2. Sorting is right and nothing vanishes silently: every unused file is listed with a reason.
//  3. The MAIN logo is picked, not the white or icon version; the brand guide is the PDF read; colours written in
//     text files are found.
//  4. Font files say what they are (family and weight, from inside TTF/OTF/WOFF or from the file name) and at most
//     two typefaces are used, each in its best format.
//  5. The website and the landing page draw the uploaded font files; nothing unsafe reaches the page.
//  6. Saving the kit anywhere (OS card, client portal) keeps the uploaded font files.
//  7. Font files and the brand guide never land in the photo library; nothing is added before he presses the button.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import zlib from "node:zlib";

process.env.ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY || "test";
const ROOT = join(fileURLToPath(new URL(".", import.meta.url)), "..");
const UI = readFileSync(join(ROOT, "index.html"), "utf8");
let pass = 0; const fails = [];
const ok = (what, cond, detail = "") => { if (cond) pass++; else fails.push(`${what}${detail ? " — " + detail : ""}`); };
const slice = (a, b) => UI.slice(UI.indexOf(a), UI.indexOf(b));
const OS = new Function(`${slice("const bkParseColor = ", "// The main colours in a picture")}${slice("const bkSvgColors = ", "// Upload one file into")}
${slice("// BRAND-PACK-START", "// BRAND-PACK-END")}
return { bkUnzip, bkSortPack, bkFontInfo, bkFontFromName, bkPickFonts, bkTextColors, bkPackEntries, bkFamily, bkDropFiles };`)();

// ── A zip writer for the test: stored or deflated entries, optionally the Mac way (sizes only at the end). ──
function makeZip(files, { mac = false } = {}) {
  const locals = [], centrals = []; let off = 0;
  for (const f of files) {
    const name = Buffer.from(f.name), data = Buffer.isBuffer(f.data) ? f.data : Buffer.from(f.data);
    const method = f.stored ? 0 : 8, body = method ? zlib.deflateRawSync(data) : data, crc = zlib.crc32(data);
    const flags = (mac ? 8 : 0) | (f.locked ? 1 : 0) | 0x800;
    const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(flags, 6); lh.writeUInt16LE(method, 8);
    lh.writeUInt32LE(mac ? 0 : crc, 14); lh.writeUInt32LE(mac ? 0 : body.length, 18); lh.writeUInt32LE(mac ? 0 : data.length, 22); lh.writeUInt16LE(name.length, 26);
    const extra = Buffer.from([0x55, 0x54, 0x01, 0x00, 0x00]); lh.writeUInt16LE(extra.length, 28);
    const dd = mac ? (() => { const d = Buffer.alloc(16); d.writeUInt32LE(0x08074b50, 0); d.writeUInt32LE(crc, 4); d.writeUInt32LE(body.length, 8); d.writeUInt32LE(data.length, 12); return d; })() : Buffer.alloc(0);
    locals.push(lh, name, extra, body, dd);
    const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(flags, 8); ch.writeUInt16LE(method, 10);
    ch.writeUInt32LE(crc, 16); ch.writeUInt32LE(body.length, 20); ch.writeUInt32LE(data.length, 24); ch.writeUInt16LE(name.length, 28); ch.writeUInt32LE(off, 42);
    centrals.push(ch, name);
    off += 30 + name.length + extra.length + body.length + dd.length;
  }
  const cd = Buffer.concat(centrals), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(off, 16);
  return Buffer.concat([...locals, cd, end]);
}
// ── A real (tiny) font file: a name table and an OS/2 table, as TTF or as WOFF. ──
function makeFont(family, sub, weight, { woff = false, italic = false, variable = false } = {}) {
  const u16 = (s) => Buffer.from([...s].flatMap((c) => [0, c.charCodeAt(0)]));
  const recs = [[1, u16(family)], [2, u16(sub)]], strs = Buffer.concat(recs.map((r) => r[1]));
  const name = Buffer.alloc(6 + 12 * recs.length); name.writeUInt16LE(0, 0); name.writeUInt16BE(recs.length, 2); name.writeUInt16BE(6 + 12 * recs.length, 4);
  let so = 0; recs.forEach(([id, b], i) => { const r = 6 + i * 12; name.writeUInt16BE(3, r); name.writeUInt16BE(1, r + 2); name.writeUInt16BE(0x409, r + 4); name.writeUInt16BE(id, r + 6); name.writeUInt16BE(b.length, r + 8); name.writeUInt16BE(so, r + 10); so += b.length; });
  const os2 = Buffer.alloc(96); os2.writeUInt16BE(weight, 4); os2.writeUInt16BE(italic ? 1 : 0x40, 62);
  const tables = [["name", Buffer.concat([name, strs])], ["OS/2", os2], ...(variable ? [["fvar", Buffer.alloc(16)]] : [])].sort((a, b) => (a[0] < b[0] ? -1 : 1));
  const tag = (t) => Buffer.from(t.padEnd(4, " ")).readUInt32BE(0);
  if (!woff) {
    const head = Buffer.alloc(12 + 16 * tables.length); head.writeUInt32BE(0x00010000, 0); head.writeUInt16BE(tables.length, 4);
    let o = head.length; const bodies = [];
    tables.forEach(([t, b], i) => { const r = 12 + i * 16; head.writeUInt32BE(tag(t), r); head.writeUInt32BE(o, r + 8); head.writeUInt32BE(b.length, r + 12); bodies.push(b); o += b.length; });
    return Buffer.concat([head, ...bodies]);
  }
  const head = Buffer.alloc(44 + 20 * tables.length); head.writeUInt32BE(0x774F4646, 0); head.writeUInt32BE(0x00010000, 4); head.writeUInt16BE(tables.length, 12);
  let o = head.length; const bodies = [];
  tables.forEach(([t, b], i) => { const z = zlib.deflateSync(b), use = z.length < b.length ? z : b, r = 44 + i * 20;
    head.writeUInt32BE(tag(t), r); head.writeUInt32BE(o, r + 4); head.writeUInt32BE(use.length, r + 8); head.writeUInt32BE(b.length, r + 12); bodies.push(use); o += use.length; });
  return Buffer.concat([head, ...bodies]);
}
const PNG = Buffer.from("89504e470d0a1a0a0000000d4948445200000001000000010806000000", "hex");
const SVG = `<svg xmlns="http://www.w3.org/2000/svg"><path fill="#1D4ED8" d="M0 0h10v10H0z"/><path fill="#F59E0B" d="M0 0h5v5H0z"/></svg>`;
const BIG = Buffer.alloc(300000, 7);

const PACK = [
  { name: "Northline Brand/__MACOSX/._logo.png", data: "x" },
  { name: "Northline Brand/.DS_Store", data: "x" },
  { name: "Northline Brand/Logos/Northline-logo-white.png", data: PNG },
  { name: "Northline Brand/Logos/Northline-logo-primary.svg", data: SVG, stored: true },
  { name: "Northline Brand/Logos/favicon-logo.png", data: PNG },
  { name: "Northline Brand/Photos/truck.jpg", data: BIG },
  { name: "Northline Brand/Photos/team.png", data: PNG },
  { name: "Northline Brand/Photos/IMG_2231.HEIC", data: "x" },
  { name: "Northline Brand/Photos/icons/arrow.svg", data: SVG },
  { name: "Northline Brand/Video/promo.mp4", data: "video", stored: true },
  { name: "Northline Brand/Fonts/Montserrat-Bold.ttf", data: makeFont("Montserrat", "Bold", 700) },
  { name: "Northline Brand/Fonts/Montserrat-Bold.woff", data: makeFont("Montserrat", "Bold", 700, { woff: true }) },
  { name: "Northline Brand/Fonts/Inter-Regular.woff2", data: "wOF2 brotli" },
  { name: "Northline Brand/Fonts/Inter-SemiBold.woff2", data: "wOF2 brotli" },
  { name: "Northline Brand/Fonts/Inter-Italic.woff2", data: "wOF2 brotli" },
  { name: "Northline Brand/Fonts/Lobster-Regular.ttf", data: makeFont("Lobster", "Regular", 400) },
  { name: "Northline Brand/Brand Guidelines.pdf", data: "%PDF-1.4" },
  { name: "Northline Brand/old-invoice.pdf", data: "%PDF-1.4" },
  { name: "Northline Brand/colours.txt", data: "Main: #1d4ed8\nSecond rgb(245, 158, 11)\naccent #0F172A and again #1D4ED8" },
  { name: "Northline Brand/notes.docx", data: "PK" },
  { name: "Northline Brand/locked.png", data: PNG, locked: true },
  { name: "Northline Brand/more.zip", data: "PK" },
];

for (const mac of [false, true]) {
  const tag = mac ? "a Mac zip (sizes only at the end)" : "a regular zip";
  const zip = new File([makeZip(PACK, { mac })], "Northline Brand.zip", { type: "application/zip" });
  const entries = await OS.bkUnzip(zip);
  ok(`${tag}: every file is listed`, entries.length === PACK.length, `${entries.length}`);
  const svg = await (entries.find((e) => /primary\.svg$/.test(e.path))).get();
  ok(`${tag}: a stored file comes out byte for byte`, (await svg.text()) === SVG && svg.type === "image/svg+xml");
  const truck = await (entries.find((e) => /truck\.jpg$/.test(e.path))).get();
  ok(`${tag}: a packed file comes out byte for byte`, Buffer.from(await truck.arrayBuffer()).equals(BIG) && truck.type === "image/jpeg" && truck.name === "truck.jpg");
  ok(`${tag}: a password-protected file is marked`, entries.find((e) => /locked\.png$/.test(e.path)).locked === true);
}

const entries = await OS.bkPackEntries([new File([makeZip(PACK, { mac: true })], "Northline Brand.zip", { type: "application/zip" })]);
const plan = OS.bkSortPack(entries);
const why = (re) => (plan.skipped.find((s) => re.test(s.name)) || {}).why || "";
ok("🔴 the MAIN logo is picked, not the white or favicon version", plan.logo && /logo-primary\.svg$/.test(plan.logo.path), plan.logo && plan.logo.path);
ok("🔴 a reversed or white logo loses even when it is the better file type", /logo\.png$/.test((OS.bkSortPack([{ path: "B/logo-reversed.svg", size: 9 }, { path: "B/logo.png", size: 9 }]).logo || {}).path || ""));
ok("the other logo versions are listed as left out", /another version of the logo/.test(why(/logo-white/)) && /another version/.test(why(/favicon-logo/)));
ok("photos are the pictures that aren't logos", plan.photos.map((e) => e.path.split("/").pop()).sort().join(",") === "team.png,truck.jpg");
ok("the video is found", plan.videos.length === 1 && /promo\.mp4$/.test(plan.videos[0].path));
ok("🔴 the brand guide is the PDF that is read, not the invoice", plan.pdf && /Brand Guidelines\.pdf$/.test(plan.pdf.path) && /only the brand guide/.test(why(/old-invoice/)));
ok("font files are collected", plan.fonts.length === 6);
ok("text files are kept for their colour codes", plan.texts.length === 1);
ok("an iPhone HEIC photo is left out with what to do", /save it as a JPG/.test(why(/HEIC$/i)));
ok("an icon SVG is left out", /isn't the logo/.test(why(/arrow\.svg/)));
ok("a password-protected file is left out", /password/.test(why(/locked\.png/)));
ok("a zip inside the zip is left out with what to do", /zip inside the zip/.test(why(/more\.zip/)));
ok("an unknown file type is left out", /not a kind of file/.test(why(/notes\.docx/)));
ok("Mac and system junk is ignored without a fuss", !plan.skipped.some((s) => /__MACOSX|\.DS_Store/.test(s.name)));
ok("🔴 every file is accounted for (used, left out with a reason, or junk)",
  [plan.logo, ...plan.photos, ...plan.videos, plan.pdf, ...plan.fonts, ...plan.texts].filter(Boolean).length + plan.skipped.length === PACK.length - 2);
ok("every left-out file says why", plan.skipped.every((s) => s.why && s.why.length > 8));
ok("at most 40 photos and 6 videos in one go, the rest listed",
  (() => { const many = OS.bkSortPack(Array.from({ length: 45 }, (_, i) => ({ path: `p${i}.jpg`, size: 10 })).concat(Array.from({ length: 8 }, (_, i) => ({ path: `v${i}.mp4`, size: 10 }))));
    return many.photos.length === 40 && many.videos.length === 6 && many.skipped.length === 7; })());
ok("a video over 50 MB is left out", /50 MB/.test((OS.bkSortPack([{ path: "big.mov", size: 60e6 }]).skipped[0] || {}).why || ""));

// Colours written down
ok("🔴 colour codes in a text file are found, in order, without repeats", OS.bkTextColors("Main: #1d4ed8\nSecond rgb(245, 158, 11)\naccent #0F172A and again #1D4ED8").join(",") === "#1D4ED8,#F59E0B,#0F172A");
ok("a 4-digit code or a stray # is not taken as a colour", OS.bkTextColors("#abcd #12 issue #5").length === 0);

// Fonts
const infos = [];
for (const e of plan.fonts) { const file = await e.get(); infos.push({ ...(await OS.bkFontInfo(file)), file, ext: file.name.split(".").pop().toLowerCase(), path: e.path }); }
const info = (n) => infos.find((i) => i.path.endsWith(n));
ok("🔴 a TTF says its own family and weight", info("Montserrat-Bold.ttf").family === "Montserrat" && info("Montserrat-Bold.ttf").weight === 700 && !info("Montserrat-Bold.ttf").italic);
ok("a WOFF (packed tables) is read the same", info("Montserrat-Bold.woff").family === "Montserrat" && info("Montserrat-Bold.woff").weight === 700);
ok("🔴 a WOFF's packed tables are unpacked (its weight comes from inside, not the name)", (await OS.bkFontInfo(new File([makeFont("Montserrat", "Bold", 700, { woff: true })], "mf.woff"))).weight === 700);
ok("a WOFF2 is read from its file name", info("Inter-SemiBold.woff2").family === "Inter" && info("Inter-SemiBold.woff2").weight === 600 && info("Inter-Italic.woff2").italic === true);
ok("the name inside the file wins over a misleading file name", (await OS.bkFontInfo(new File([makeFont("Playfair Display", "Regular", 400)], "pf.ttf"))).family === "Playfair Display");
ok("an italic font file is known as italic", (await OS.bkFontInfo(new File([makeFont("Lora", "Italic", 400, { italic: true })], "Lora.ttf"))).italic === true);
ok("a variable font covers every weight", (await OS.bkFontInfo(new File([makeFont("Inter", "Regular", 400, { variable: true })], "Inter.ttf"))).weight === "100 900");
const N = (f) => OS.bkFontFromName(f);
ok("file names are read: family, weight, italic", N("OpenSans-SemiBoldItalic.otf").family === "Open Sans" && N("OpenSans-SemiBoldItalic.otf").weight === 600 && N("OpenSans-SemiBoldItalic.otf").italic
  && N("Montserrat-ExtraLight.ttf").weight === 200 && N("Roboto_Black.woff2").weight === 900 && N("Lato.ttf").family === "Lato" && N("Lato.ttf").weight === 400);
ok("a variable font's file name is read", N("Inter[wght].ttf").family === "Inter" && N("Inter[wght].ttf").weight === "100 900" && N("Inter-VariableFont_opsz,wght.ttf").family === "Inter");
ok("a garbage font file falls back to its name instead of failing", (await OS.bkFontInfo(new File(["nonsense"], "Raleway-Medium.ttf"))).family === "Raleway");
ok("family names are made safe for the page", OS.bkFamily(`Evil"};body{x:1`) === "Evil body x 1" && OS.bkFamily("123 Font") === "");
const fp = OS.bkPickFonts(infos);
ok("🔴 two typefaces at most: body text is the fuller family", fp.families.length === 2 && fp.body === "Inter", JSON.stringify([fp.heading, fp.body]));
ok("the heading is the other one, never a third", fp.heading === "Montserrat" || fp.heading === "Lobster");
ok("each weight once, in its best format (WOFF before TTF)", (() => { const m = fp.families.find((f) => f.family === "Montserrat"); return !m || (m.files.length === 1 && m.files[0].ext === "woff"); })());
ok("🔴 an italic never stands in for the upright weight, even listed first", OS.bkPickFonts([{ family: "Inter", weight: 400, ext: "woff2", italic: true }, { family: "Inter", weight: 400, ext: "ttf" }]).families[0].files.every((x) => !x.italic));
ok("italics are never used", fp.families.every((f) => f.files.every((x) => !x.italic)));
ok("a display face is chosen for headings", OS.bkPickFonts([{ family: "Inter", weight: 400, ext: "woff2" }, { family: "Inter", weight: 700, ext: "woff2" }, { family: "Bebas Display", weight: 400, ext: "ttf" }]).heading === "Bebas Display");
ok("🔴 a bold-only face goes on headings and the regular one on body text, whatever order they come in",
  ["Oswald,Inter", "Inter,Oswald"].every((order) => { const F = { Oswald: { family: "Oswald", weight: 700, ext: "ttf" }, Inter: { family: "Inter", weight: 400, ext: "woff2" } };
    const r = OS.bkPickFonts(order.split(",").map((n) => F[n])); return r.heading === "Oswald" && r.body === "Inter"; }));
ok("one family does both jobs", (() => { const r = OS.bkPickFonts([{ family: "Inter", weight: 400, ext: "ttf" }]); return r.heading === "Inter" && r.body === "Inter" && r.families.length === 1; })());
ok("no fonts gives nothing, not an error", OS.bkPickFonts([]).families.length === 0);

// ── 5. The pages draw the uploaded files ──
const { brandFonts } = await import("../netlify/lib/brand-style.mjs");
const FILES = [{ family: "Montserrat", weight: 700, url: "https://x.supabase.co/storage/v1/object/public/client-media/a/font/1-Montserrat-Bold.woff" },
  { family: "Inter", weight: "100 900", url: "https://x.supabase.co/storage/v1/object/public/client-media/a/font/2-Inter.woff2" }];
const BF = brandFonts({ brandKit: { headingFont: "Montserrat", bodyFont: "Inter", fontFiles: FILES } });
ok("🔴 an uploaded font becomes an @font-face", /@font-face\{font-family:'Montserrat';src:url\("https:[^"]+Montserrat-Bold\.woff"\) format\("woff"\);font-weight:700/.test(BF.faces) && /format\("woff2"\);font-weight:100 900/.test(BF.faces));
ok("and isn't also asked of Google Fonts", BF.hrefs.length === 0);
const mixed = brandFonts({ brandKit: { headingFont: "Montserrat", bodyFont: "Lato", fontFiles: FILES } });
ok("a typed font with no file still loads from Google", mixed.hrefs.some((h) => /family=Lato/.test(h)) && !mixed.hrefs.some((h) => /Montserrat/.test(h)));
ok("files for a font that isn't chosen do nothing", !brandFonts({ brandKit: { headingFont: "Lato", fontFiles: FILES } }).faces);
const bad = brandFonts({ brandKit: { headingFont: "Montserrat", fontFiles: [
  { family: "Montserrat", weight: 700, url: "http://plain.example/f.woff" }, { family: "Montserrat", weight: 700, url: 'https://x.co/f.woff");}body{x:url("y' },
  { family: "Montserrat", weight: "bold;}x{", url: "https://x.co/ok.ttf" }, { family: "Montserrat", url: "https://x.co/page.html" }] } });
ok("🔴 nothing unsafe reaches the page (no http, no quotes, no stray CSS, only font files)", !/plain\.example|body\{x|page\.html|bold;/.test(bad.faces) && /ok\.ttf"\) format\("truetype"\);font-weight:400/.test(bad.faces));
ok("a business without font files renders exactly as before", brandFonts({ brandKit: { headingFont: "Lato" } }).faces === "" && brandFonts({}).hrefs.length === 0);

const { renderSite } = await import("../netlify/lib/site-render.mjs");
const { renderLandingPage } = await import("../netlify/functions/landing.mjs");
const { LANDING_DEMOS } = await import("../scripts/site-showcase-demo.mjs");
const demo = LANDING_DEMOS[0].demo;
const withFonts = { ...demo, brandKit: { ...(demo.brandKit || {}), headingFont: "Montserrat", bodyFont: "Inter", fontFiles: FILES } };
const site = renderSite(withFonts, "home", { base: "https://example.com/s" });
ok("🔴 the website draws the uploaded fonts", /<style>@font-face\{font-family:'Montserrat'/.test(site) && /'Montserrat',/.test(site));
const lp = renderLandingPage(withFonts);
ok("🔴 the landing page draws them too", /<style>@font-face\{font-family:'Montserrat'/.test(lp) && /'Inter',/.test(lp));
ok("pages without font files carry no @font-face from the kit", !/@font-face\{font-family:'Montserrat'/.test(renderSite(demo, "home", { base: "https://example.com/s" })));

// ── 6. Saving keeps them ──
const { applyBrandKit, cleanBrandKit } = await import("../netlify/lib/brand-read.mjs");
const saved = applyBrandKit({ brandKit: { primary: "#111111", fontFiles: FILES } }, cleanBrandKit({ primary: "#1D4ED8", headingFont: "Montserrat" }).kit);
ok("🔴 a kit saved from the client portal keeps the uploaded font files", saved.brandKit.fontFiles === FILES && saved.brandKit.primary === "#1D4ED8");
ok("🔴 a kit saved from the OS card keeps them", /const brandKit = \{ \.\.\.\(client\.brandKit \|\| \{\}\), primary,/.test(UI));
const card = UI.slice(UI.indexOf("function BrandKitCard("), UI.indexOf("// ─── CUSTOMER EMAILS (owned businesses)"));
ok("adding the pack keeps earlier font files of other families", /keptFiles = \(k\.fontFiles\|\|\[\]\)\.filter/.test(card));

// ── 7. Nothing in the wrong place, nothing before the button ──
ok("🔴 font files are uploaded outside the photo library", /bkUpload\(client, f\.file, "font", \{ confirm:false \}\)/.test(card));
ok("the brand guide is read the same way as before, outside the library", /bkUpload\(client, pf, "brand-file", \{ confirm:false \}\)/.test(card));
ok("🔴 reading the pack adds nothing: the only library uploads are inside addPack", (() => {
  const read = card.slice(card.indexOf("const readPack = async"), card.indexOf("const addPack = async"));
  return !/bkUpload\(client, [^,]+, "(photo|video|logo)"/.test(read) && !/onUpdate\(/.test(read); })());
ok("the add button only exists on the 'here's what was found' panel", /\{pack&&\(\(\)=>\{[\s\S]*onClick=\{addPack\}/.test(card) && (card.match(/onClick=\{addPack\}/g) || []).length === 1);
ok("he can untick any part and swap the two fonts", /type="checkbox" checked=\{!!P\.use\[f\]\}/.test(card) && /heading:x\.body,body:x\.heading/.test(card));
ok("the drop box takes a zip, a folder, or many files", /accept="\.zip,application\/zip,image\/\*,video\/\*,\.pdf/.test(card) && /bkDropFiles\(dt\)\.then\(readPack\)/.test(card) && /<input type="file" multiple/.test(card));
ok("the card is on his own businesses (and clients' Assets)", /isOwned\(client\)&&<BrandKitCard/.test(UI));

if (fails.length) { for (const f of fails) console.error("  FAIL  " + f); console.log(`verify-brand-pack: ${pass} passed, ${fails.length} failed`); process.exit(1); }
console.log(`verify-brand-pack: ${pass} passed, 0 failed`);
