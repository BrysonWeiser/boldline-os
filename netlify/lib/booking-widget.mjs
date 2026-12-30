// The booking steps a customer sees, shared by the website's Book page (site-render.mjs) and a landing page
// that takes bookings (landing.mjs), so the two can never work differently (KB `website-booking-intake`).
// One step at a time under a progress bar, each with a Back button: the vehicle (when the business asks for its
// size), a package (and how often, for VIP), add-ons, a day and an open time, then where and who, then booked (and
// the deposit button when there is one). Colours come in through --bk-* custom properties set by each page.
//
// 🔴 A preview never books: an about: document (every OS preview iframe) or any ?preview= link shows the
// finished state without sending anything. The shipped script carries no comments (it is delivered to the
// client's own domain) and only ever uses the relative /book path.
import { bookingConfig, sizePriceOf } from "./booking.mjs";

const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const durLabel = (m) => { const h = Math.floor(m / 60), r = m % 60; return h ? `${h} hr${r ? ` ${r} min` : ""}` : `${r} min`; };

export function bookingWidgetHTML(cl, { btnClass = "btn", headClass = "bk-h" } = {}) {
  const cfg = bookingConfig(cl);
  const V = cfg.vehicle, P = cfg.vip;
  // Step numbers: the car (when asked), the package, the add-ons (when there are any), the time, the details.
  const vNo = V.on ? 1 : 0, pNo = vNo + 1, aNo = cfg.addons.length ? pNo + 1 : pNo, dNo = aNo + 1, fNo = dNo + 1;
  const pk = (p) => [p.price, durLabel(p.minutes), p.payNote || ""].filter(Boolean).join(" · ");
  // With vehicle sizes, each card carries its price for every size, and shows the one for the size picked.
  const prices = (p) => V.on ? ` data-prices="${esc(V.sizes.map((z) => `${z.id}=${sizePriceOf(p, z)}`).join(";"))}" data-dur="${esc(durLabel(p.minutes))}" data-pay="${esc(p.payNote || "")}"` : "";
  const card = (p) => `<button type="button" class="bk-p${p.photo ? " bk-hasp" : ""}" data-id="${esc(p.id)}" data-name="${esc(p.name)}"${prices(p)}>${p.photo ? `<img class="bk-pi" src="${esc(p.photo)}" alt="" loading="lazy" decoding="async">` : ""}<b>${esc(p.name)}</b><span>${esc(pk(p))}</span>${p.desc ? `<em>${esc(p.desc)}</em>` : ""}</button>`;
  // Grouped the way the price list groups them, in the order the groups first appear. One group, or none, is one grid.
  // With "How often?" set up, the separate subscription cards are replaced by it (Bryson, 2026-12-29: "Remove the
  // separate Maintenance Plans cards").
  const shown = cfg.packages.filter((p) => !(P.on && p.plan));
  const groups = [];
  shown.forEach((p) => { const g = groups.find((x) => x.name === p.group); if (g) g.list.push(p); else groups.push({ name: p.group, list: [p] }); });
  const grids = groups.length > 1 || (groups[0] && groups[0].name)
    ? groups.map((g) => `${g.name ? `<h3 class="bk-g">${esc(g.name)}</h3>` : ""}<div class="bk-pk">${g.list.map(card).join("")}</div>`).join("")
    : `<div class="bk-pk">${shown.map(card).join("")}</div>`;
  // How often (VIP), under the packages it is offered with. The money off only, never a price per visit.
  const plan = P.on ? `<div class="bk-plan" id="bkpl" data-for="${esc(P.packages.join(" "))}" hidden><h3 class="bk-g">${esc(P.title)}</h3><div class="bk-po">
<label class="bk-o"><input type="radio" name="bkvip" value="" checked><span><b>${esc(P.once)}</b></span></label>${P.options.map((o) =>
    `<label class="bk-o"><input type="radio" name="bkvip" value="${esc(o.key)}" data-label="${esc(o.label)}" data-off="${esc(o.off)}"><span><b>${esc(o.label)}</b>${o.off || o.every ? `<i data-off="${esc(o.off)}" data-every="${esc(o.every || "")}">${esc([o.every, o.off ? `${o.off} off every visit` : ""].filter(Boolean).join(" · "))}</i>` : ""}</span></label>`).join("")}</div>
<p class="bk-pn" id="bkpn" data-note="${esc(P.note)}" hidden></p>${P.addonPct ? `<p class="bk-pn" id="bkpa" hidden>VIP members: ${P.addonPct}% off add-ons is taken off your final bill.</p>` : ""}</div>` : "";
  const ad = (a) => [a.price, a.minutes ? `adds ${durLabel(a.minutes)}` : ""].filter(Boolean).join(" · ");
  const addon = (a) => `<label class="bk-a" data-for="${esc(a.only.join(" "))}"><input type="checkbox" value="${esc(a.id)}" data-name="${esc(a.name)}" data-min="${a.minutes}"${a.oneOf ? ` data-one="${esc(a.oneOf.toLowerCase())}"` : ""}><span><b>${esc(a.name)}</b>${ad(a) ? `<i>${esc(ad(a))}</i>` : ""}${a.desc ? `<em>${esc(a.desc)}</em>` : ""}</span></label>`;
  // Levels of one thing (stain removal light, heavy) sit together under their name: pick one.
  const ones = []; cfg.addons.forEach((a) => { if (a.oneOf && !ones.some((o) => o.toLowerCase() === a.oneOf.toLowerCase())) ones.push(a.oneOf); });
  const free = cfg.addons.filter((a) => !a.oneOf);
  // One step at a time: a Back button on every step after the first, Continue where there is more to fill in.
  const back = `<button type="button" class="bk-back" data-back>Back</button>`;
  const next = (on) => `<button type="button" class="${btnClass} bk-next" data-next${on ? "" : " disabled"}>Continue</button>`;
  const nav = (...x) => `<div class="bk-nav">${x.join("")}</div>`;
  const addons = cfg.addons.length ? `<div class="bk-step bk-ads" id="bka" hidden><h2 class="${headClass}"><span>${aNo}</span>Add-ons <small>(optional)</small></h2>${free.length ? `<div class="bk-al">${free.map(addon).join("")}</div>` : ""}${ones.map((o) =>
    `<div class="bk-one" data-one="${esc(o.toLowerCase())}"><h3 class="bk-g">${esc(o)} <small>(pick one)</small></h3><div class="bk-al">${cfg.addons.filter((a) => a.oneOf && a.oneOf.toLowerCase() === o.toLowerCase()).map(addon).join("")}</div></div>`).join("")}${nav(back, next(true))}</div>` : "";
  const vStep = V.on ? `<div class="bk-step" id="bkv"><h2 class="${headClass}"><span>${vNo}</span>${esc(V.title)}</h2><div class="bk-vs">${V.sizes.map((z) =>
    `<button type="button" class="bk-s" data-id="${esc(z.id)}" data-name="${esc(z.name)}"><b>${esc(z.name)}</b>${z.ex ? `<em>${esc(z.ex)}</em>` : ""}</button>`).join("")}</div>${V.note ? `<p class="bk-vn">${esc(V.note)}</p>` : ""}</div>
` : "";
  // Tapping a size moves straight on (Bryson, 2026-12-29: "whenever a customer selects a vehicle option instead of having the
  // continue button pop up just automatically continue"), so the optional year, make, model and color sit on the details step.
  const carBoxes = V.on && V.details ? `<div class="bk-vx"><p class="bk-vt">Your vehicle (optional)</p>${[["bkvy", "Year", "numeric"], ["bkvm", "Make", "text"], ["bkvo", "Model", "text"], ["bkvc", "Color", "text"]].map(([id, l, im]) =>
    `<label class="bk-lb">${l}<input class="bk-in" id="${id}" inputmode="${im}" autocomplete="off"></label>`).join("")}</div>
` : "";
  // The progress bar: every step by name, the ones done and the one they are on.
  const labels = [V.on && ["bkv", V.title], ["bkp", "Package"], cfg.addons.length && ["bka", "Add-ons"], ["bkd", "Time"], ["bkf", "Details"]].filter(Boolean);
  const prog = `<div class="bk-prog" id="bkpr" aria-hidden="true"><ol>${labels.map(([id, l], i) => `<li data-s="${id}"${i ? "" : ` class="on now"`}>${esc(l)}</li>`).join("")}</ol><div class="bk-bar"><i id="bkbar" style="width:${Math.round(100 / labels.length)}%"></i></div></div>`;
  return `<div class="bk" id="bk">
${prog}
${vStep}<div class="bk-step" id="bkp"${V.on ? " hidden" : ""}><h2 class="${headClass}"><span>${pNo}</span>Pick a package</h2>${grids}${plan}${V.on ? nav(back, next(false)) : nav(next(false))}</div>
${addons}<div class="bk-step" id="bkd" hidden><h2 class="${headClass}"><span>${dNo}</span>Pick a day and time</h2><div class="bk-days" id="bkdays"></div><div class="bk-times" id="bktimes"></div><p class="bk-msg" id="bkdm"></p>${nav(back)}</div>
<div class="bk-step" id="bkf" hidden><h2 class="${headClass}"><span>${fNo}</span>${cfg.askAddress ? "Where and who" : "Your details"}</h2><div class="bk-sum" id="bksum"></div>
<form id="bkform" class="bk-form" novalidate>
${cfg.askAddress ? `<label class="bk-lb">${esc(cfg.addressLabel)}<input class="bk-in" name="ad" autocomplete="street-address" required></label>
` : ""}<label class="bk-lb">Your name<input class="bk-in" name="nm" autocomplete="name" required></label>
<label class="bk-lb">Phone<input class="bk-in" id="bk-phone" name="ph" type="tel" autocomplete="tel" inputmode="tel"></label>
<label class="bk-lb">Email<input class="bk-in" name="em" type="email" autocomplete="email"></label>
${carBoxes}${cfg.questions.length ? cfg.questions.map((q) => `<label class="bk-lb">${esc(q.label)}<input class="bk-in bk-q" data-q="${esc(q.id)}" autocomplete="off"></label>`).join("\n")
    : `<label class="bk-lb">Anything we should know? (optional)<textarea class="bk-in" name="no" rows="3"></textarea></label>`}
<p class="bk-err" role="alert"></p>${nav(back, `<button class="${btnClass} bk-next" type="submit">Book it</button>`)}</form></div>
<div class="bk-ok" id="bkok"><h3>You're booked.</h3><p id="bkokt"></p><div id="bkdep"></div></div>
</div>`;
}

