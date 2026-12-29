// A WEBSITE THE AI BUILDS FROM SCRATCH (Bryson, 2026-12-29: "i need you to do a massive update to the webiste builder ai
// ... its not doing what i want" and "its using the templates we normally have for clients unless they pay for custom
// built and its not changing them or making anything custom"). KB `site-custom-build`.
//
// The first custom look (site-design.mjs) only restyled our three templates, so every "custom" site still had a
// template's layout. Now the AI writes each page's OWN HTML: its own layout, sections and markup, styled by its own
// stylesheet. Two things keep that from breaking the rules every website we make must follow:
//  1. cleanCustomHtml below REBUILDS whatever it wrote from an allowlist of tags, attributes and addresses. Nothing it
//     writes can run a script, load a frame, post a form, link back to BoldLine or to a relative address, show a photo
//     or video that isn't the business's own, or carry a dash or an emoji. It runs when the AI answers AND every time a
//     page is drawn, because the OS saves the record itself and a page must never trust what is stored.
//  2. The working parts are never written by the AI. It places tokens such as {{booking}} or {{reviews}} and the page
//     draws the real thing: the booking widget, the contact form, every review, every service area, the packages and
//     their add-ons, the before and after sliders. A page that leaves out something it must show gets it added at the
//     end (site-render customBody), so the safety check before a site goes live (siteMissing) still passes.
// The header (logo, menu, phone, main button) and the footer stay ours and are restyled by its stylesheet, so the phone
// menu, the logo rules and the contact details keep working on every page.
//
// Stored on `website.design.pages` = { home, services, about, reviews, contact, book, "x-<slug>": html }. A page with no
// entry is drawn by the base design underneath, in the custom look.

export const MAX_PAGE_HTML = 60000;
export const CUSTOM_PAGE_IDS = ["home", "services", "about", "reviews", "contact", "book"];
export const customPageOk = (id) => CUSTOM_PAGE_IDS.includes(id) || /^x-[a-z0-9][a-z0-9-]{0,47}$/.test(String(id || ""));

