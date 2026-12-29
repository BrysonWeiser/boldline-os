// ─── A LOGO IS JUST THE LOGO, NEVER A BOX ────────────────────────────────────
//
// Bryson, 2026-12-07 (screenshot of Springbok's header, the logo sitting in a white rectangle on a cream bar):
// "make sure the logo is never like that where its a clear rectangle. it should just be the logo with no background
// even if they upload one with a background (unless the background is meant to be with the logo)".
//
// How: the browser (Bryson's OS in the background, and the client portal right after a logo upload) draws each logo
// onto a canvas, removes a plain light background that runs in from the edges, trims the empty margin, and uploads the
// result as a see-through PNG. The server records it in `logoClean` (keyed by the ORIGINAL address, so the upload is
// never touched and can be put back), and every page that shows the logo asks `cleanLogo` for the address to use.
//
// "Unless the background is meant to be with the logo": only a near-white, near-grey, even background is removed. A
// coloured or dark panel, a busy edge (a photo), or an image that is already see-through is left exactly as it is,
// and Bryson can put the original back per logo in the OS (Brand kit, "Keep its background"). Never runs on render, so
// a preview can never write anything (KB preview-safety). KB logo-cutout.
//
// The functions between the markers are written in plain old JavaScript because the very same text runs in the portal
// page (inlined from LOGO_CUTOUT_JS) and is copied into index.html, where tests/verify-logo-cutout.mjs checks it is
// identical, character for character.

