// EVERY SERVICE AREA, EVERY TIME (Bryson, 2026-12-04: "make sure when listing the service areas that all of them are
// always included. in this its missing apache junction"). The AI wrote "Serving Gilbert, Mesa, Chandler & Tempe" for a
// practice that also serves Apache Junction. A list of places that leaves one out tells a visitor from that town the
// business doesn't come to them, which is the exact customer the ad paid for.
//
// Two guards: the writers are told to name every place or none (generate-landing, site-ai-background), and this file
// fixes any partial list at render time, so a page written before the rule, or a model that ignores it, still shows the
// whole list. A sentence that names ONE place is not a list and is left alone. KB service-areas.

const STATES = new Set(["al","ak","az","ar","ca","co","ct","de","fl","ga","hi","id","il","in","ia","ks","ky","la","me","md","ma","mi","mn","ms","mo","mt","ne","nv","nh","nj","nm","ny","nc","nd","oh","ok","or","pa","ri","sc","sd","tn","tx","ut","vt","va","wa","wv","wi","wy","dc",
  "alabama","alaska","arizona","arkansas","california","colorado","connecticut","delaware","florida","georgia","hawaii","idaho","illinois","indiana","iowa","kansas","kentucky","louisiana","maine","maryland","massachusetts","michigan","minnesota","mississippi","missouri","montana","nebraska","nevada","new hampshire","new jersey","new mexico","new york","north carolina","north dakota","ohio","oklahoma","oregon","pennsylvania","rhode island","south carolina","south dakota","tennessee","texas","utah","vermont","virginia","washington","west virginia","wisconsin","wyoming",
  "usa","us","united states"]);
const FILLER = /^(and |& )?(the )?(surrounding|nearby|neighbou?ring|greater|all of|east valley|west valley)?\s*(areas?|cities|towns|communities|metro( area)?)?$/i;
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// "Gilbert, Mesa, Chandler, Tempe & Apache Junction, AZ" -> ["Gilbert","Mesa","Chandler","Tempe","Apache Junction"]
export function areaList(raw) {
  const out = [];
  for (let p of String(raw || "").split(/[,;/\n|]+|\s+&\s+|\s+and\s+/i)) {
    p = p.replace(/\(.*?\)/g, " ").replace(/\b\d{5}(-\d{4})?\b/g, " ").replace(/\s+/g, " ").trim();
    // "Mesa AZ" / "Mesa Arizona": the state rides on the town, it is not a town of its own.
    const words = p.split(" ");
    while (words.length > 1 && STATES.has(words[words.length - 1].toLowerCase().replace(/\./g, ""))) words.pop();
    // 🔴 "Gilbert, Arizona Chandler, Arizona Tempe" (one town per line, squashed onto one line somewhere): the state of
    // the town before leads this piece. Only dropped when that same state also stands on its own in the list, and never
    // from a real name like "Kansas City", "Virginia Beach" or "Colorado Springs" (Bryson, 2026-12-29, footer screenshot).
    if (words.length > 1 && STATES.has(words[0].toLowerCase()) && !/^(city|beach|springs|falls|heights|township|gap|park)$/i.test(words[words.length - 1])
      && new RegExp(`(^|,)\\s*${esc(words[0])}\\s*(,|$)`, "i").test(String(raw).replace(/\s+/g, " ").replace(new RegExp(`(\\S)\\s+(?=${esc(words[0])}\\s)`, "gi"), "$1,"))) words.shift();
    if (words.length > 2 && STATES.has(words.slice(-2).join(" ").toLowerCase())) words.splice(-2);
    p = words.join(" ").replace(/^(and|&)\s+/i, "").trim();
    if (!p || STATES.has(p.toLowerCase().replace(/\./g, "")) || FILLER.test(p) || p.length > 40) continue;
    if (!out.some((x) => x.toLowerCase() === p.toLowerCase())) out.push(p);
  }
  return out;
}

// "Gilbert, Mesa and Tempe" in the house style: commas, then "and" (or "&" when the writer used it) before the last.
export const joinAreas = (list, amp = false) => list.length <= 1 ? (list[0] || "")
  : `${list.slice(0, -1).join(", ")}${amp ? " & " : " and "}${list[list.length - 1]}`;

// A line that lists two or more of the places but not all of them gets the whole list in that spot.
export function completeAreas(text, places) {
  const s = String(text == null ? "" : text);
  if (!s || !Array.isArray(places) || places.length < 2) return s;
  // Longest first, so "Apache Junction" wins over a town called "Junction".
  const names = [...places].sort((a, b) => b.length - a.length);
  const re = new RegExp(`\\b(${names.map(esc).join("|")})\\b`, "gi");
  const hits = [...s.matchAll(re)].map((m) => ({ at: m.index, end: m.index + m[0].length, name: m[0].toLowerCase() }));
  if (hits.length < 2) return s;
  // Runs of places joined only by separators (and an optional state after a town).
  const SEP = /^(\s*,?\s*(?:(?:AZ|Arizona|[A-Z]{2})\b\s*,?\s*)?(?:,|&|\band\b|\/|\bor\b)?\s*)$/;
  const runs = []; let cur = [hits[0]];
  for (let i = 1; i < hits.length; i++) {
    if (SEP.test(s.slice(hits[i - 1].end, hits[i].at))) cur.push(hits[i]); else { runs.push(cur); cur = [hits[i]]; }
  }
  runs.push(cur);
  let out = s;
  for (const run of runs.reverse()) {
    const named = new Set(run.map((h) => h.name));
    if (named.size < 2 || named.size >= places.length) continue;
    const span = s.slice(run[0].at, run[run.length - 1].end);
    out = out.slice(0, run[0].at) + joinAreas(places, /&/.test(span)) + out.slice(run[run.length - 1].end);
  }
  return out;
}

// The places for a client, or [] for a business that sells nationally (it is never advertised as serving one town).
export const clientAreas = (cl) => { const cs = (cl && cl.campaignSetup) || {}; return areaList(cs.serviceArea || cs.targetLocations || ""); };

// What the writers are told. Kept here so the landing page and the website writer can never say it differently.
export const AREA_RULE = "If you name the service area anywhere, name EVERY place in it, in full. Never list some of the towns and leave others out, and never add a place that is not listed. If the full list is too long for a line, say the region in general words instead.";

// A real address ("1234 Main St, Mesa, AZ", or one town), or nothing. A mobile business often puts its towns in the address box;
// a list of towns is not where to find them, so the website's Contact column, Contact page and Google listing data leave
// it out (the "Serving ..." line already names every town). Bryson, 2026-12-29. KB service-areas.
export const streetAddressOf = (cl) => { const a = String((cl && cl.businessAddress) || "").trim();
  // One town ("Phoenix, AZ") is still a fine thing to show; two or more is a service area, not an address.
  return /\d/.test(a) || /\bp\.?\s?o\.?\s+box\b/i.test(a) || areaList(a).length <= 1 ? a.replace(/\s*\n\s*/g, ", ") : ""; };