export const BOOKING_WIDGET_CSS = `.bk,.bk-step{min-width:0}
.bk-step{margin-bottom:30px}.bk-step[hidden]{display:none}.bk-step,.bk-ok{scroll-margin-top:96px}
.bk-h{font-size:clamp(20px,2.4vw,28px);font-weight:700;display:flex;align-items:center;gap:12px;margin:0 0 14px;color:var(--bk-ink)}
.bk-h span{display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:50%;background:var(--bk-ac);color:var(--bk-on);font-size:14px;flex:0 0 auto;font-weight:700}
.bk-pk{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:10px}
.bk-p{text-align:left;font:inherit;color:var(--bk-ink);background:var(--bk-card);border:1px solid var(--bk-line);border-radius:var(--bk-r);padding:16px;cursor:pointer;display:grid;gap:5px;transition:border-color .2s,box-shadow .2s}
.bk-p b{font-size:17px}.bk-p span{color:var(--bk-ac);font-weight:600;font-size:14.5px}.bk-p em{font-style:normal;color:var(--bk-mute);font-size:14px;line-height:1.5}
.bk-p{align-content:start}.bk-p.bk-hasp{padding-top:0;overflow:hidden}.bk-pi{display:block;width:calc(100% + 32px);max-width:none;margin:0 -16px 8px;aspect-ratio:16/10;height:auto;object-fit:cover;background:var(--bk-bg2)}
.bk-g{font-size:15px;font-weight:700;letter-spacing:.02em;color:var(--bk-ink);margin:18px 0 10px}.bk-g:first-of-type{margin-top:4px}.bk-g small{font-weight:500;color:var(--bk-mute);font-size:13px}
.bk-ads[hidden]{display:none}.bk-ads{margin-top:8px}.bk-al{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:8px}
.bk-a{display:flex;gap:11px;align-items:flex-start;padding:13px 14px;border:1px solid var(--bk-line);border-radius:calc(var(--bk-r) * .6);background:var(--bk-card);cursor:pointer;color:var(--bk-ink);min-width:0}
.bk-a[hidden]{display:none}.bk-a input{width:20px;height:20px;margin:1px 0 0;flex:0 0 auto;accent-color:var(--bk-ac)}.bk-a span{display:grid;gap:3px;min-width:0}
.bk-a b{font-size:15px}.bk-a i{font-style:normal;color:var(--bk-ac);font-weight:600;font-size:13.5px}.bk-a em{font-style:normal;color:var(--bk-mute);font-size:13.5px;line-height:1.45}
.bk-a:has(input:checked){border-color:var(--bk-ac)}
.bk-h small{font-size:.6em;font-weight:500;color:var(--bk-mute)}.bk-one{margin-top:6px}
.bk-vs{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}
.bk-s{text-align:left;font:inherit;color:var(--bk-ink);background:var(--bk-card);border:1px solid var(--bk-line);border-radius:calc(var(--bk-r) * .6);padding:13px 14px;min-height:48px;cursor:pointer;display:grid;gap:4px;align-content:start;min-width:0}
.bk-s b{font-size:15.5px}.bk-s em{font-style:normal;color:var(--bk-mute);font-size:13px;line-height:1.45}
.bk-s:hover{border-color:var(--bk-ink)}.bk-s.on{border-color:var(--bk-ac);box-shadow:0 0 0 3px color-mix(in srgb,var(--bk-ac) 25%,transparent)}
.bk-vn{color:var(--bk-mute);font-size:14.5px;margin:10px 0 0;line-height:1.5}
.bk-vx{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:10px}.bk-vt{grid-column:1/-1;margin:4px 0 -4px;font-size:13px;font-weight:600;color:var(--bk-mute)}
.bk-plan[hidden]{display:none}.bk-plan{margin-top:8px}.bk-po{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:8px}
.bk-o{display:flex;gap:11px;align-items:flex-start;padding:13px 14px;border:1px solid var(--bk-line);border-radius:calc(var(--bk-r) * .6);background:var(--bk-card);cursor:pointer;color:var(--bk-ink);min-width:0}
.bk-o input{width:20px;height:20px;margin:1px 0 0;flex:0 0 auto;accent-color:var(--bk-ac)}.bk-o span{display:grid;gap:3px;min-width:0}.bk-o b{font-size:15px}
.bk-o i{font-style:normal;color:var(--bk-ac);font-weight:600;font-size:13.5px}.bk-o:has(input:checked){border-color:var(--bk-ac)}
.bk-prog{margin:0 0 22px}.bk-prog[hidden]{display:none}.bk-prog ol{list-style:none;margin:0 0 9px;padding:0;display:flex;gap:6px}
.bk-prog li{flex:1 1 0;min-width:0;font-size:12.5px;font-weight:600;color:var(--bk-mute);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-align:center}
.bk-prog li[hidden]{display:none}.bk-prog li.on{color:var(--bk-ink)}.bk-prog li.now{color:var(--bk-ac)}
.bk-bar{height:6px;border-radius:999px;background:var(--bk-bg2);overflow:hidden}.bk-bar i{display:block;height:100%;background:var(--bk-ac);border-radius:inherit;transition:width .35s ease}
.bk-nav{display:flex;align-items:center;gap:12px;margin-top:20px;flex-wrap:wrap}.bk-nav .bk-next{margin-left:auto}.bk-next[disabled]{opacity:.45;cursor:default}
.bk-back{font:inherit;font-size:15px;font-weight:600;color:var(--bk-ink);background:transparent;border:1px solid var(--bk-line);border-radius:999px;padding:11px 20px;min-height:46px;cursor:pointer}
.bk-back:hover{border-color:var(--bk-ink)}
@media (prefers-reduced-motion:reduce){.bk-bar i{transition:none}}
.bk-pn[hidden]{display:none}.bk-pn{color:var(--bk-mute);font-size:14.5px;line-height:1.55;margin:10px 0 0}
.bk-p:hover{border-color:var(--bk-ink)}.bk-p.on{border-color:var(--bk-ac);box-shadow:0 0 0 3px color-mix(in srgb,var(--bk-ac) 25%,transparent)}
.bk-days{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px}
#bkdays.bk-days{display:grid!important;grid-template-columns:repeat(7,minmax(0,1fr))!important}
.bk-wd{text-align:center;font-size:12px;font-weight:700;letter-spacing:.04em;color:var(--bk-mute);padding:2px 0 4px;min-width:0;overflow:hidden}
.bk-d{display:grid;justify-items:center;gap:1px;line-height:1.15}.bk-d b{font-size:16px}.bk-d small{font-size:11px;font-weight:500;opacity:.75}
@media (max-width:480px){.bk-days{gap:4px}.bk-d{padding:8px 2px!important}.bk-d b{font-size:15px}}
.bk-d{min-width:0;font:inherit;font-size:14px;font-weight:600;color:var(--bk-ink);background:var(--bk-card);border:1px solid var(--bk-line);border-radius:calc(var(--bk-r) * .6);padding:10px 12px;cursor:pointer}
.bk-d[disabled]{opacity:.35;cursor:default}.bk-d.on{background:var(--bk-ac);color:var(--bk-on);border-color:var(--bk-ac)}
.bk-times{display:grid;grid-template-columns:repeat(auto-fill,minmax(100px,1fr));gap:8px;margin-top:12px}
.bk-t{font:inherit;font-size:15px;font-weight:600;color:var(--bk-ink);background:var(--bk-bg2);border:1px solid var(--bk-line);border-radius:calc(var(--bk-r) * .5);min-height:48px;cursor:pointer}
.bk-t.on{background:var(--bk-ac);color:var(--bk-on);border-color:var(--bk-ac)}
.bk-msg{color:var(--bk-mute);font-size:15px;margin-top:10px}
.bk-sum{padding:13px 15px;border-radius:calc(var(--bk-r) * .6);background:var(--bk-bg2);border:1px solid var(--bk-line);margin-bottom:12px;font-size:15px;color:var(--bk-ink)}
.bk-form{display:grid;gap:12px}
.bk-lb{display:grid;gap:6px;font-size:13px;font-weight:600;color:var(--bk-mute)}
.bk-in{font:inherit;font-size:16px;color:var(--bk-ink);background:var(--bk-bg2);border:1px solid var(--bk-line);border-radius:calc(var(--bk-r) * .5);padding:13px 14px;min-height:50px;width:100%;box-sizing:border-box}
.bk-in:focus{outline:0;border-color:var(--bk-ac);box-shadow:0 0 0 4px color-mix(in srgb,var(--bk-ac) 18%,transparent)}
.bk-err{display:none;color:#E5484D;font-size:14px}
.bk-ok{display:none;padding:26px;border:1px solid var(--bk-line);border-radius:var(--bk-r);background:var(--bk-card);color:var(--bk-ink)}
.bk-ok h3{font-size:28px;margin:0}.bk-ok p{color:var(--bk-mute);margin-top:8px}
.bk-dep{display:inline-flex;align-items:center;justify-content:center;margin-top:14px;padding:13px 22px;border-radius:999px;background:var(--bk-ac);color:var(--bk-on);font-weight:700;text-decoration:none}`;

