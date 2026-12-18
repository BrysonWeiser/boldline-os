// "Write it for me" in the website editor (Bryson, 2026-12-17: "I also want there to be an option to ai generate copy such
// as the meet the doctor thing and other things"). One spot at a time: a headline, a service's lines, the About story, the
// gallery heading, the role and the few lines about a person in "Meet the doctor". It only RETURNS words: they land in the
// editor's draft, he reads them in the preview, and nothing changes until he presses Save.
//
// Every website rule applies, because the prompt starts from the website builder's own (buildPrompt): his facts only,
// nothing invented, no dashes, call only when the business takes calls only, every service area or none, and no staff
// names (NO_NAMES_RULE). The one name allowed is the one he typed for the person being written about.
// Reviews are never written here: they are the customers' own words. KB site-write.
import Anthropic from "@anthropic-ai/sdk";
import { buildPrompt } from "../functions/site-build-background.mjs";
import { humanize } from "./humanize.mjs";

const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}\u{2B00}-\u{2BFF}]/gu;
const s = (v, n) => String(v == null ? "" : v).replace(/\s+/g, " ").trim().slice(0, n);

export function writeRequest(body) {
  const b = body || {};
  const person = b.person && typeof b.person === "object" ? { name: s(b.person.name, 60), role: s(b.person.role, 80) } : null;
  return { spot: s(b.spot, 120), current: String(b.current == null ? "" : b.current).slice(0, 2000), about: s(b.about, 200),
    max: Math.max(20, Math.min(1500, Number(b.max) || 200)), paragraphs: !!b.paragraphs, person };
}

export function writePrompt(cl, req) {
  const base = buildPrompt(cl).replace(/^Write the copy for a small business website\.[^\n]*/, "Write ONE piece of text for this business's website.").replace(/\nFill in every field\.$/, "");
  const who = req.person ? `\nThis is about one person at the business, for the "Meet the team" part of the About page. ${req.person.name ? `The owner typed their name as "${req.person.name}". You may use that one name, because he chose it. No other person's name.` : "No name was given, so don't use one."}${req.person.role ? ` What they do: ${req.person.role}.` : ""} Don't invent their years of experience, degrees, schools or awards. Write about what they do for the people who come in.` : "";
  return `${base}

THE SPOT TO WRITE: ${req.spot || "a line of text"}${req.about ? `\nIt is about: ${req.about}` : ""}${who}
${req.current.trim() ? `What is there now (write a better version, keep any fact in it): ${req.current.trim()}` : "Nothing is there yet."}
Keep it under ${req.max} characters.${req.paragraphs ? " Write 2 or 3 short paragraphs with a blank line between them." : " One piece of text, no line breaks."}
Answer with ONLY the text itself. No quotes around it, no label, no notes.`;
}

export function cleanWritten(text, req) {
  let t = String(text || "").replace(EMOJI, "").trim().replace(/^["“'`]+|["”'`]+$/g, "").trim();
  t = req.paragraphs ? t.split(/\n\s*\n/).map((p) => humanize(p.replace(/\s+/g, " "), { join: ", " })).filter(Boolean).join("\n\n") : humanize(t.replace(/\s+/g, " "), { join: ", " });
  t = t.replace(/[—–]/g, ",");
  if (t.length > req.max) { const cut = t.slice(0, req.max); const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "), cut.lastIndexOf("? ")); t = end > req.max * 0.5 ? cut.slice(0, end + 1) : cut.replace(/\s+\S*$/, ""); }
  return t.trim();
}

export async function writeSpot(cl, body, { anthropic, models = ["claude-sonnet-5-5", "claude-haiku-5-5"], timeoutMs = 9000 } = {}) {
  const req = writeRequest(body);
  const ai = anthropic || new Anthropic();
  const started = Date.now();
  let last = null;
  for (const model of models) {
    const left = timeoutMs - (Date.now() - started); if (left < 2500) break;
    try {
      const msg = await ai.messages.create({ model, max_tokens: 900, messages: [{ role: "user", content: writePrompt(cl, req) }] }, { timeout: left, maxRetries: 0 });
      const t = cleanWritten((msg.content || []).filter((c) => c.type === "text").map((c) => c.text).join(""), req);
      if (t) return t;
    } catch (e) { last = e; }
  }
  throw new Error(last && /timeout|timed out/i.test(String(last.message)) ? "The writer took too long. Try again." : "The writer didn't answer just now. Try again.");
}