// ── What it may place ────────────────────────────────────────────────────────────────────────────
// Each token is replaced by the real thing when the page is drawn. `inline` ones are words, safe anywhere (even inside an
// SVG); the others are whole blocks and belong in a section or div of their own.
export const CUSTOM_TOKENS = {
  name: { inline: true, says: "the business name" },
  phone: { inline: true, says: "their phone number, as words" },
  email: { inline: true, says: "their email address, as words" },
  year: { inline: true, says: "this year" },
  eyebrow: { inline: true, says: "the small line above the headline (Words tab)" },
  headline: { inline: true, says: "the main headline (Words tab)" },
  subline: { inline: true, says: "the line under the headline (Words tab)" },
  cta_headline: { inline: true, says: "the closing headline (Words tab)" },
  cta_sub: { inline: true, says: "the closing line (Words tab)" },
  about_headline: { inline: true, says: "the About headline (Words tab)" },
  area: { inline: true, says: "every town they serve, in one sentence" },
  logo: { says: "their logo, cut out of its background (it never gets a box)" },
  cta: { says: "the main button, already pointing where this business takes customers (booking, a call or the form), class btn" },
  cta_call: { says: "a Call button with their number, class btn ghost (empty with no phone)" },
  rating: { says: "their real star rating chip (empty when they have none)" },
  services: { says: "every service with its photo, short line and full description" },
  services_brief: { says: "every service, name and short line only" },
  packages: { says: "every booking package with its price, time, description and photo" },
  addons: { says: "every add-on with its price" },
  story: { says: "the About story, every paragraph" },
  team: { says: "the people (Meet the team / owner), with photos, roles and bios" },
  why: { says: "the reasons to choose them" },
  steps: { says: "how it works, as numbered steps" },
  faq: { says: "the questions and answers, each one opens on a tap" },
  reviews: { says: "every real review they have" },
  review_links: { says: "buttons to read their Google reviews and leave one (empty when not set)" },
  areas: { says: "every town they serve, as a list" },
  gallery: { says: "every photo of their work, as a grid that fits any count" },
  before_after: { says: "their before and after photos as sliders visitors drag (empty when none)" },
  contact_form: { says: "the quote form that sends to their leads, or a big Call button when they take calls only" },
  contact_info: { says: "how to reach them: phone, email, address, hours" },
  map: { says: "a map of their address (empty without a street address)" },
  hours: { says: "their opening hours, one line per day" },
  booking: { says: "the booking system: pick a package, add-ons, a day and a time, then details. Book page only" },
};
// The markup each block token draws, so a stylesheet can style it.
export const TOKEN_MARKUP = `{{logo}} <img class="x-logo">
{{cta}} <a class="btn x-cta"><span class="bt"><span>words</span></span></a>    {{cta_call}} <a class="btn ghost x-call">
{{rating}} <span class="rate"><span class="st">stars</span>4.9 <small>from 32 Google reviews</small></span>
{{services}} <div class="x-services"><article class="x-service rv"><div class="x-service-ph"><img></div><h3>name</h3><p class="x-blurb">short</p><p class="x-detail">full</p></article>...</div>
{{services_brief}} <div class="x-services x-brief"><article class="x-service rv"><h3>name</h3><p class="x-blurb">short</p></article>...</div>
{{packages}} <div class="x-packages"><section class="x-group"><h3 class="x-group-h">group</h3><div class="x-group-list"><article class="x-package rv"><div class="x-package-ph"><img></div><h4>name</h4><p class="x-price">$</p><p class="x-time">about 2 hours</p><p class="x-desc">words</p></article>...</div></section>...</div>
{{addons}} <div class="x-addons"><h3>Add-ons</h3><ul><li><span class="x-addon">name</span><span class="x-price">$</span><span class="x-desc">words</span></li>...</ul></div>
{{story}} <div class="x-story"><p class="rv">paragraph</p>...</div>
{{team}} <div class="x-team"><figure class="x-person rv"><div class="x-person-ph"><img></div><figcaption><h3>name</h3><p class="x-role">role</p><p class="x-bio">bio</p></figcaption></figure>...</div>
{{why}} <div class="x-why"><div class="x-why-item rv"><h3>title</h3><p>words</p></div>...</div>
{{steps}} <ol class="x-steps"><li class="rv"><h3>title</h3><p>words</p></li>...</ol>
{{faq}} <div class="x-faq"><details class="rv"><summary>question</summary><p>answer</p></details>...</div>
{{reviews}} <div class="x-reviews"><figure class="x-review rv"><div class="x-stars">stars</div><blockquote>words</blockquote><figcaption>name</figcaption></figure>...</div>
{{review_links}} <div class="x-review-links"><a class="btn">...</a><a class="btn ghost">...</a></div>
{{areas}} <ul class="x-areas"><li>town</li>...</ul>
{{gallery}} <div class="x-gallery"><figure class="rv"><img></figure>...</div>
{{before_after}} <section class="ba-sec"><div class="ba-top"><h2>..</h2><p>..</p></div><div class="ba-grid"><figure class="ba-item">slider</figure>...</div></section>
{{contact_form}} <div class="x-form"><form class="form"><label>Your name<input></label>...<button class="btn">send</button></form><div class="thanks">..</div></div>
{{contact_info}} <dl class="info x-info"><dt>Call</dt><dd><a>number</a></dd>...</dl>
{{map}} <iframe class="map x-map">   {{hours}} <p class="x-hours">Mon 8am to 5pm<br>...</p>
{{booking}} <div class="x-booking"><div class="bk">the booking steps, one at a time under a progress bar (.bk-prog, .bk-bar), each with Back (.bk-back) and Continue (.bk-next): vehicle size cards .bk-s (when the business asks), package cards .bk-p, How often choices .bk-o, add-ons .bk-a (pick-one groups .bk-one), calendar .bk-d, times .bk-t, details form. Headings .bk-h, sub-headings .bk-g</div></div>`;

// Links it may write as href: a page of the site, a section on the same page, or one of these.
export const HREF_TOKENS = ["book_link", "phone_link", "email_link"];

// ── Cleaning what it wrote ───────────────────────────────────────────────────────────────────────
const HTML_TAGS = new Set(("a abbr article aside b blockquote br caption cite dd del details div dl dt em figcaption figure footer "
  + "h1 h2 h3 h4 h5 h6 header hgroup i img input ins label li mark nav ol p q s section small source span strong sub summary "
  + "sup table tbody td tfoot th thead time tr u ul video").split(" "));
const SVG_CASE = { lineargradient: "linearGradient", radialgradient: "radialGradient", clippath: "clipPath", fegaussianblur: "feGaussianBlur",
  feturbulence: "feTurbulence", fedisplacementmap: "feDisplacementMap", fecolormatrix: "feColorMatrix", feoffset: "feOffset", femerge: "feMerge",
  femergenode: "feMergeNode", feblend: "feBlend", fecomposite: "feComposite", feflood: "feFlood" };
