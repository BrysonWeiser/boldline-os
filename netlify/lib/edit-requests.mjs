// ─── "REQUEST AN EDIT" IN THE CLIENT PORTAL ──────────────────────────────────
//
// Bryson, 2026-12-07: "when the client wants to change them I want in their client portal (and just requesting an
// edit in general) to be able to have a section where they can tell me what edit they want with the options for basic
// ones like changing hours or photos etc to being able to press other and describe what they want and then they press
// request edit and I get a notification".
//
// One card. The client taps what kind of change it is; the common ones carry the real thing with them (the new hours,
// prefilled with what the site says now; new phone, email or address; the photos themselves), and "Something else" is
// a plain description. "Request edit" saves it on their record (websiteRequests, server-owned so an open OS screen can
// never erase a new one), logs it, and alerts Bryson. In the OS the request shows what kind it is, the photos, and for
// hours and contact details an "Apply it" button that puts the change on the site and marks it done in one tap.
//
// Shown on the Website tab for website clients and at the bottom of Status for everyone else, with only the kinds that
// fit what they have. Written for the client: plain words, no emojis, no dashes. KB edit-requests.

const s = (v) => String(v == null ? "" : v).trim();
const esc = (v) => s(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// `needs`: which part of their plan the kind is about. `box`: the extra inputs it carries.
export const EDIT_KINDS = [
  { id: "hours", label: "Hours", title: "Change my hours", box: "hours", needs: "any", ask: "Your new hours, the way customers should see them." },
  { id: "photos", label: "Photos", title: "Add or swap photos", box: "photos", needs: "any", ask: "Add the photos, and tell us where they should go or which ones they replace." },
  { id: "services", label: "Services or prices", title: "Services or prices", needs: "website", ask: "What's new, changed or gone? Include prices if they should show." },
  { id: "contact", label: "Phone, email or address", title: "Phone, email or address", box: "contact", needs: "any", ask: "Change only what's different." },
  { id: "reviews", label: "Add a review", title: "Add a review", needs: "website", ask: "Paste the review and the customer's first name." },
  { id: "wording", label: "Change some wording", title: "Change some wording", needs: "website", ask: "Which page, what it says now, and what it should say." },
  { id: "landing", label: "My landing page", title: "My landing page", needs: "landing", ask: "What would you like changed on your landing page?" },
  { id: "ads", label: "My ads", title: "My ads", needs: "ads", ask: "What would you like changed in your ads? A new offer, a service to push or pause, anything." },
  { id: "other", label: "Something else", title: "Something else", needs: "any", ask: "Describe what you'd like, as much or as little as you want." },
];
export const kindById = (id) => EDIT_KINDS.find((k) => k.id === id) || null;
export function kindsFor(has) {
  const h = has || {};
  return EDIT_KINDS.filter((k) => k.needs === "any" || !!h[k.needs]);
}

// What the site shows now, so a change starts from the truth rather than a blank box.
export const currentHours = (cl) => s((cl && cl.website && cl.website.hours) || (cl && cl.websiteIntake && cl.websiteIntake.hours));
export const currentContact = (cl) => ({ phone: s(cl && cl.businessPhone), email: s(cl && cl.website && cl.website.noEmail ? "" : ((cl && cl.website && cl.website.publicEmail) || (cl && cl.email))), address: s(cl && cl.businessAddress) });

// The request as saved. `has` says which kinds they may send; `lib` is their media library (photos must be theirs).
export function cleanRequest(input, cl, has, now = new Date()) {
  const b = input && typeof input === "object" ? input : {};
  const kindId = s(b.kind) || "other";
  const kind = kindsFor(has).find((k) => k.id === kindId);
  if (!kind) return { error: "Pick what you'd like changed." };
  const text = s(b.text).replace(/\r\n/g, "\n").slice(0, 1000);
  const item = { id: globalThis.crypto.randomUUID(), kind: kind.id, kindLabel: kind.title, text, at: now.toISOString(), status: "open" };
  if (kind.box === "hours") {
    const hours = s(b.hours).replace(/\s+/g, " ").slice(0, 300);
    if (hours && hours !== currentHours(cl)) item.hours = hours;
  }
  if (kind.box === "contact") {
    const cur = currentContact(cl), c = b.contact && typeof b.contact === "object" ? b.contact : {};
    const next = { phone: s(c.phone).slice(0, 40), email: s(c.email).slice(0, 120), address: s(c.address).slice(0, 200) };
    if (next.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(next.email)) return { error: "That email doesn't look right. Check it and try again." };
    const changed = Object.fromEntries(Object.entries(next).filter(([k, v]) => v && v !== cur[k]));
    if (Object.keys(changed).length) item.contact = changed;
  }
  if (kind.box === "photos") {
    const lib = (cl && cl.mediaLibrary) || [];
    const paths = Array.isArray(b.photos) ? b.photos.map(s).slice(0, 10) : [];
    const photos = paths.map((p) => lib.find((m) => m && m.path === p)).filter(Boolean).map((m) => ({ path: m.path, url: m.url }));
    if (paths.length && photos.length !== paths.length) return { error: "One of those photos didn't finish uploading. Try adding it again." };
    if (photos.length) item.photos = photos;
  }
  if (!item.text && !item.hours && !item.contact && !item.photos) return { error: kind.box === "hours" ? "Type your new hours first." : kind.box === "contact" ? "Change the details that are different first." : kind.box === "photos" ? "Add a photo or tell us what to change first." : "Tell us what you'd like changed first." };
  return { item, summary: summaryOf(item) };
}

// One line for the alert, the activity log and the OS list.
export function summaryOf(r) {
  const bits = [];
  if (r.hours) bits.push(`new hours: ${r.hours}`);
  if (r.contact) bits.push(Object.entries(r.contact).map(([k, v]) => `${k} ${v}`).join(", "));
  if (r.photos) bits.push(`${r.photos.length} photo${r.photos.length === 1 ? "" : "s"} attached`);
  if (r.text) bits.push(`"${r.text.slice(0, 200)}"`);
  return `${r.kindLabel || "Change"}: ${bits.join("; ")}`;
}

// Marked done from the OS (optionally with what was applied).
export function requestDone(cl, id, applied = "", now = new Date()) {
  const list = (cl && cl.websiteRequests) || [];
  if (!id || !list.some((r) => r && r.id === id)) return { error: "That request couldn't be found." };
  return { ...cl, websiteRequests: list.map((r) => (r && r.id === id ? { ...r, status: "done", doneAt: now.toISOString(), ...(applied ? { applied } : {}) } : r)) };
}

// ── The portal card ──────────────────────────────────────────────────────────
const date = (iso) => { const d = new Date(iso); return isNaN(d) ? "" : d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "America/Phoenix" }); };
export function editCardHTML(cl, has, { intro = "" } = {}) {
  const kinds = kindsFor(has);
  const reqs = ((cl && cl.websiteRequests) || []).filter((r) => r && (r.text || r.hours || r.contact || r.photos));
  const recent = reqs.slice(-5).reverse().map((r) => `<div style="padding:8px 0;border-top:1px solid rgba(255,255,255,.06);font-size:12px;color:#D1D5DB;line-height:1.5"><span style="float:right;margin-left:10px;font-size:10.5px;color:${r.status === "done" ? "#10B981" : "#9CA3AF"}">${r.status === "done" ? "Done" : "Received " + esc(date(r.at))}</span><b style="color:#F5F3ED">${esc(r.kindLabel || "Change")}</b>${r.hours ? ` &middot; ${esc(r.hours)}` : ""}${r.text ? `<br>${esc(r.text.slice(0, 160))}` : ""}${r.photos ? `<br>${r.photos.length} photo${r.photos.length === 1 ? "" : "s"}` : ""}</div>`).join("");
  const c = currentContact(cl);
  const chips = kinds.map((k) => `<button type="button" class="er-k" data-k="${k.id}" data-ask="${esc(k.ask)}" data-box="${k.box || ""}" onclick="blEdKind(this)">${esc(k.label)}</button>`).join("");
  return `<div class="card" id="web-req-card"><div class="lbl">Request an edit</div>`
    + `<div style="font-size:12px;color:#9CA3AF;line-height:1.6;margin-bottom:10px">${intro || "Tell us what you'd like changed and we'll take care of it."} Pick one:</div>`
    + `<div class="er-ks">${chips}</div>`
    + `<div id="er-form" style="display:none;margin-top:12px"><div id="er-ask" style="font-size:12.5px;color:#D1D5DB;line-height:1.55;margin-bottom:8px"></div>`
    + `<div class="er-box" data-box="hours" style="display:none"><div class="lbl">Your hours</div><input class="inp" id="er-hours" maxlength="300" value="${esc(currentHours(cl))}" placeholder="e.g. Mon to Fri 9am to 5pm, Sat 9am to 1pm"></div>`
    + `<div class="er-box" data-box="contact" style="display:none"><div class="lbl">Phone</div><input class="inp" id="er-phone" maxlength="40" inputmode="tel" value="${esc(c.phone)}"><div class="lbl">Email</div><input class="inp" id="er-email" maxlength="120" inputmode="email" value="${esc(c.email)}"><div class="lbl">Address</div><input class="inp" id="er-address" maxlength="200" value="${esc(c.address)}"></div>`
    + `<div class="er-box" data-box="photos" style="display:none"><label class="btn" style="display:block;text-align:center;margin-top:0;background:transparent;border-color:rgba(255,255,255,.16);color:#D1D5DB">Add photos<input type="file" id="er-files" accept="image/*" multiple hidden onchange="blEdFiles(this)"></label><div id="er-thumbs" style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px"></div></div>`
    + `<div class="lbl" id="er-note-l">Anything else we should know?</div><textarea class="inp" id="web-req" rows="3" maxlength="1000"></textarea>`
    + `<button class="btn" id="er-send" onclick="blEdSend(this)">Request edit</button></div>`
    + `<div id="web-req-msg" style="font-size:11.5px;color:#9CA3AF;margin-top:8px;line-height:1.5"></div>${recent}</div>`;
}
export const EDIT_CARD_CSS = `.er-ks{display:flex;flex-wrap:wrap;gap:7px}.er-k{font:inherit;font-size:12.5px;font-weight:700;padding:8px 12px;border-radius:999px;border:1px solid rgba(255,255,255,.14);background:transparent;color:#D1D5DB;cursor:pointer;white-space:nowrap}.er-k.on{background:rgba(200,168,75,.16);border-color:#C8A84B;color:#F5E7B8}.er-th{width:56px;height:56px;border-radius:8px;object-fit:cover;background:#111}`;

