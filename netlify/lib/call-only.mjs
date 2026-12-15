// 🔴 CALL ONLY MEANS EVERY WORD SAYS CALL (Bryson, 2026-12-14, Springbok's "How it works": step 1 said "Give us a call or
// send a message through the contact page", on a site that has no form: "make sure when a website is set to call only
// that everything else is updated towards that"). Copy written before the switch was flipped, or written by an AI that
// slipped, still offers a way in the page does not have. So, on a call-only site or landing page:
//   1. the writers are told (CALL_ONLY_RULE), and
//   2. every line is passed through callOnlyCopy as the page renders, which takes out "or send us a message", "fill out
//      the form", "message us through the contact page" and the like, and turns a line that offered ONLY that into a call.
// Pinned by tests/verify-call-only-copy.mjs. KB landing-contact-ways.
import { contactWaysOf, intakeOf, shownPhoneOf } from "./booking.mjs";

// The same test the website's contact page uses to drop its form.
export const isCallOnly = (cl) => { const phone = shownPhoneOf(cl); return !!phone && (!contactWaysOf(cl).form || intakeOf(cl).how === "call"); };

export const CALL_ONLY_RULE = "This business takes calls only. The website has no form and no email. Never mention a form, a contact page, filling anything in, or sending a message, an email, a text or a request. The way in is always a phone call.";

const PLACE = String.raw`(?:\s+(?:through|via|on|using|from|with|in)\s+(?:the|our|this)\s+(?:contact\s+|online\s+|quick\s+|short\s+)?(?:page|form|website|site)(?:\s+(?:below|here))?)?`;
const ALT = [
  String.raw`(?:send|drop|leave|shoot|fire\s+off)\s+(?:us\s+)?(?:a\s+|an\s+)?(?:quick\s+|short\s+)?(?:message|note|request|line|email|e-mail|text|enquiry|inquiry)` + PLACE,
  String.raw`(?:fill\s+out|fill\s+in|complete|submit|use)\s+(?:the|our|a|this)\s+(?:quick\s+|short\s+|simple\s+|easy\s+)?(?:contact\s+|online\s+|request\s+|quote\s+|booking\s+)?form(?:\s+below|\s+here)?` + PLACE,
  String.raw`(?:message|email|e-mail|text)\s+us` + PLACE,
  String.raw`(?:reach\s+out|get\s+in\s+touch|contact\s+us|book)\s+(?:online\s+)?(?:through|via|on|using)\s+(?:the|our)\s+(?:contact\s+|online\s+)?(?:page|form)`,
  String.raw`(?:use|visit|head\s+to|go\s+to)\s+(?:the|our)\s+contact\s+(?:page|form)`,
].join("|");
const OR_ALT = new RegExp(String.raw`,?\s+(?:or|and(?:\s+then)?)\s+(?:just\s+)?(?:${ALT})`, "gi");
const ALT_OR = new RegExp(String.raw`(?:${ALT}),?\s+or\s+(?=(?:just\s+)?(?:give|call|phone|ring))`, "gi");
const ALONE = new RegExp(String.raw`\b(?:${ALT})\b`, "gi");
const FORM_WORDS = /\b(?:the\s+form(?:\s+below)?|our\s+form|contact\s+form|online\s+form)\b/gi;

export function callOnlyCopy(text) {
  let s = String(text == null ? "" : text);
  if (!s || /^https?:\/\//.test(s)) return s;
  const before = s;
  s = s.replace(OR_ALT, "");
  s = s.replace(ALT_OR, "");
  s = s.replace(ALONE, (m, off, all) => { const start = off === 0 || /[.!?]\s*$/.test(all.slice(0, off)); return start ? "Give us a call" : "give us a call"; });
  s = s.replace(FORM_WORDS, "a quick call");
  if (s !== before) s = s.replace(/\s{2,}/g, " ").replace(/\s+([,.!?])/g, "$1").replace(/(^|[.!?]\s+)([a-z])/g, (m, a, b) => a + b.toUpperCase());
  return s;
}

// Every string inside a page's copy, skipping addresses and anything that is not words.
export function callOnlyDeep(v, depth = 0) {
  if (depth > 6) return v;
  if (typeof v === "string") return callOnlyCopy(v);
  if (Array.isArray(v)) return v.map((x) => callOnlyDeep(x, depth + 1));
  if (v && typeof v === "object") { const o = {}; for (const [k, x] of Object.entries(v)) o[k] = /url|logo|image|photo|src|href|link|slug|color|colour|font|design|layout|id$/i.test(k) ? x : callOnlyDeep(x, depth + 1); return o; }
  return v;
}