const SVG_TAGS = new Set(["svg", "g", "path", "circle", "ellipse", "rect", "line", "polyline", "polygon", "defs", "stop", "mask", "pattern",
  "symbol", "use", "text", "tspan", "filter", ...Object.keys(SVG_CASE)]);
// Gone together with everything inside them. A script, a frame, a form or a button it wrote would either run code or do
// nothing at all on a real page; SVG animation can rewrite a link to a script, and foreignObject smuggles HTML into a drawing.
const DROP_ALL = new Set(["script", "style", "iframe", "object", "embed", "noscript", "template", "textarea", "title", "xmp", "plaintext",
  "noembed", "noframes", "frameset", "frame", "applet", "head", "form", "select", "button", "math", "foreignobject", "animate",
  "animatemotion", "animatetransform", "set", "audio", "canvas", "dialog", "portal", "slot", "datalist", "output", "meter", "progress", "marquee"]);
const VOID = new Set(["br", "img", "input", "source", "wbr"]);
// Class names our page script acts on. Written by the AI they would set off our scroll scenes, the menu or the header.
const RESERVED_CLASS = new Set(["hl", "ln", "fill", "rail", "track", "rc", "stk", "sk", "cn-img", "cn-ph", "cn-sc", "burger", "mnav", "veil",
  "marq", "tr", "hd", "ft", "pill", "close", "ch", "pn", "w", "bt", "brand", "nav", "open", "solid", "hide", "js", "mo", "in"]);
// Ids our own scripts look for (the form, the booking widget).
const RESERVED_ID = /^(sf|sthx|bk|bl-|x-)/i;

const GLOBAL_ATTRS = new Set(["class", "id", "title", "role", "hidden", "lang", "dir", "tabindex"]);
const TAG_ATTRS = {
  a: ["href", "target", "rel"], img: ["src", "alt", "width", "height", "loading", "decoding"], video: ["src", "poster", "controls", "muted",
    "autoplay", "loop", "playsinline", "preload", "width", "height"], source: ["src", "type"], input: ["type", "name", "checked", "value"],
  label: ["for"], details: ["open"], td: ["colspan", "rowspan"], th: ["colspan", "rowspan", "scope"], time: ["datetime"], ol: ["start", "reversed"],
};
const SVG_ATTRS = new Set(["viewbox", "xmlns", "fill", "stroke", "stroke-width", "stroke-linecap", "stroke-linejoin", "stroke-dasharray",
  "stroke-dashoffset", "stroke-opacity", "stroke-miterlimit", "fill-opacity", "fill-rule", "clip-rule", "opacity", "d", "cx", "cy", "r", "rx", "ry",
  "x", "y", "x1", "y1", "x2", "y2", "width", "height", "points", "transform", "offset", "stop-color", "stop-opacity", "gradientunits",
  "gradienttransform", "patternunits", "patterntransform", "preserveaspectratio", "clip-path", "mask", "filter", "stddeviation", "in", "in2",
  "result", "values", "mode", "operator", "k1", "k2", "k3", "k4", "basefrequency", "numoctaves", "seed", "scale", "xchannelselector",
  "ychannelselector", "dx", "dy", "flood-color", "flood-opacity", "text-anchor", "font-size", "font-weight", "letter-spacing",
  "dominant-baseline", "pathlength", "vector-effect", "focusable", "href", "fx", "fy", "spreadmethod", "maskunits", "filterunits",
  "primitiveunits", "type"]);
const SVG_ATTR_CASE = { viewbox: "viewBox", gradientunits: "gradientUnits", gradienttransform: "gradientTransform", patternunits: "patternUnits",
  patterntransform: "patternTransform", preserveaspectratio: "preserveAspectRatio", stddeviation: "stdDeviation", basefrequency: "baseFrequency",
  numoctaves: "numOctaves", xchannelselector: "xChannelSelector", ychannelselector: "yChannelSelector", pathlength: "pathLength",
  spreadmethod: "spreadMethod", maskunits: "maskUnits", filterunits: "filterUnits", primitiveunits: "primitiveUnits" };