export function bookingWidgetJS(cl) {
  const token = encodeURIComponent((cl && cl.leadToken) || "");
  return `(function(){var d=document,bk=d.getElementById('bk');if(!bk)return;
var BKP=String(location.href).indexOf('about:')===0||/[?&]preview=/.test(location.search),BS={add:[],vip:'',any:true},bf=d.getElementById('bkform');
var ST=['bkv','bkp','bka','bkd','bkf'].filter(function(id){return d.getElementById(id);});
function bq(s){return [].slice.call(bk.querySelectorAll(s));}
function bmsg(t){d.getElementById('bkdm').textContent=t||'';}
function bgo(id){try{d.getElementById(id).scrollIntoView({behavior:'smooth',block:'start'});}catch(e){}}
function bon(id){return id!=='bka'||BS.any;}
function bstep(id){ST.forEach(function(s){d.getElementById(s).hidden=s!==id;});var on=ST.filter(bon),i=on.indexOf(id);
bq('.bk-prog li').forEach(function(li){var s=li.getAttribute('data-s'),k=on.indexOf(s);li.hidden=!bon(s);li.classList.toggle('on',k>=0&&k<=i);li.classList.toggle('now',s===id);});
var bar=d.getElementById('bkbar');if(bar)bar.style.width=Math.round((i+1)/on.length*100)+'%';
if(id==='bkd'){BS.mins=badds();bdays();}if(bk.getBoundingClientRect().top<0)bgo('bk');}
function bnext(id){var on=ST.filter(bon);bstep(on[on.indexOf(id)+1]);}
function bback(id){var on=ST.filter(bon),k=on.indexOf(id);if(k>0)bstep(on[k-1]);}
function bready(id){var n=d.querySelector('#'+id+' [data-next]');if(n)n.disabled=false;}
bq('[data-back]').forEach(function(b){b.onclick=function(){bback(b.closest('.bk-step').id);};});
bq('[data-next]').forEach(function(b){b.onclick=function(){if(!b.disabled)bnext(b.closest('.bk-step').id);};});
function bdays(){var dl=d.getElementById('bkdays'),tl=d.getElementById('bktimes');dl.innerHTML='';tl.innerHTML='';BS.start=null;bmsg('Finding open times...');
fetch('/book?token=${token}&pkg='+encodeURIComponent(BS.pkg)+(BS.add.length?'&add='+encodeURIComponent(BS.add.join(',')):'')).then(function(r){return r.json();}).then(function(j){if(!j||!j.ok){bmsg((j&&j.error)||'Online booking is down for a moment. Please call us.');return;}
var days=j.days||[],first=null;bmsg(days.some(function(x){return x.slots.length;})?'':'No open times in the next few weeks. Please call us and we will find one.');
function bwk(x){var m=/^(\\d{4})-(\\d{2})-(\\d{2})$/.exec(x.date||'');return m?new Date(Date.UTC(+m[1],+m[2]-1,+m[3])).getUTCDay():-1;}
if(days.length&&bwk(days[0])>=0){['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].forEach(function(n){var h=d.createElement('span');h.className='bk-wd';h.textContent=n;dl.appendChild(h);});
for(var k=0;k<bwk(days[0]);k++){var e=d.createElement('span');e.setAttribute('aria-hidden','true');dl.appendChild(e);}}
days.forEach(function(x){var b=d.createElement('button');b.type='button';b.className='bk-d';var md=String(x.label||'').replace(/^[A-Za-z]+,\\s*/,'').split(' ');
if(bwk(x)>=0&&md.length===2){var nb=d.createElement('b');nb.textContent=md[1];var sm=d.createElement('small');sm.textContent=md[0];b.appendChild(nb);b.appendChild(sm);b.setAttribute('aria-label',x.label);}else b.textContent=x.label;
if(!x.slots.length)b.disabled=true;else if(!first)first=b;
b.onclick=function(){bq('.bk-d').forEach(function(y){y.classList.toggle('on',y===b);});btimes(x);};dl.appendChild(b);});if(first)first.click();})
.catch(function(){bmsg('Online booking is down for a moment. Please call us.');});}
function btimes(x){var tl=d.getElementById('bktimes');tl.innerHTML='';x.slots.forEach(function(s){var b=d.createElement('button');b.type='button';b.className='bk-t';b.textContent=s.label;
b.onclick=function(){bq('.bk-t').forEach(function(y){y.classList.toggle('on',y===b);});BS.start=s.start;BS.when=x.label+' at '+s.label;bsum();bnext('bkd');};tl.appendChild(b);});}
function bwhat(){var n=bq('.bk-a input').filter(function(i){return i.checked&&!i.parentNode.hidden;}).map(function(i){return i.getAttribute('data-name');});return BS.name+(BS.sizeName?' ('+BS.sizeName+')':'')+(BS.vipLabel?', '+BS.vipLabel:'')+(n.length?' + '+n.join(', '):'');}
function bsum(){if(BS.start)d.getElementById('bksum').textContent=bwhat()+', '+BS.when;}
function bprices(){bq('.bk-p').forEach(function(p){var m=p.getAttribute('data-prices');if(!m||!BS.size)return;var pr='';m.split(';').forEach(function(x){var i=x.indexOf('=');if(x.slice(0,i)===BS.size)pr=x.slice(i+1);});
var sp=p.querySelector('span');if(sp)sp.textContent=[pr,p.getAttribute('data-dur'),p.getAttribute('data-pay')].filter(function(v){return v;}).join(' \u00b7 ');});}
bq('.bk-s').forEach(function(z){z.onclick=function(){bq('.bk-s').forEach(function(y){y.classList.toggle('on',y===z);});BS.size=z.getAttribute('data-id');BS.sizeName=z.getAttribute('data-name');bprices();bnext('bkv');};});
function bplan(){var pl=d.getElementById('bkpl');if(!pl)return false;var f=' '+(pl.getAttribute('data-for')||'')+' ',on=f.indexOf(' '+BS.pkg+' ')>=0;pl.hidden=!on;
var c=bq('input[name=bkvip]').filter(function(i){return i.checked;})[0];if(!on&&c&&c.value){bq('input[name=bkvip]').forEach(function(i){i.checked=!i.value;});c=null;}
BS.vip=on&&c?c.value:'';BS.vipLabel=BS.vip?c.getAttribute('data-label'):'';
bq('.bk-o i[data-off]').forEach(function(i){var o=i.getAttribute('data-off');i.textContent=[i.getAttribute('data-every'),o?o+' off every '+BS.name:''].filter(function(v){return v;}).join(' \u00b7 ');});
var pn=d.getElementById('bkpn'),off=BS.vip?c.getAttribute('data-off'):'';if(pn){var t=pn.getAttribute('data-note')||('Your first visit is a full '+BS.name+'. After that, every '+BS.name+' is $X off, on a set schedule. Cancel anytime.');
pn.textContent=t.split('$X').join(off);pn.hidden=!BS.vip||!off;}
var pa=d.getElementById('bkpa');if(pa)pa.hidden=!BS.vip;
return on;}
bq('input[name=bkvip]').forEach(function(i){i.onchange=function(){bplan();};});
function badds(){var on=bq('.bk-a input').filter(function(i){return i.checked&&!i.parentNode.hidden;});BS.add=on.map(function(i){return i.value;});return on.reduce(function(n,i){return n+(+i.getAttribute('data-min')||0);},0);}
bq('.bk-a input').forEach(function(i){i.onchange=function(){var one=i.getAttribute('data-one');if(one&&i.checked)bq('.bk-a input').forEach(function(o){if(o!==i&&o.getAttribute('data-one')===one)o.checked=false;});BS.mins=badds();};});
bq('.bk-p').forEach(function(p){p.onclick=function(){bq('.bk-p').forEach(function(y){y.classList.toggle('on',y===p);});BS.pkg=p.getAttribute('data-id');BS.name=p.getAttribute('data-name');BS.start=null;
var any=false;bq('.bk-a').forEach(function(l){var f=l.getAttribute('data-for');l.hidden=!!f&&(' '+f+' ').indexOf(' '+BS.pkg+' ')<0;if(!l.hidden)any=true;});bq('.bk-one').forEach(function(g){g.hidden=!g.querySelector('.bk-a:not([hidden])');});
BS.any=any&&!!d.getElementById('bka');BS.mins=badds();bready('bkp');if(!bplan())bnext('bkp');else bgo('bkpl');};});
function bdone(t,dep){ST.concat(['bkpr']).forEach(function(id){var x=d.getElementById(id);if(x)x.hidden=true;});d.getElementById('bkokt').textContent=t;
var dp=d.getElementById('bkdep');dp.innerHTML='';if(dep&&dep.link&&/^https:/.test(dep.link)){var n=d.createElement('p');var full=dep.kind==='full';n.textContent='Your time is held. Pay the '+(dep.amount?dep.amount+' ':'')+(full?'now':'deposit')+' to lock it in.';var a=d.createElement('a');a.className='bk-dep';a.href=dep.link;a.target='_blank';a.rel='noopener';a.textContent=full?'Pay now':'Pay the deposit';dp.appendChild(n);dp.appendChild(a);}
d.getElementById('bkok').style.display='block';bgo('bkok');}
bf.addEventListener('submit',function(e){e.preventDefault();var er=bf.querySelector('.bk-err'),b=bf.querySelector('button[type=submit]'),ph=bf.ph.value.trim(),em=bf.em.value.trim();
function bad(t){er.textContent=t;er.style.display='block';}
if(d.getElementById('bkv')&&!BS.size)return bad('Please pick your vehicle size first.');if(!BS.start)return bad('Please pick a time first.');if(bf.ad&&!bf.ad.value.trim())return bad('Please add the address.');
if(!bf.nm.value.trim())return bad('Please add your name.');if(!ph&&!em)return bad('Please add a phone number or an email so we can confirm.');
er.style.display='none';if(BKP){bdone('Preview only. Nothing was booked.');return;}
var lbl=b.textContent;b.disabled=true;b.textContent='Booking...';
badds();function bv(id){var x=d.getElementById(id);return x?x.value.trim():'';}var an={};bq('.bk-q').forEach(function(q){if(q.value.trim())an[q.getAttribute('data-q')]=q.value.trim();});
var p={packageId:BS.pkg,addons:BS.add,start:BS.start,address:bf.ad?bf.ad.value:'',name:bf.nm.value,phone:ph,email:em,notes:bf.no?bf.no.value:'',answers:an,vip:BS.vip||''};
if(BS.size)p.vehicle={size:BS.size,year:bv('bkvy'),make:bv('bkvm'),model:bv('bkvo'),color:bv('bkvc')};try{p.page=location.href.split('#')[0];}catch(x){}
fetch('/book?token=${token}',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(p)}).then(function(r){return r.json().then(function(j){return {s:r.status,j:j};});})
.then(function(o){if(o.j&&o.j.ok){bdone(bwhat()+', '+o.j.when+'. '+(em?'A confirmation is on its way to your email.':'We will be in touch to confirm.'),o.j.deposit);return;}
b.disabled=false;b.textContent=lbl;bad((o.j&&o.j.error)||'Something went wrong. Please try again or call us.');if(o.s===409){bstep('bkd');}})
.catch(function(){b.disabled=false;b.textContent=lbl;bad('Something went wrong. Please try again or call us.');});});})();`;
}