// LOGO-CUTOUT-MIRROR-START
function blCutout(px, w, h) {
  var n = w * h, i, k, x, y, o;
  if (!n) return { changed: false, why: "empty" };
  var edge = [];
  for (x = 0; x < w; x++) { edge.push(x); if (h > 1) edge.push((h - 1) * w + x); }
  for (y = 1; y < h - 1; y++) { edge.push(y * w); if (w > 1) edge.push(y * w + w - 1); }
  var clear = 0, rs = [], gs = [], bs = [];
  for (k = 0; k < edge.length; k++) { o = edge[k] * 4; if (px[o + 3] < 32) clear++; else { rs.push(px[o]); gs.push(px[o + 1]); bs.push(px[o + 2]); } }
  if (clear > edge.length * 0.5) return { changed: false, why: "clear" };
  var med = function (a) { a.sort(function (p, q) { return p - q; }); return a[a.length >> 1]; };
  var R = med(rs), G = med(gs), B = med(bs), TOL = 34;
  var near = function (j) { var q = j * 4; return px[q + 3] < 32 || (Math.abs(px[q] - R) <= TOL && Math.abs(px[q + 1] - G) <= TOL && Math.abs(px[q + 2] - B) <= TOL); };
  var hits = 0;
  for (k = 0; k < edge.length; k++) if (near(edge[k])) hits++;
  if (hits < edge.length * 0.75) return { changed: false, why: "busy" };
  var lum = 0.299 * R + 0.587 * G + 0.114 * B, spread = Math.max(R, G, B) - Math.min(R, G, B);
  if (lum < 205 || spread > 45) return { changed: false, why: "designed" };
  var bg = new Uint8Array(n), stack = [];
  for (k = 0; k < edge.length; k++) if (!bg[edge[k]] && near(edge[k])) { bg[edge[k]] = 1; stack.push(edge[k]); }
  while (stack.length) {
    i = stack.pop(); x = i % w; y = (i - x) / w;
    if (x > 0 && !bg[i - 1] && near(i - 1)) { bg[i - 1] = 1; stack.push(i - 1); }
    if (x < w - 1 && !bg[i + 1] && near(i + 1)) { bg[i + 1] = 1; stack.push(i + 1); }
    if (y > 0 && !bg[i - w] && near(i - w)) { bg[i - w] = 1; stack.push(i - w); }
    if (y < h - 1 && !bg[i + w] && near(i + w)) { bg[i + w] = 1; stack.push(i + w); }
  }
  var gone = 0;
  for (i = 0; i < n; i++) if (bg[i]) gone++;
  if (gone < n * 0.03) return { changed: false, why: "none" };
  if (n - gone < 64) return { changed: false, why: "empty" };
  var cl = function (v) { return v < 0 ? 0 : v > 255 ? 255 : Math.round(v); };
  var dif = function (q) { return Math.max(Math.abs(px[q] - R), Math.abs(px[q + 1] - G), Math.abs(px[q + 2] - B)); };
  var rim = new Uint8Array(n), rims = [];
  for (i = 0; i < n; i++) {
    if (bg[i]) continue;
    x = i % w; y = (i - x) / w;
    if ((x > 0 && bg[i - 1]) || (x < w - 1 && bg[i + 1]) || (y > 0 && bg[i - w]) || (y < h - 1 && bg[i + w])) { rim[i] = 1; rims.push(i); }
  }
  for (k = 0; k < rims.length; k++) {
    i = rims[k]; x = i % w; y = (i - x) / w; o = i * 4;
    var s = -1, sd = 0, dx, dy, j;
    for (dy = -1; dy <= 1; dy++) for (dx = -1; dx <= 1; dx++) {
      if (x + dx < 0 || x + dx >= w || y + dy < 0 || y + dy >= h) continue;
      j = i + dy * w + dx;
      if (!bg[j] && !rim[j] && dif(j * 4) > sd) { sd = dif(j * 4); s = j * 4; }
    }
    var a;
    if (s >= 0) {
      var ch = 0, best = -1, c;
      for (c = 0; c < 3; c++) { var span = Math.abs(px[s + c] - [R, G, B][c]); if (span > best) { best = span; ch = c; } }
      a = best > 0 ? (px[o + ch] - [R, G, B][ch]) / (px[s + ch] - [R, G, B][ch]) : 1;
      a = a < 0.05 ? 0.05 : a > 1 ? 1 : a;
    } else a = Math.min(1, dif(o) / 96);
    if (a >= 1) continue;
    px[o] = cl((px[o] - R * (1 - a)) / a); px[o + 1] = cl((px[o + 1] - G * (1 - a)) / a); px[o + 2] = cl((px[o + 2] - B * (1 - a)) / a);
    px[o + 3] = Math.round(px[o + 3] * a);
  }
  var x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (i = 0; i < n; i++) {
    if (bg[i]) { px[i * 4 + 3] = 0; continue; }
    if (px[i * 4 + 3] < 16) continue;
    x = i % w; y = (i - x) / w;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  if (x1 < 0) return { changed: false, why: "empty" };
  var pad = Math.round(Math.max(x1 - x0, y1 - y0) * 0.02);
  x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(w - 1, x1 + pad); y1 = Math.min(h - 1, y1 + pad);
  return { changed: true, why: "cut", box: [x0, y0, x1 - x0 + 1, y1 - y0 + 1] };
}
function blLogoUrls(cl) {
  var c = cl || {}, out = [];
  var add = function (u) { u = String(u || ""); if (/^https:\/\//.test(u) && out.indexOf(u) < 0) out.push(u); };
  add((c.landingPage || {}).logo); add(c.brandLogo);
  (c.mediaLibrary || []).forEach(function (m) { if (m && m.url && (m.category === "logo" || (m.category === "photo" && m.both))) add(m.url); });
  add((c.brand || {}).logoUrl); add((c.siteBrand || {}).logo); add((c.brand || {}).iconUrl);
  return out;
}
function blLogoMark(token, body, done) {
  fetch("/.netlify/functions/media?action=logoclean&token=" + encodeURIComponent(token), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
    .then(function (r) { return r.json(); }).then(function (d) { if (done) done(d || { ok: false }); }).catch(function () { if (done) done({ ok: false }); });
}
function blLogoFix(token, from, done) {
  if (/\.svg(\?|#|$)/i.test(from)) { blLogoMark(token, { from: from, none: "svg" }, done); return; }
  var img = new globalThis.Image();
  img.crossOrigin = "anonymous";
  img.onerror = function () { if (done) done({ ok: false, unreadable: true }); };
  img.onload = function () {
    var cut, c, o;
    try {
      var w = img.naturalWidth, h = img.naturalHeight, mx = 1200;
      if (w > mx || h > mx) { if (w >= h) { h = Math.round(h * mx / w); w = mx; } else { w = Math.round(w * mx / h); h = mx; } }
      c = globalThis.document.createElement("canvas"); c.width = w; c.height = h;
      var x = c.getContext("2d"); x.drawImage(img, 0, 0, w, h);
      var d = x.getImageData(0, 0, w, h);
      cut = blCutout(d.data, w, h);
      if (cut.changed) { x.putImageData(d, 0, 0); o = globalThis.document.createElement("canvas"); o.width = cut.box[2]; o.height = cut.box[3]; o.getContext("2d").drawImage(c, cut.box[0], cut.box[1], cut.box[2], cut.box[3], 0, 0, cut.box[2], cut.box[3]); }
    } catch (e) { if (done) done({ ok: false, unreadable: true }); return; }
    if (!cut.changed) { blLogoMark(token, { from: from, none: cut.why }, done); return; }
    o.toBlob(function (b) {
      if (!b) { if (done) done({ ok: false }); return; }
      var q = "&token=" + encodeURIComponent(token);
      fetch("/.netlify/functions/media?action=sign" + q, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ filename: "logo-clear.png", category: "logo-clean" }) })
        .then(function (r) { return r.json(); })
        .then(function (s) {
          if (!s || !s.ok) throw 0;
          return fetch(s.signedUrl, { method: "PUT", headers: { "Content-Type": "image/png" }, body: b }).then(function (p) { if (!p.ok) throw 0; blLogoMark(token, { from: from, path: s.path }, done); });
        })
        .catch(function () { if (done) done({ ok: false }); });
    }, "image/png");
  };
  img.src = from + (from.indexOf("?") < 0 ? "?" : "&") + "blcut=1";
}
// LOGO-CUTOUT-MIRROR-END

export { blCutout, blLogoUrls };
// The same functions as page script, for the client portal.
export const LOGO_CUTOUT_JS = [blCutout, blLogoUrls, blLogoMark, blLogoFix].map((f) => f.toString()).join("\n");
export const logoUrlsOf = blLogoUrls;

// The address to show for a logo: its cleaned copy when there is one and Bryson hasn't asked to keep the background.
// 🔴 Found by Bryson, 2026-12-09 (Springbok's website showed the logo in a white box while the landing page didn't): the
// website normalised the address (spaces to %20) BEFORE the lookup, so it never found the clean copy. Match both forms.
const urlForms = (u) => { const a = String(u || ""); const out = [a]; try { out.push(new URL(a).toString()); } catch {} try { out.push(decodeURI(a)); } catch {} return out; };
export function cleanLogo(cl, url) {
  const map = (cl && cl.logoClean) || {};
  let e = null;
  if (url) { const want = new Set(urlForms(url)); for (const k of Object.keys(map)) if (urlForms(k).some((f) => want.has(f))) { e = map[k]; break; } }
  return e && e.url && !e.keep && /^https:\/\//.test(e.url) ? e.url : url;
}

// THE ONE LOGO (Bryson, 2026-12-09: "not only the landing pages but websites too ... the logo shouldn't have a background
// and needs to fit in with the site and the look"). The landing page and the website used to pick from the same places in
// a different order, so they could show two different files. Both use this: set on the page, uploaded, in the library,
// in the brand record, on their old website. Only https. Returns the address to SHOW (the clean copy when there is one).
// The logo the headers show, before cleaning. 🔴 "Header logo: Icon" (website.headerLogo, Bryson 2026-12-29: "im trying to
// have the ai replace the logo from the main logo to the icon logo") puts the icon in the header of the website AND the
// landing page, so the two page types still show the same logo (KB logo-roles). With no icon uploaded it is the main logo.
export function headerLogoRaw(cl, lib) {
  const c = cl || {}, h = (u) => (/^https:\/\//.test(String(u || "")) ? String(u) : "");
  const icon = (c.website || {}).headerLogo === "icon" ? h((c.brand || {}).iconUrl) : "";
  return icon || h((c.landingPage || {}).logo) || h(c.brandLogo) || h(lib && lib.url) || h((c.brand || {}).logoUrl) || h((c.siteBrand || {}).logo);
}
export function logoSourceOf(cl, lib) {
  const c = cl || {}, h = (u) => (/^https:\/\//.test(String(u || "")) ? String(u) : "");
  return h(cleanLogo(c, headerLogoRaw(c, lib)));
}
// Did Bryson choose "Keep its background" for the logo this client's pages show? Then the page leaves it exactly as it is.
export function logoKeptOf(cl, lib) {
  const c = cl || {};
  const raw = headerLogoRaw(c, lib);
  if (!raw) return false;
  const map = c.logoClean || {}, want = new Set(urlForms(raw));
  for (const k of Object.keys(map)) if (urlForms(k).some((f) => want.has(f))) return !!(map[k] && map[k].keep);
  return false;
}

// A LOGO THAT FITS THE HEADER IT SITS ON. Runs in the visitor's browser on the finished page. A dark logo on a dark header
// (or a light one on a light header) disappears once its box is gone, so it is shown in one flat colour that reads:
// white on dark, near black on light. A wide logo already spells the name, so the typed name beside it is hidden.
// Reads the logo through a SEPARATE image with crossOrigin, so a logo hosted without CORS still shows and is simply left
// as it is. The header's own text colour says whether it sits on dark or light, rechecked when it changes on scroll.
// No // comments inside: this ships to the client's own domain (KB preview-safety).
// 🔴 THE PAGE CLEANS ITS OWN LOGO TOO (Bryson, 2026-12-14, Springbok's website, the logo in a white box AGAIN: "ive had
// you fix this mulitple times so make sure now you make a note of it and check it"). The saved see-through copy is made
// by a sweep in the OS and looked up by address, and every time one link in that chain broke (an address rewritten, a
// logo moved, a sweep that never got to it) the box came back. So the finished page no longer depends on it:
//   1. The page reads the logo itself and, when it still has a plain light background, runs the SAME cutout (blCutout)
//      and swaps in the see-through result. Nothing is saved; it only changes what this visitor sees.
//   2. If the logo's host will not let the page read its pixels, a light header blends the box away instead
//      (mix-blend-mode: multiply turns white into the header's own colour and leaves the logo's colours alone).
//   3. Between the two: a host that will not share its pixels (an old website, a hosting service without the
//      header that allows it) is asked through OUR address instead (logoCopyURL, served by serveLogoCopy), which
//      fetches that client's own logo and nothing else, then step 1 runs on it.
// "Keep its background" (keep) switches all of it off. No // comments inside: this ships to the client's own domain.
export const logoFitJS = (sel, { keep = false, proxy = "" } = {}) => `(function(){var im=document.querySelector(${JSON.stringify(sel)});if(!im)return;var wrap=im.parentNode,tone=null,blend=false,KEEP=${keep ? "true" : "false"},PROXY=${JSON.stringify(/^\/\.netlify\/functions\/landing\?/.test(String(proxy)) ? String(proxy) : "")},tried=false;if(PROXY)PROXY=/^https?:$/.test(location.protocol)?location.origin+PROXY:"";
${blCutout.toString()}
function lum(c){var m=String(c).match(/\\d+(\\.\\d+)?/g);if(!m)return 1;return (0.2126*m[0]+0.7152*m[1]+0.0722*m[2])/255;}
function fit(){var darkBar=lum(getComputedStyle(wrap).color)>0.6;
im.style.mixBlendMode=blend&&!darkBar?'multiply':'';
if(tone===null)return;im.classList.toggle('lg-w',tone==='dark'&&darkBar);im.classList.toggle('lg-k',tone==='light'&&!darkBar);}
function watch(){var bar=im.closest('header,.hd,.hdr')||wrap;if(window.MutationObserver){var mo=new MutationObserver(fit);[bar,document.body,document.documentElement].forEach(function(el){mo.observe(el,{attributes:true,attributeFilter:['class','style','data-theme']});});}wrap.addEventListener('transitionend',fit);document.addEventListener('scroll',fit,{passive:true});[300,900,2000].forEach(function(t){setTimeout(fit,t);});fit();}
function shape(){if(im.naturalWidth&&im.naturalHeight&&im.naturalWidth/im.naturalHeight>=2.2&&wrap)wrap.classList.add('lg-wide');}
if(im.complete)shape();else im.addEventListener('load',shape);
function measure(cv){var w=64,h=Math.max(8,Math.round(64*cv.height/Math.max(1,cv.width)));var s=document.createElement('canvas');s.width=w;s.height=h;var x=s.getContext('2d');x.drawImage(cv,0,0,w,h);var d=x.getImageData(0,0,w,h).data,n=0,see=0,dk=0,lt=0;
for(var i=0;i<d.length;i+=4){if(d[i+3]<40){see++;continue;}if(d[i+3]<200)continue;var l=(0.2126*d[i]+0.7152*d[i+1]+0.0722*d[i+2])/255;n++;if(l<0.3)dk++;if(l>0.85)lt++;}
if(!n||see<(n+see)*0.08)return false;tone=dk/n>=0.25?'dark':lt/n>=0.25?'light':'mid';return true;}
var p=new Image();p.crossOrigin='anonymous';
p.onerror=function(){if(KEEP)return;if(PROXY&&!tried){tried=true;p.src=PROXY;return;}blend=true;watch();};
p.onload=function(){try{var w=p.naturalWidth,h=p.naturalHeight,mx=1200;if(!w||!h)return;if(w>mx||h>mx){if(w>=h){h=Math.round(h*mx/w);w=mx;}else{w=Math.round(w*mx/h);h=mx;}}
var c=document.createElement('canvas');c.width=w;c.height=h;var x=c.getContext('2d');x.drawImage(p,0,0,w,h);
if(!measure(c)&&!KEEP){var d=x.getImageData(0,0,w,h),cut=blCutout(d.data,w,h);
if(cut.changed){x.putImageData(d,0,0);var o=document.createElement('canvas');o.width=cut.box[2];o.height=cut.box[3];o.getContext('2d').drawImage(c,cut.box[0],cut.box[1],cut.box[2],cut.box[3],0,0,cut.box[2],cut.box[3]);
im.removeAttribute('srcset');im.src=o.toDataURL('image/png');im.setAttribute('data-lg','cut');measure(o);}}
watch();}catch(e){if(!KEEP){blend=true;watch();}}};
p.src=im.currentSrc||im.src;})();`;
// 🔴 A LOGO KEEPS ITS OWN COLOURS ON EVERY DESIGN (Bryson, 2026-12-20, Springbok's black logo painted white on the
// Showcase photo header: "make sure that no matter what type of website we are on the colors for their logo always stays
// the same"). It used to be repainted (flat white on a dark header, near black on a light one). Now a logo that would
// vanish keeps every colour and gets a soft glow that follows its own outline (no box, no edge): light behind dark ink
// (lg-w), dark behind light ink (lg-k). Only drop-shadow is allowed here: verify-logo-fit fails on any filter that
// changes a colour (brightness, invert, grayscale, sepia, saturate, hue-rotate, contrast).
export const LOGO_FIT_CSS = `.lg-w{filter:drop-shadow(0 0 1px rgba(255,255,255,.95)) drop-shadow(0 0 1px rgba(255,255,255,.9)) drop-shadow(0 0 10px rgba(255,255,255,.55))}.lg-k{filter:drop-shadow(0 0 1px rgba(0,0,0,.5)) drop-shadow(0 0 9px rgba(0,0,0,.35))}.lg-wide>span{display:none}`;

// What the server records. `rowId` is the client's row (their storage folder). Returns { next, dropped } or { error }.
export function applyLogoClean(cl, rowId, body, urlOf, now = new Date()) {
  const c = cl || {}, b = body || {};
  const from = String(b.from || "");
  const live = logoUrlsOf(c);
  if (!live.includes(from)) return { error: "That isn't one of this business's logos." };
  const map = {};
  for (const k of Object.keys(c.logoClean || {})) if (live.includes(k)) map[k] = c.logoClean[k];
  const prev = map[from] || {}, at = now.toISOString();
  if (b.keep !== undefined) {
    map[from] = { ...prev, at };
    if (b.keep) map[from].keep = true; else delete map[from].keep;
  } else if (b.path) {
    const p = String(b.path);
    if (!p.startsWith(`${rowId}/logo-clean/`) || p.includes("..")) return { error: "Invalid path" };
    map[from] = { url: urlOf(p), path: p, at, ...(prev.keep ? { keep: true } : {}) };
  } else if (b.none) {
    map[from] = { none: String(b.none).replace(/[^a-z]/g, "").slice(0, 20) || "none", at, ...(prev.keep ? { keep: true } : {}) };
  } else return { error: "Nothing to save." };
  return { next: { ...c, logoClean: map }, dropped: prev.path && prev.path !== map[from].path ? prev.path : "" };
}

// The address a page uses to read its own logo through us when the logo's host will not let it (step 3 above).
// Keyed by the client's page address, so it can only ever return THAT client's logo: never a URL a visitor chooses.
// It is a PATH, joined to whatever address the page is open on: our own, or a client's domain that points at us, both
// reach this same service. A page carries no BoldLine address (KB preview-safety), and a copy hosted somewhere else
// simply gets a "not found" and falls back to blending.
export const logoCopyURL = (cl) => { const s = String((cl && cl.landingSlug) || ""); return s ? `/.netlify/functions/landing?slug=${encodeURIComponent(s)}&logo=1` : ""; };

// Serve a copy of one client's logo with the header that lets the page read its pixels. Only plain pictures (PNG,
// JPEG, WebP, GIF, AVIF): never SVG or anything else, because a file served from our own address that can carry
// script would run as us. Capped in size and time; a miss is a plain 404 and the page falls back to blending.
export async function serveLogoCopy(src, fetchFn = fetch) {
  const miss = () => new Response("", { status: 404, headers: { "access-control-allow-origin": "*", "cache-control": "public, max-age=300" } });
  if (!/^https:\/\//.test(String(src || ""))) return miss();
  try {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 8000);
    const r = await fetchFn(src, { signal: ctl.signal, redirect: "follow", headers: { accept: "image/png,image/jpeg,image/webp,image/gif,image/avif" } });
    clearTimeout(t);
    const type = String(r.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
    if (!r.ok || !/^image\/(png|jpeg|webp|gif|avif)$/.test(type)) return miss();
    const buf = await r.arrayBuffer();
    if (!buf.byteLength || buf.byteLength > 5 * 1024 * 1024) return miss();
    return new Response(buf, { status: 200, headers: { "content-type": type, "access-control-allow-origin": "*", "cache-control": "public, max-age=86400",
      "x-content-type-options": "nosniff", "content-security-policy": "default-src 'none'; sandbox" } });
  } catch { return miss(); }
}