// The card's script. Photos go into their library first (the same upload as Photos & Video), then the request names
// them. The portal preview refuses every POST, so a preview can never send one.
export const EDIT_CARD_JS = `var blEdK=null,blEdPhotos=[];
function blEdKind(b){var ks=document.querySelectorAll('.er-k');for(var i=0;i<ks.length;i++)ks[i].classList.toggle('on',ks[i]===b);blEdK=b.getAttribute('data-k');var box=b.getAttribute('data-box');var bs=document.querySelectorAll('.er-box');for(var j=0;j<bs.length;j++)bs[j].style.display=bs[j].getAttribute('data-box')===box?'block':'none';document.getElementById('er-ask').textContent=b.getAttribute('data-ask');document.getElementById('er-note-l').textContent=box?'Anything else we should know? (optional)':'What would you like changed?';document.getElementById('er-form').style.display='block';var m=document.getElementById('web-req-msg');if(m)m.textContent='';}
function blEdFiles(inp){var fs=[].slice.call(inp.files||[]);inp.value='';var m=document.getElementById('web-req-msg'),btn=document.getElementById('er-send');if(!fs.length)return;btn.disabled=true;m.style.color='#9CA3AF';m.textContent='Uploading '+fs.length+' photo'+(fs.length>1?'s':'')+'...';var q='&token='+encodeURIComponent(TOKEN);var one=function(f){return new Promise(function(res){(typeof blShrink==='function'?blShrink:function(x,c,cb){cb(x);})(f,'photo',function(up){res(up);});}).then(function(up){return fetch('/.netlify/functions/media?action=sign'+q,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({filename:up.name||'photo.jpg',category:'photo'})}).then(function(r){return r.json();}).then(function(s){if(!s||!s.ok)throw 0;return fetch(s.signedUrl,{method:'PUT',headers:{'Content-Type':up.type||'image/jpeg'},body:up}).then(function(p){if(!p.ok)throw 0;return fetch('/.netlify/functions/media?action=confirm'+q,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({path:s.path,category:'photo',label:up.name||'photo'})}).then(function(r){return r.json();}).then(function(c){if(!c||!c.ok)throw 0;var e=(c.mediaLibrary||[]).filter(function(x){return x.path===s.path;})[0]||{};return {path:s.path,url:e.url||''};});});});});};var chain=Promise.resolve(),got=0;fs.slice(0,10).forEach(function(f){chain=chain.then(function(){return one(f).then(function(p){blEdPhotos.push(p);got++;var t=document.getElementById('er-thumbs'),im=document.createElement('img');im.className='er-th';im.src=p.url;im.alt='';t.appendChild(im);});});});chain.then(function(){btn.disabled=false;m.style.color='#10B981';m.textContent=got+' photo'+(got>1?'s':'')+' added. Tell us where they go, then press Request edit.';}).catch(function(){btn.disabled=false;m.style.color='#F59E0B';m.textContent=BL_PREVIEW?'Preview only, nothing uploaded':'A photo did not upload. Try again.';});}
function blEdHash(){var m=/^#edit-([a-z]+)$/.exec(location.hash||'');if(!m)return;var b=document.querySelector('.er-k[data-k="'+m[1]+'"]')||document.querySelector('.er-k[data-k="other"]');if(!b)return;var t=b.parentNode;while(t&&!(t.id&&t.id.indexOf('t-')===0))t=t.parentNode;if(t&&typeof show==='function'){var nb=document.querySelectorAll('.nb');for(var i=0;i<nb.length;i++){if((nb[i].getAttribute('onclick')||'').indexOf("show('"+t.id.slice(2)+"'")===0){show(t.id.slice(2),nb[i]);break;}}}blEdKind(b);setTimeout(function(){b.scrollIntoView({block:'center'});},60);}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',blEdHash);else setTimeout(blEdHash,0);
function blEdSend(btn){var m=document.getElementById('web-req-msg');if(!blEdK){m.style.color='#F59E0B';m.textContent='Pick what you would like changed first.';return;}var v=function(id){var e=document.getElementById(id);return e?e.value:'';};var body={kind:blEdK,text:v('web-req')};var box=(document.querySelector('.er-k.on')||{getAttribute:function(){return '';}}).getAttribute('data-box');if(box==='hours')body.hours=v('er-hours');if(box==='contact')body.contact={phone:v('er-phone'),email:v('er-email'),address:v('er-address')};if(box==='photos')body.photos=blEdPhotos.map(function(p){return p.path;});btn.disabled=true;btn.textContent='Sending...';fetch('/.netlify/functions/portal?token='+encodeURIComponent(TOKEN),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({websiteRequest:body})}).then(function(r){return r.json().then(function(d){if(!r.ok||!d||!d.ok)throw new Error((d&&d.error)||'');return d;});}).then(function(){document.getElementById('web-req').value='';blEdPhotos=[];var t=document.getElementById('er-thumbs');if(t)t.innerHTML='';btn.textContent='Sent';m.style.color='#10B981';m.textContent='Got it. We will take care of it and let you know, usually within one business day.';setTimeout(function(){btn.disabled=false;btn.textContent='Request edit';},2500);}).catch(function(e){btn.disabled=false;btn.textContent='Request edit';m.style.color='#F59E0B';m.textContent=(e&&e.message)||(BL_PREVIEW?'Preview only, nothing sent':'That did not send. Please try again.');});}
`;