const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: "\u00A0", copy: "\u00A9", reg: "\u00AE", trade: "\u2122", hellip: "\u2026",
  mdash: "\u2014", ndash: "\u2013", rsquo: "\u2019", lsquo: "\u2018", rdquo: "\u201D", ldquo: "\u201C", middot: "\u00B7", bull: "\u2022",
  times: "\u00D7", star: "\u2606", starf: "\u2605", check: "\u2713", rarr: "\u2192", larr: "\u2190", darr: "\u2193", uarr: "\u2191", deg: "\u00B0", frac12: "\u00BD" };
const decode = (s) => String(s).replace(/&(#x[0-9a-f]{1,6}|#[0-9]{1,7}|[a-z][a-z0-9]{1,15});?/gi, (m, e) => {
  if (e[0] === "#") { const n = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
    return n > 0 && n < 0x110000 && !(n >= 0xD800 && n <= 0xDFFF) ? String.fromCodePoint(n) : ""; }
  return Object.prototype.hasOwnProperty.call(ENT, e.toLowerCase()) ? ENT[e.toLowerCase()] : m;
});
const escText = (s) => String(s).replace(/&(?!(?:[a-z][a-z0-9]{1,15}|#[0-9]{1,7}|#x[0-9a-f]{1,6});)/gi, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const escAttr = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
// The house writing rules on every word a visitor reads: no dashes between words, no emojis (★ and ✓ are typography
// and stay), never the agency's name.
const houseWords = (s) => String(s)
  .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
  .replace(/\s*[\u2014\u2013]\s*/g, ", ").replace(/[ \t]+-{1,2}[ \t]+/g, ", ").replace(/\p{Extended_Pictographic}/gu, "").replace(/[\uFE0F\u200D]/g, "")
  .replace(/bold\s*line(\s*media)?/gi, "");

const TOKEN_RE = /\{\{\s*([a-z_]+)\s*\}\}/gi;
// Text: tokens it may use stay exactly as {{name}}; any other braces go.
function cleanText(raw, inSvg) {
  const t = houseWords(decode(raw));
  const out = t.replace(/\{\{\s*([a-z_]+)\s*\}\}|\{\{|\}\}/gi, (m, name) => {
    const k = String(name || "").toLowerCase();
    if (!k || !CUSTOM_TOKENS[k]) return "";
    if (inSvg && !CUSTOM_TOKENS[k].inline) return "";
    return `\u0001${k}\u0002`;
  });
  return escText(out).replace(/\u0001([a-z_]+)\u0002/g, "{{$1}}");
}

// Where a link may go. Returns the cleaned href (tokens kept as tokens), or "" to drop it.
function cleanHref(v) {
  const s = decode(v).trim();
  let m;
  if ((m = s.match(/^\{\{\s*link\s*:\s*([a-z0-9-]{1,50})\s*\}\}$/i))) return `{{link:${m[1].toLowerCase()}}}`;
  if ((m = s.match(/^\{\{\s*(book_link|phone_link|email_link)\s*\}\}$/i))) return `{{${m[1].toLowerCase()}}}`;
  // A section on the same page. Stored as a token and drawn as this page's own full address plus the #, so the site never
  // carries a relative link (the rule: a relative link resolves against whatever document holds it, the OS in a preview).
  // 🔴 Every page is cleaned again each time it is drawn, so whatever this returns must come back unchanged (an anchor
  // stored as a token stays one; verify-site-custom-pages cleans every sample page twice).
  if ((m = s.match(/^#([A-Za-z][\w-]{0,60})$/)) || (m = s.match(/^\{\{\s*anchor\s*:\s*([A-Za-z][\w-]{0,60})\s*\}\}$/))) return `{{anchor:${m[1]}}}`;
  // A phone link is the number alone: digits and a leading plus.
  if ((m = s.match(/^(tel|sms):(\+?[\d\-(). ]{3,24})$/i))) { const n = m[2].replace(/[^\d+]/g, "").replace(/(?!^)\+/g, ""); return /\d{3,}/.test(n) ? `${m[1].toLowerCase()}:${n}` : ""; }
  if (/[\s\u0000-\u001F\u007F]/.test(s)) return "";
  if (/^mailto:[^\s@<>"'\\]+@[^\s@<>"'\\]+\.[a-z]{2,}$/i.test(s)) return s;
  if (/^https:\/\//i.test(s)) {
    let u; try { u = new URL(s); } catch (e) { return ""; }
    if (u.protocol !== "https:" || u.username || u.password || /boldline/i.test(u.hostname) || /boldline/i.test(u.href)) return "";
    return u.href;
  }
  return "";
}
// SVG values: numbers, colours and the like. A url() may only point at a drawing on the same page.
const svgValue = (v) => { const s = decode(v).replace(/[\u0000-\u001F]/g, " ").trim();
  if (/javascript|vbscript|data:|expression|<|>/i.test(s)) return null;
  if (/url\(/i.test(s) && !/^url\(\s*#[\w-]+\s*\)$/i.test(s)) return null;
  return s.slice(0, 4000); };

// Parse a start tag's attributes. Quoted values may hold ">" and spaces.
function parseAttrs(src) {
  const out = []; const re = /([^\s"'<>\/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g; let m;
  while ((m = re.exec(src))) out.push([m[1].toLowerCase(), m[2] != null ? m[2] : m[3] != null ? m[3] : m[4] != null ? m[4] : ""]);
  return out;
}
// Where a start tag ends: the first ">" outside quotes.
function tagEnd(s, i) {
  let q = "";
  for (let j = i; j < s.length; j++) { const c = s[j]; if (q) { if (c === q) q = ""; } else if (c === '"' || c === "'") q = c; else if (c === ">") return j; }
  return -1;
}

function cleanAttrs(tag, attrs, ctx) {
  const svg = SVG_TAGS.has(tag), allow = TAG_ATTRS[tag] || [], out = [], seen = new Set();
  let page = "";
  for (const [name, raw] of attrs) {
    if (seen.has(name) || /^on/i.test(name) || name === "style" || name === "srcset" || name === "sizes" || name === "srcdoc" || name.startsWith("data-") || name === "formaction" || name === "action") continue;
    seen.add(name);
    let v = null;
    if (name === "class") { const cls = decode(raw).split(/\s+/).filter((c) => /^[A-Za-z_][\w-]{0,59}$/.test(c) && !RESERVED_CLASS.has(c.toLowerCase())).slice(0, 20); if (cls.length) v = cls.join(" "); }
    else if (name === "id") { const id = decode(raw).trim(); if (/^[A-Za-z][\w-]{0,60}$/.test(id) && !RESERVED_ID.test(id)) v = id; }
    else if (name === "tabindex") { if (/^(-1|0)$/.test(raw.trim())) v = raw.trim(); }
    else if (name.startsWith("aria-") && /^aria-[a-z]{2,20}$/.test(name)) { v = houseWords(decode(raw)).replace(/\{\{|\}\}/g, "").slice(0, 200); }
    else if (name === "href" && tag === "a") { const h = cleanHref(raw); if (h) { v = h; const m = h.match(/^\{\{link:([a-z0-9-]+)\}\}$/); if (m) page = m[1]; } }
    else if (name === "href" && tag === "use") { const s = decode(raw).trim(); if (/^#[A-Za-z][\w-]{0,60}$/.test(s)) v = s; }
    else if ((name === "src" || name === "poster") && (tag === "img" || tag === "video" || tag === "source")) {
      const s = decode(raw).trim(); if ((tag === "img" || name === "poster" ? ctx.okPhotos : ctx.okMedia).has(s)) v = s; else if (name === "src") return null;
    }
    else if (name === "target") { if (decode(raw).trim() === "_blank") v = "_blank"; }
    else if (name === "rel") { v = decode(raw).split(/\s+/).filter((r) => /^(noopener|noreferrer|nofollow)$/i.test(r)).join(" "); if (!v) v = null; }
    else if (name === "type" && tag === "input") { const t = decode(raw).trim().toLowerCase(); if (t === "checkbox" || t === "radio") v = t; else return null; }
    else if (name === "type" && tag === "source") { const t = decode(raw).trim().toLowerCase(); if (/^video\/[a-z0-9.+-]{1,20}$/.test(t)) v = t; }
    else if (["alt", "title"].includes(name)) v = houseWords(decode(raw)).replace(/\{\{|\}\}/g, "").slice(0, 300);
    else if (["controls", "muted", "autoplay", "loop", "playsinline", "checked", "hidden", "open", "reversed"].includes(name)) v = "";
    else if (["width", "height", "colspan", "rowspan", "start"].includes(name) && !svg) { if (/^\d{1,5}$/.test(raw.trim())) v = raw.trim(); }
    else if (["loading"].includes(name)) { if (/^(lazy|eager)$/.test(raw.trim())) v = raw.trim(); }
    else if (["decoding"].includes(name)) { if (/^(async|sync|auto)$/.test(raw.trim())) v = raw.trim(); }
    else if (["preload"].includes(name)) { if (/^(none|metadata|auto)$/.test(raw.trim())) v = raw.trim(); }
    else if (["for", "name", "value", "scope", "datetime", "lang", "dir", "role"].includes(name) && (allow.includes(name) || GLOBAL_ATTRS.has(name))) { const s = decode(raw).trim(); if (/^[\w .:+\-/]{0,80}$/.test(s)) v = s; }
    else if (svg && SVG_ATTRS.has(name) && name !== "href") { v = svgValue(raw); if (name === "type" && !/^[a-zA-Z]{1,20}$/.test(v || "")) v = null; }
    if (v == null) continue;
    const key = svg ? (SVG_ATTR_CASE[name] || name) : name;
    out.push(v === "" && !["alt", "value"].includes(name) ? key : `${key}="${escAttr(v)}"`);
  }
  // A text box with no form behind it would only collect words nobody receives: tick boxes and radio buttons only (for
  // a menu or a tab that opens without a script).
  if (tag === "input" && !out.some((a) => /^type="(checkbox|radio)"$/.test(a))) return null;
  if (tag === "a" && out.some((a) => a === 'target="_blank"') && !out.some((a) => a.startsWith("rel="))) out.push('rel="noopener"');
  if (page) out.push(`data-page="${escAttr(page)}"`);
  if (tag === "img" && !out.some((a) => a.startsWith("alt="))) out.push('alt=""');
  if (tag === "img" && !out.some((a) => a.startsWith("loading="))) out.push('loading="lazy"');
  return out;
}

// The AI's page, made safe to put on a website. `okPhotos` are the photo addresses it was given (their own and the
// background ones), `okMedia` adds their videos. Returns "" when nothing usable is left.
export function cleanCustomHtml(html0, { okPhotos = [], okMedia = [] } = {}) {
  const all = String(html0 == null ? "" : html0);
  const ctx = { okPhotos: new Set(okPhotos.map((u) => String(u || "").trim()).filter(Boolean)),
    okMedia: new Set([...okPhotos, ...okMedia].map((u) => String(u || "").trim()).filter(Boolean)) };
  // The size limit is on what is stored: closing tags and escapes can make the cleaned page a little longer than what
  // went in, so it is cut shorter until it fits.
  let n = MAX_PAGE_HTML, html = cleanPass(all.slice(0, n), ctx);
  while (html.length > MAX_PAGE_HTML && n > 2000) { n = Math.floor((n * MAX_PAGE_HTML) / html.length) - 400; html = cleanPass(all.slice(0, n), ctx); }
  return html.length > MAX_PAGE_HTML ? "" : html;
}
function cleanPass(s, ctx) {
  const out = [], stack = []; let i = 0, tags = 0;
  const inSvg = () => stack.some((t) => t === "svg");
  while (i < s.length) {
    const lt = s.indexOf("<", i);
    if (lt < 0) { out.push(cleanText(s.slice(i), inSvg())); break; }
    if (lt > i) out.push(cleanText(s.slice(i, lt), inSvg()));
    if (s.startsWith("<!--", lt)) { const e = s.indexOf("-->", lt + 4); i = e < 0 ? s.length : e + 3; continue; }
    if (s[lt + 1] === "!" || s[lt + 1] === "?") { const e = s.indexOf(">", lt); i = e < 0 ? s.length : e + 1; continue; }
    const close = s[lt + 1] === "/";
    const nm = s.slice(lt + (close ? 2 : 1)).match(/^([a-zA-Z][a-zA-Z0-9:-]*)/);
    if (!nm) { out.push("&lt;"); i = lt + 1; continue; }
    const end = tagEnd(s, lt + 1);
    if (end < 0) { i = s.length; break; }
    const raw = nm[1].toLowerCase(), tag = raw.replace(/^svg:/, "");
    const selfClose = /\/\s*$/.test(s.slice(lt, end));
    i = end + 1;
    if (close) {
      const at = stack.lastIndexOf(tag);
      if (at >= 0) { while (stack.length > at) { const t = stack.pop(); out.push(`</${SVG_CASE[t] || t}>`); } }
      continue;
    }
    if (DROP_ALL.has(tag)) {
      if (!selfClose && !VOID.has(tag)) { const re = new RegExp(`<\\/\\s*(?:svg:)?${tag}\\s*>`, "ig"); re.lastIndex = i; const m = re.exec(s); i = m ? m.index + m[0].length : s.length; }
      continue;
    }
    const okTag = HTML_TAGS.has(tag) || (SVG_TAGS.has(tag) && (tag === "svg" || inSvg()));
    if (!okTag || ++tags > 5000 || stack.length >= 60) continue;   // the tag goes, its words stay
    const attrs = cleanAttrs(tag, parseAttrs(s.slice(lt + 1 + nm[1].length, end).replace(/\/\s*$/, "")), ctx);
    if (attrs === null) continue;   // an image or video that isn't theirs, or an input that isn't a tick box
    const T = SVG_CASE[tag] || tag;
    out.push(`<${T}${attrs.length ? " " + attrs.join(" ") : ""}>`);
    if (VOID.has(tag)) continue;
    if (selfClose && SVG_TAGS.has(tag)) { out.push(`</${T}>`); continue; }
    stack.push(tag);
  }
  while (stack.length) { const t = stack.pop(); out.push(`</${SVG_CASE[t] || t}>`); }
  const html = out.join("").trim();
  return /<[a-z]|\{\{[a-z_]+\}\}/i.test(html) || html.replace(/<[^>]+>/g, "").trim() ? html : "";
}

// The addresses it was given, for cleanCustomHtml: their own photos as stored and as a page serves them, the
// background photos, and their videos.
export function customUrls(cl, photos = []) {
  const lib = (cl && cl.mediaLibrary) || [];
  // A photo he switched off in the website editor never shows on the website, on a page the AI built either.
  const off = new Set(((cl && cl.website && cl.website.photoOff) || []).map((u) => String(u).split("?")[0]));
  const ph = new Set(), media = new Set();
  for (const p of photos) { if (p && p.url) ph.add(String(p.url)); if (p && p.raw) ph.add(String(p.raw)); }
  for (const m of lib) { const u = m && /^https:\/\//.test(String(m.url || "")) ? String(m.url) : ""; if (!u || off.has(u.split("?")[0])) continue;
    if (m.category === "video" || /\.(mp4|mov|webm|m4v)(\?|$)/i.test(u)) media.add(u); else ph.add(u); }
  return { okPhotos: [...ph], okMedia: [...media] };
}

// Defaults for the token pieces, BEFORE the AI's stylesheet so it can override every line. Lists centre and wrap, so
// one item or six sit right (the any-count rule), and nothing is wider than the screen.
export const CUSTOM_BASE_CSS = `main img,main video{max-width:100%;height:auto}main{overflow-wrap:break-word}
.x-logo{display:block;max-width:220px;max-height:90px;width:auto;height:auto;background:none;border:0;box-shadow:none}
.x-services,.x-packages .x-group-list,.x-team,.x-why,.x-reviews,.x-gallery{display:flex;flex-wrap:wrap;justify-content:center;gap:clamp(14px,2.4vw,28px)}
.x-service,.x-package,.x-person,.x-why-item,.x-review{flex:1 1 280px;max-width:440px;min-width:0;margin:0}
.x-gallery figure{flex:1 1 260px;max-width:520px;margin:0}.x-gallery img,.x-service-ph img,.x-package-ph img,.x-person-ph img{width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:var(--r,14px);display:block}
.x-person-ph img{aspect-ratio:4/5}.x-packages{display:grid;gap:clamp(22px,4vw,44px)}.x-group-h{margin-bottom:14px}
.x-price{font-weight:700}.x-time,.x-desc,.x-role,.x-blurb{opacity:.8}.x-addons ul{list-style:none;padding:0;margin:0;display:grid;gap:10px}
.x-addons li{display:flex;flex-wrap:wrap;gap:4px 14px;justify-content:space-between}.x-addons .x-desc{flex-basis:100%;font-size:.92em}
.x-steps{display:grid;gap:18px;padding-left:1.2em}.x-faq details{padding:14px 0}.x-faq summary{cursor:pointer;font-weight:600}
.x-areas{display:flex;flex-wrap:wrap;justify-content:center;gap:8px 18px;list-style:none;padding:0;margin:0}
.x-reviews blockquote{margin:0}.x-stars{letter-spacing:2px}.x-review-links{display:flex;flex-wrap:wrap;gap:12px;justify-content:center}
.x-map{width:100%;min-height:300px;border:0;border-radius:var(--r,14px)}.x-form,.x-booking{min-width:0}`;
