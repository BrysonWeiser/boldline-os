// Services Bryson (or a client) types get reworded before they reach a client's website.
//
// Bryson, 2026-12-09: "for the services for a clients website what's typed in is reworded to be clear and look/sound
// better". What gets typed is shorthand ("adj $49", "massage 60min 80"), and it used to land on the site word for word
// from the website editor, and never reached an already-built site at all from the "What we need from them" card.
//
// The rules, all enforced here rather than trusted to the model:
//   1. Same services, same order, same count. Nothing dropped, nothing added, nothing merged.
//   2. Every price and length he typed survives exactly (any "$" amount and any number of minutes or hours). If the
//      model loses one it is put back on the end of the description.
//   3. No dashes, no emojis, none of the AI giveaway words (standing rules), and short enough to fit the cards.
//   4. If the AI is slow or down, a plain tidy (capitals, spacing, no dashes) still runs, so saving never waits on it.
// KB service-polish.
import Anthropic from "@anthropic-ai/sdk";

const s = (v) => String(v == null ? "" : v).trim();
const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}\u{2B00}-\u{2BFF}]/gu;
const BANNED = /\b(unlock|unlocks|elevate|elevates|leverage|seamless|seamlessly|robust|game[ -]?changer|cutting[ -]edge|look no further|in today's world)\b/gi;

// One line of text, safe for the site: no dashes between words, no emojis, single spaces.
export const tidyLine = (v) => s(v).replace(EMOJI, "")
  .replace(/\s*[—–]\s*/g, ", ").replace(/\s+-{1,2}\s+/g, ", ").replace(/^[-*•]+\s*/, "")
  .replace(/\s+/g, " ").replace(/\s+([,.!?;:])/g, "$1").replace(/,\s*,/g, ",").replace(/^,\s*|,\s*$/g, "").trim();
const capFirst = (v) => (v ? v[0].toUpperCase() + v.slice(1) : v);
const sentence = (v) => { const t = capFirst(tidyLine(v)); return t && !/[.!?]$/.test(t) ? t + "." : t; };
const clip = (v, n) => { const t = s(v); if (t.length <= n) return t; const cut = t.slice(0, n); const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! ")); return end > n * 0.5 ? cut.slice(0, end + 1) : cut.replace(/[ ,;:]+\S*$/, "") + "."; };

// The facts that must survive: money and lengths of time, compared without spaces or case.
export const factsIn = (v) => [...new Set((s(v).match(/\$\s?\d[\d,]*(?:\.\d{2})?|\b\d+\s?(?:min(?:ute)?s?|hrs?|hours?)\b/gi) || [])
  .map((x) => x.replace(/\s+/g, " ").trim()))];
const norm = (v) => s(v).toLowerCase().replace(/[\s,]/g, "").replace(/minutes?|mins?/g, "min").replace(/hours?|hrs?/g, "hr");

// What was typed, as items. Accepts the needs card's text (one per line, "Name, price") or a list of {name, blurb}.
export function typedItems(input) {
  if (Array.isArray(input)) return input.map((x) => ({ name: s(x && x.name), blurb: s(x && x.blurb), detail: s(x && x.detail) })).filter((x) => x.name || x.blurb).slice(0, 20);
  return s(input).split(/\n+/).map((l) => tidyLine(l)).filter(Boolean).slice(0, 20).map((line) => ({ name: line, blurb: "", detail: "" }));
}

// The plain tidy, used when the AI can't answer: no rewording, just presentable.
export function plainTidy(items) {
  return typedItems(items).map((x) => {
    const facts = factsIn(`${x.name} ${x.blurb}`);
    let name = capFirst(tidyLine(x.name)), price = "";
    // "Adjustment, $49" keeps the name clean and the price beside it.
    const m = name.match(/^(.*?)(?:\s*[,:(]\s*|\s+)((?:from |starting at )?\$.*)$/i);
    if (m && m[1].trim()) { name = m[1].trim().replace(/[,(]$/, ""); price = m[2].replace(/\)$/, "").trim(); }
    return { name: clip(name, 48), price, blurb: x.blurb ? clip(sentence(x.blurb), 140) : "", detail: x.detail ? clip(sentence(x.detail), 420) : "", facts };
  });
}

export const POLISH_PROMPT = `You are tidying the list of services for a small business's website. Below is what the owner typed, one service per item. Reword each one so it reads clearly and sounds good to a customer, the way the owner would say it face to face.

Rules:
- Keep exactly the same services in exactly the same order. Never add, drop, merge or split a service.
- name: the service's name, 2 to 5 words, properly capitalised and spelled. Expand shorthand ("adj" is "Adjustment"). Don't put the price in the name.
- price: any price or length of time they typed for it, written neatly (like "$49" or "60 minutes, $80"). Keep every number exactly. Empty if they gave none.
- blurb: one sentence under 120 characters saying what the customer gets.
- detail: two or three short sentences for the services page. If they gave a price or length, mention it exactly.
- Only use facts they gave or things true of this service at any honest business. Never invent prices, times, results, guarantees, years, awards or credentials.
- Never use an em dash, en dash or hyphen between words. Use a comma or a new sentence. No emojis.
- Never use: unlock, elevate, leverage, seamless, robust, game changer, cutting edge, "look no further", "it's not just X, it's Y".
- Use contractions. Talk to the reader as "you". Don't start with a question.
HEALTH
Reply with JSON only: {"services":[{"name":"","price":"","blurb":"","detail":""}]}`;

const HEALTH_RE = /chiro|dental|dentist|med ?spa|medical|clinic|therap|physio|wellness|dermatolog|optom|audiolog|counsel|psych|massage/i;
export const promptFor = (biz, items) => POLISH_PROMPT.replace("HEALTH\n", HEALTH_RE.test(`${s(biz && biz.niche)} ${s(biz && biz.name)}`)
  ? "- This is a health business. Don't promise cures or results, don't diagnose.\n" : "")
  + `\n\nBUSINESS: ${s(biz && biz.name) || "Unknown"}${s(biz && biz.niche) ? ` (${s(biz.niche)})` : ""}\n\nWHAT THEY TYPED:\n`
  + items.map((x, i) => `${i + 1}. ${[x.name, x.blurb].filter(Boolean).join(": ")}`).join("\n");

// The model's answer, held to the rules. `typed` is typedItems(); the result always has one entry per typed item.
export function enforce(typed, answer) {
  const base = plainTidy(typed);
  let got = [];
  try { const j = typeof answer === "string" ? JSON.parse(s(answer).replace(/^```(json)?|```$/g, "").trim()) : answer; got = Array.isArray(j && j.services) ? j.services : []; } catch { got = []; }
  if (got.length !== base.length) return { services: base.map(({ facts, ...x }) => x), reworded: false };
  const services = base.map((b, i) => {
    const g = got[i] || {};
    const fix = (v) => tidyLine(s(v).replace(BANNED, "").replace(/\s{2,}/g, " "));
    const name = clip(capFirst(fix(g.name)) || b.name, 48);
    const price = fix(g.price) || b.price;
    const blurb = clip(sentence(fix(g.blurb)) || b.blurb, 140);
    let detail = clip(sentence(fix(g.detail)) || b.detail || blurb, 420);
    // 🔴 Every price or time he typed must still be there, in the words the website shows (it has no price slot).
    const said = norm(`${name} ${blurb} ${detail}`);
    const lost = b.facts.filter((f) => !said.includes(norm(f)));
    if (lost.length) detail = `${detail} ${lost.length === 1 && /\$/.test(lost[0]) ? `Price: ${lost[0]}.` : `${capFirst(lost.join(", "))}.`}`.trim();
    return { name, price, blurb, detail };
  });
  return { services, reworded: true };
}

export async function polishServices(input, biz = {}, { anthropic, models = ["claude-haiku-5-5", "claude-sonnet-5-5"], timeoutMs = 8000 } = {}) {
  const typed = typedItems(input);
  if (!typed.length) return { services: [], reworded: false };
  let ai = anthropic;
  try { ai = ai || new Anthropic(); } catch { ai = null; }
  for (const model of ai ? models : []) {
    try {
      const msg = await ai.messages.create({ model, max_tokens: 2000, messages: [{ role: "user", content: promptFor(biz, typed) }] }, { timeout: timeoutMs, maxRetries: 0 });
      const out = enforce(typed, (msg.content || []).filter((c) => c.type === "text").map((c) => c.text).join(""));
      if (out.reworded) return out;
    } catch { /* next model, then the plain tidy */ }
  }
  return { services: plainTidy(typed).map(({ facts, ...x }) => x), reworded: false };
}

// The needs card keeps a short list, one per line: "Name, price".
export const asLines = (services) => (services || []).map((x) => (x.price ? `${x.name}, ${x.price}` : x.name)).join("\n");
// The website's service cards: the price, if any, is already in the detail.
export const asSiteServices = (services) => (services || []).map((x) => ({ name: x.name, blurb: x.blurb, detail: x.detail }));
