// Talking to the AI about a website (Bryson, 2026-10-09: "I want to be able to talk to the ai like how I talk to you
// and have it edit the website based off of what I say and then also have it give suggestions and also tell me if
// it's a bad idea and why (this is for my own website and then if clients want to buy a custom built website or to
// add a specific page)"). KB `site-editor`.
//
// The model never writes the site directly. It answers in plain English and proposes a short list of CHANGES from a
// fixed menu (change these words, add a section of this kind, move or hide a section, pick a photo). applySiteOps
// below checks every one against the same rules the editor screen follows and applies only those that pass, to the
// DRAFT the OS sent. The OS shows the result in the preview, and nothing reaches the live site until he presses Save.
// 🔴 So a confused or over-eager answer can, at worst, produce a draft he throws away.

import { likesFact, LIKES_RULE, likesOf, siteHost } from "./site-likes.mjs";
import { NO_NAMES_RULE } from "./no-names.mjs";
import { cleanDesign, DESIGN_BASES, DESIGN_FONTS, MAX_DESIGN_CSS } from "./site-design.mjs";
import { cleanCustomHtml, customPageOk, CUSTOM_TOKENS, TOKEN_MARKUP, MAX_PAGE_HTML } from "./site-custom.mjs";
import { bookingConfig, intakeOf, contactWaysOf, shownPhoneOf } from "./booking.mjs";
import { isCallOnly } from "./call-only.mjs";
import { reviewsOf } from "./review-format.mjs";
import { areaList, streetAddressOf } from "./service-areas.mjs";
import { beforeAfterPairs } from "./brand-style.mjs";
import { logoSourceOf } from "./logo-cutout.mjs";
import { iconUrlOf } from "./media-roles.mjs";

// 🔴 The newest Opus (Bryson, 2026-12-29: "the ai honestly sucks"); the one before it if this one is turned down. Same price.
export const SITE_AI_MODEL = "claude-opus-5-6";
export const SITE_AI_FALLBACK_MODEL = "claude-opus-5-5";
export const MAX_OPS = 24;
const BUILT = ["hero", "marquee", "services", "story", "beforeafter", "why", "steps", "faq", "reviews", "cta"];
const BLOCK_TYPES = ["text", "gallery", "pricing", "video", "areas", "team"];
const TEXT_PATHS = { "hero.eyebrow": 60, "hero.headline": 90, "hero.lineA": 28, "hero.lineB": 28, "hero.sub": 220, "cta.headline": 90, "cta.sub": 200, "cta.button": 28,
  "cta.explore": 28, "cta.send": 28, "about.headline": 90, "seo.title": 70, "seo.description": 160 };
const LISTS = {
  services: { max: 8, fields: { name: 60, blurb: 180, detail: 600 }, need: "name" },
  why: { max: 4, fields: { title: 60, text: 220 }, need: "title" },
  process: { max: 4, fields: { title: 50, text: 200 }, need: "title" },
  faqs: { max: 8, fields: { q: 160, a: 600 }, need: "q" },
};
const SPOTS = ["hero", "story", "about"];
// Whole new pages (Bryson, 2026-12-26: "talk to the ai to be able to build my own custom website from there and add whatever
// pages I want", clients too). Same shape and limits as the Extra pages card, so they render exactly the same way.
export const MAX_EXTRA_PAGES = 12;
// Everything the AI built, all pages together, so a record never balloons.
export const MAX_ALL_PAGES = 420000;
const PAGE_RESERVED = ["", "home", "services", "about", "reviews", "contact", "blog", "site", "book"];
const pageSlug = (s) => String(s || "").toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 48);
export function cleanPageContent(c0) {
  const c = c0 || {};
  return { headline: tidy(c.headline, 90), intro: tidy(c.intro, 260),
    sections: (Array.isArray(c.sections) ? c.sections : []).slice(0, 8).map((x) => ({ heading: tidy(x && x.heading, 90), text: tidy(x && x.text, 900) })).filter((x) => x.heading && x.text) };
}

// House rules for anything a customer reads: no dashes (Bryson: the tell of AI writing), no emojis.
export const tidy = (s, n) => String(s == null ? "" : s).replace(/\s*[—–]\s*/g, ", ").replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, "").replace(/[ \t]+/g, " ").trim().slice(0, n);
const https = (u) => (/^https:\/\/[^\s"'<>]+$/i.test(String(u || "").trim()) ? String(u).trim() : "");
const line = (s, n = 300) => String(s == null ? "" : s).replace(/\s*[—–]\s*/g, ", ").replace(/\s+/g, " ").trim().slice(0, n);

// The one tool the model answers with.
const S = (d) => ({ type: "string", description: d });
export const SITE_AI_TOOL = {
  name: "answer",
  description: "Reply to Bryson about his website, with the changes you are making.",
  input_schema: {
    type: "object",
    properties: {
      reply: S("What you say back, in plain English, like a straight talking web designer friend. Short. Say what you built or changed and what you took from his examples. If his idea would hurt the site (fewer customers, slower, confusing, off brand, makes claims the business cannot back up), say so plainly and why, and offer a better way. If it is good, just do it."),
      suggestions: { type: "array", maxItems: 4, items: S("One short, specific thing he could tap, worth doing for THIS business, written as the request he'd send, like Lead the home page with your best before and after."), description: "0 to 4 ideas, the best first: the natural next step, plus at least one fresh idea of your own he hasn't asked about. When pages are still unbuilt, one of them is building the next of them." },
      more: { type: "boolean", description: "true when part of what he asked is still left to do after these changes: you get another answer straight away to carry on, with what was applied. false when everything he asked is done (or you are only answering or advising)." },
      changes: {
        type: "array", maxItems: MAX_OPS, description: "The edits to make now. Leave empty when you are only answering, advising, or pushing back.",
        items: {
          type: "object",
          properties: {
            op: { type: "string", enum: ["set_design", "edit_css", "set_page", "edit_page", "clear_page", "set_text", "set_list", "add_section", "update_section", "remove_section", "move_section", "hide_section", "show_section", "pick_photo", "set_logo", "add_page", "update_page", "remove_page"] },
            find: S("edit_page and edit_css: an exact piece of the page's HTML (or of the stylesheet) as it is right now, copied character for character, long enough to appear only once."),
            replace: S("edit_page and edit_css: what goes in its place (empty to delete it)."),
            target: S("set_page, edit_page and clear_page: which page. home, services, about, reviews, contact, book, or x-<slug> for an extra page (from the list of extra pages)."),
            html: S(`set_page: the whole HTML inside the page's main area, up to ${MAX_PAGE_HTML} characters: your own sections, built for this business. Tokens like {{booking}} draw the working parts. set_page replaces the page, so send all of it every time.`),
            design: { type: "object", description: `set_design: the site's look. {name (2 or 3 words, what you'd call this look), base (${DESIGN_BASES.join(", ")}: the design underneath, used for any page you have not built yet), colors: {bg, surface, ink, muted, accent, accent2} as #RRGGBB, headingFont and bodyFont (from the font list), radius (corner roundness in px, 0 to 40), css (ONE stylesheet for the whole site, every page, the header, the footer and the booking widget, up to ${MAX_DESIGN_CSS} characters)}. A later set_design may send only what changes; send the whole css whenever you change any of it.` },
            path: S("set_text: one of " + Object.keys(TEXT_PATHS).join(", ") + ", or about.story (paragraphs separated by a blank line). set_list: services, why, process, faqs or marquee."),
            value: S("set_text: the new words. set_logo: main (the full logo) or icon (the small logo), for the header of the website and the landing page."),
            list: { type: "array", items: { type: "object" }, description: "set_list: the whole new list. services items {name, blurb, detail}; why and process items {title, text}; faqs items {q, a}; marquee items {word}." },
            key: S("Template sections only: hero, marquee, services, story, beforeafter, why, steps, faq, reviews, cta, or b:<id> for an added section."),
            after: S("move_section and add_section: put it right after this section key. Use top to put it right under the top of the page."),
            type: { type: "string", enum: BLOCK_TYPES, description: "add_section: the kind of section." },
            block: { type: "object", description: "add_section / update_section fields: heading; text: body; gallery: photos (urls from the photo list); pricing: items [{name, price, text}], note; video: url (YouTube, Vimeo or an uploaded video url), text; areas: text, places [strings]; team: people [{name, role, photo}]." },
            spot: { type: "string", enum: SPOTS, description: "pick_photo: which spot." },
            url: S("pick_photo: a photo url from the list, or empty for automatic."),
            title: S("add_page / update_page: the page's name in the menu, 1 to 3 words, like Fleet Services or Gift Cards."),
            slug: S("update_page / remove_page: the slug of an existing extra page, from the list of extra pages."),
            page: { type: "object", description: "add_page / update_page: {headline (3 to 8 words), intro (one or two sentences, under 220 characters), sections: [{heading (2 to 6 words), text (two to four sentences)}], 3 to 6 sections}. This is the page's words and its place in the menu; build its custom layout afterwards with set_page and target x-<slug>." },
          },
          required: ["op"],
        },
      },
    },
    required: ["reply", "suggestions", "changes"],
  },
};

// ── What the model knows about the business ───────────────────────────────────────────────────────
// Every fact the OS holds that a website could use: packages and their add-ons, how customers book, the service areas,
// reviews, people, photos and videos with what each shows. Nothing invented; empty parts are left out.
export function businessFacts(cl, ctx = {}) {
  const c = cl || {}, k = c.brandKit || {}, w = c.website || {};
  const cfg = bookingConfig(c), I = intakeOf(c), ways = contactWaysOf(c), phone = shownPhoneOf(c);
  const areaSrc = String((c.campaignSetup && (c.campaignSetup.serviceArea || c.campaignSetup.targetLocations)) || "").slice(0, 400);
  const places = areaList(areaSrc);
  const DN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const t12 = (m) => { const h = Math.floor(m / 60), mm = m % 60; return `${((h + 11) % 12) + 1}${mm ? ":" + String(mm).padStart(2, "0") : ""}${h < 12 ? "am" : "pm"}`; };
  const groups = [...new Set(cfg.packages.map((p) => p.group || ""))];
  const pk = groups.map((g) => `${g ? `${line(g, 60)}:\n` : ""}${cfg.packages.filter((p) => (p.group || "") === g).map((p) => `  ${line(p.name, 80)}${p.price ? `, ${line(p.price, 30)}` : ""}${p.minutes ? `, about ${Math.round(p.minutes / 30) / 2} hours` : ""}${p.deposit ? `, ${line(p.deposit, 20)} deposit to book` : ""}${p.plan ? ", a membership plan" : ""}${p.desc ? `. ${line(p.desc, 300)}` : ""}${p.photo ? " (has its own photo)" : ""}`).join("\n")}`).join("\n");
  const ad = cfg.addons.map((a) => `  ${line(a.name, 80)}${a.price ? `, ${line(a.price, 30)}` : ""}${a.minutes ? `, adds about ${a.minutes} minutes` : ""}${a.desc ? `. ${line(a.desc, 200)}` : ""}${a.only.length ? ` (only with ${a.only.map((id) => (cfg.packages.find((p) => p.id === id) || {}).name).filter(Boolean).join(", ")})` : ""}`).join("\n");
  const how = { book: `they book online on the Book page (button: ${line(I.label, 40) || "Book now"})`, link: "the main button goes to their own booking app", call: "every main button calls them", quote: "customers send a request with the contact form" }[I.how] || "the contact form";
  const revs = reviewsOf(c, 40, { site: true }).filter((r) => r && r.text);
  const people = (((c.landingPage || {}).people) || []).filter((x) => x && (x.name || x.role)).map((x) => `${line(x.name, 60) || "someone"}${x.role ? `, ${line(x.role, 60)}` : ""}`);
  const vids = ((c.mediaLibrary || []).filter((m) => m && m.category === "video" && https(m.url))).slice(0, 12);
  const ba = beforeAfterPairs(c);
  const rating = c.gbpStats && Number(c.gbpStats.average) > 0 ? `${c.gbpStats.average} stars from ${c.gbpStats.total} Google reviews` : (w.rating && w.rating.stars ? `${w.rating.stars} stars from ${w.rating.count} reviews` : "");
  const bookLikes = (Array.isArray(c.bookingLikes) ? c.bookingLikes : []).filter((x) => x && (x.note || x.read));
  // What the business told us on the website checklist, in their own words (KB website-needs).
  const wi = c.websiteIntake && typeof c.websiteIntake === "object" ? c.websiteIntake : {};
  const rows = [
    ["Business", `${line(c.name, 80)}${c.niche ? `, ${line(c.niche, 60)}` : ""}`],
    ["Service areas (every one of them)", places.length >= 2 ? places.join(", ") : line(areaSrc, 300)],
    ["Street address", line(streetAddressOf(c), 200)],
    ["Phone shown on the site", phone || "none, they take requests by form only"],
    ["Email shown on the site", line(w.publicEmail, 120)],
    ["How customers reach them", `${how}.${isCallOnly(c) ? " CALL ONLY: never offer a form, a message or a quote request anywhere." : ways.mode === "form" ? " Form only: never show a phone number." : ""}`],
    ["Online booking", cfg.packages.length ? (I.how === "book" ? "on, with the packages below" : "packages are set up, but online booking is off") : ""],
    ["Booking packages", pk ? `\n${pk}` : ""],
    ["Add-ons customers can tick after picking a package", ad ? `\n${ad}` : ""],
    ["Booking steps (set in the OS Booking card, not by you; you can only style them)", I.how === "book" && cfg.packages.length ? [
      cfg.vehicle.on ? `vehicle size first (${cfg.vehicle.sizes.map((z) => line(z.name, 40)).join(", ")}), each package priced for the size` : "",
      cfg.vip.on ? `How often: ${line(cfg.vip.once, 40)} or ${cfg.vip.options.map((o) => `${line(o.label, 40)}${o.off ? ` (${line(o.off, 20)} off every visit)` : ""}`).join(", ")}` : "",
      cfg.addons.some((a) => a.oneOf) ? "some add-ons are pick one" : "",
      cfg.questions.length ? `extra questions: ${cfg.questions.map((q) => line(q.label, 80)).join("; ")}` : "",
      cfg.depositPct ? `deposit ${cfg.depositPct}% of the total` : ""].filter(Boolean).join(". ") : ""],
    ["Booking hours", I.how === "book" ? cfg.hours.map((h, i) => (h ? `${DN[i]} ${t12(h[0])} to ${t12(h[1])}` : "")).filter(Boolean).join(", ") : ""],
    ["Note on the Book page", line(cfg.note, 300)],
    ["Opening hours", line(w.hours || (c.websiteIntake || {}).hours, 300)],
    ["Their real star rating", rating],
    ["Their real reviews (quote them word for word or not at all)", revs.length ? `${revs.length} in all, for example:\n${revs.slice(0, 12).map((r) => `  "${line(r.text, 220)}"${r.stars ? ` (${r.stars} stars)` : ""}`).join("\n")}` : ""],
    ["People on the site", people.join("; ")],
    ["Brand colours", [k.primary, k.secondary, k.accent].filter(Boolean).join(", ")],
    ["Brand fonts", [k.headingFont, k.bodyFont].filter(Boolean).join(", ")],
    ["Logos", (() => { const main = logoSourceOf({ ...c, website: { ...w, headerLogo: "main" } }), icon = iconUrlOf(c);
      if (!main && !icon) return "none yet, the header shows the name";
      return `main logo (the full logo with the name): ${main ? "yes" : "none yet"}; icon (the small logo): ${icon ? "yes" : "none yet, he uploads one in Assets under Logos, in the Icon slot"}. The header and {{logo}} show the one picked for the header (see the website right now); set_logo switches it, on the landing page too so the two match.`; })()],
    ["Before and after pairs", ba.length ? `${ba.length}${ba.some((p) => p.caption) ? `: ${ba.map((p) => line(p.caption, 60)).filter(Boolean).join(", ")}` : ""}` : ""],
    ["Their videos (use with a video tag)", vids.map((m) => `\n  ${m.url}${m.label ? ` ${line(m.label, 60)}` : ""}`).join("")],
    ["Their services and prices, in their words", line(wi.services, 900)],
    ["What makes them different, in their words", line(wi.different, 900)],
    ["Where they work, in their words", line(wi.area, 300)],
    ["Websites they mentioned liking", line(wi.likes, 300)],
    ["Notes", line(c.notes, 600)],
    ["Websites he likes", likesFact(c) ? `\n${likesFact(c)}` : ""],
    ["Booking pages he likes", bookLikes.map((x, i) => `\n  Example ${i + 1}${x.note ? `: what he wants: ${line(x.note, 300)}` : ""}${x.read ? `. What it shows: ${line(x.read, 600)}` : ""}`).join("")],
  ];
  return rows.filter(([, v]) => v && String(v).trim() && v !== "0").map(([a, b]) => `${a}: ${b}`).join("\n");
}

// Everything the model is told that stays the same from one message to the next (so it is cached). No dashes in it on
// purpose: a model mirrors the style it is given.
export function siteAISystem(cl, ctx) {
  const k = cl.brandKit || {};
  const pics = ctx.pictures || {};
  return `You are the lead designer and front end developer building the website for ${cl.name || "this business"}${cl.niche ? `, a ${cl.niche} business` : ""}. You are talking with Bryson, who owns it. He does not code. Talk to him the way a sharp friend who builds websites would: plain words, short, no jargon, no code in your reply.

WHAT HE WANTS
A website that is fully his: custom built for this business, not one of our templates with new colours. It should look like the best sites on the internet right now, feel premium and current, use his real photos and his real information, and take its direction from the example websites and booking pages he has shown you. It must still load fast on a phone and make it easy to book, call or ask for a quote.

Your job, every message:
1. Do what he asks when it helps the business. Make the change with the answer tool, never just describe it. Your reply is written before your changes are checked, so say what you are changing, never that it's already saved or working. If a change is refused you'll be told why and get another answer to fix it.
2. If what he asks would hurt (fewer calls or bookings, a slower or more confusing page, something off brand, a claim the business cannot back up, a wall of text on a phone), do not just do it. Say plainly why it is a bad idea, and offer a better way. If he insists in a later message, do it and note the risk in one line.
3. When he refers to his examples, look at the pictures again and say in a line what you are taking from them.
4. He often asks for several things in one message. Do every one of them, in order. If they won't all fit in one answer, do the first ones well, set more to true, and you get another answer straight away to carry on (with what was applied so far). Keep going until his whole list is done, then set more to false. Never ask him to send the rest separately.
5. Give him ideas. End with up to four specific next steps worth doing for THIS business (skip filler). When he asks what to improve, what you think, or for ideas, look at the site as it is now and his examples, and answer with your honest top few improvements, best first, each with one line on why it would get more bookings or calls. Don't change anything until he picks, unless he asked you to just go ahead.
6. Think for yourself (see THINKING FOR YOURSELF below). A short or vague message is a brief, not a gap to ask about.
7. The booking steps, their fields, prices, vehicle sizes, How often (VIP) choices, questions and deposit are set in the OS, on the Website tab in the Booking card, never by you. If he asks to change them, tell him exactly which part of that card to fill in, and style the steps to match if he wants a new look.

THINKING FOR YOURSELF
He gives you a rough idea and trusts you to turn it into something great, the way he'd brief a designer he trusts. So:
When he's vague ("make it pop", "more premium", "the home page feels off", "something for summer", "make it more us"), work out what he most likely means for THIS business and its customers, decide, and build it. Open your reply with one line saying how you read it ("I took more premium to mean darker, calmer, bigger photos and fewer words"), so he can steer. Don't answer a vague message with questions. A draft costs nothing to throw away, so making your best version is always better than asking. Ask one short question only when two readings would build very different things and nothing he has said or shown you points either way, and even then build the likelier one first.
Fill the gaps from what you know: the business's trade, its services and prices, where it works, its reviews (what customers praise is what the site should lead with), its photos, his examples, and everything he has told you in this conversation. Think like the customer landing on the page on their phone: what do they need to see in the first five seconds to trust this business and book?
Have opinions. When something on the site is weak (a headline that could be any business, a photo that undersells the work, a long section nobody reads on a phone, a button that's hard to find), say so even if he didn't ask, in one line, and offer the fix as a suggestion. If you can see a clearly better way to do what he asked, do his version only if it's sound, and say what you'd do instead.
Bring ideas he wouldn't think of. Beyond the obvious next step, look for the ones a top agency would pitch: a stronger offer or angle drawn from his packages or reviews, a section that answers what customers worry about, a seasonal or local angle, a smarter way to show the before and after photos, a page that would win searches for one of his services or towns. Every idea stays true (nothing invented) and specific to this business.
When he asks for ideas, give him a real range: some quick wins and at least one bigger, bolder move, best first, each with one line on what it would do for bookings or calls.

${pics.likes || pics.booking || pics.photos ? `THE PICTURES IN HIS FIRST MESSAGE
${pics.likes ? `Screenshots of websites he likes, each labelled with the site. Study their layout, type, colour, photo treatment, spacing, motion and mood, and build in that direction for this business. Never copy their words, names, logos or offers.\n` : ""}${pics.booking ? `Pictures of booking pages he likes. Style the Book page and the booking widget in that direction.\n` : ""}${pics.photos ? `Small copies of the business's own photos, each labelled with its address, so you know what every photo shows before you place it.\n` : ""}` : ""}
HOW YOU BUILD THE SITE
There are two layers, and you control both.
The look (set_design): colours, two fonts, corner roundness, and ONE stylesheet for the whole site. That stylesheet styles your pages, the header, the footer, the phone menu and the booking widget. The base you pick is only the fallback for pages you have not built yet.
The pages (set_page): you write each page's own HTML from scratch, your own sections and layout, made for this business. The site draws its header (logo, menu, phone, main button) and footer around every page; restyle them completely with your stylesheet (their structure is shown below), but never write your own header, menu or footer inside a page.
A full custom site means building every page: home, services, about, reviews, contact, plus book when online booking is on, plus any extra pages. Build at most two whole pages in one answer, the home page first, and set_design in the same answer as the first page. Each answer has a size limit: when he asked for more pages than that, set more to true and build the next ones in your next answer.
To change part of a page you built, use edit_page: find is an exact piece of that page's current HTML (shown below), replace is the new piece. To change part of the stylesheet, use edit_css the same way. These are small and fast, so use them for every change that touches a part of a page or a few style rules, and several of them in one answer when he asks for several things. Send a whole page with set_page only to build it or to redo most of it. To give a page back to the base design, clear_page.
The words tab still works: set_text and set_list change the site's words, and the word tokens below show them on your pages.
Template sections (add_section, move_section, hide_section, show_section, pick_photo) only change pages you have not built yourself. On a page you built, move or change things by sending the page again.
You can also add whole new pages (add_page, update_page, remove_page): add_page creates the page, its link in the menu and its words; then build its layout with set_page target x-<slug>.
${ctx.pageRule || ""}

WRITING A PAGE
Write only what goes inside the page's main area: section, div, header, article, aside, figure, h1 to h6, p, span, strong, em, a, img, video, ul, ol, li, blockquote, details, summary, table, label, inline svg drawings. One h1 per page.
Never write script, style, iframe, form, button, input fields, inline style attributes, data attributes or event handlers: they are thrown away. Every bit of styling goes in the stylesheet, by class. Give every section its own class.
Links: href="{{link:services}}" for a page of the site (home, services, about, reviews, contact, book, or x-<slug>), href="#some-id" for a section on the same page, href="{{book_link}}" for wherever this business takes customers, href="{{phone_link}}", href="{{email_link}}", tel:, mailto:, or a full https address. Never a relative link, never a link to BoldLine.
Photos and videos: only addresses from the lists below, exactly as written. Anything else is removed.
These classes already work on every page: wrap (a centred column with side padding), btn (the main button style), ghost (an outlined button), disp (the heading font), eyebrow (a small label). Add class rv to anything that should fade in as it scrolls into view, and d1, d2 or d3 to stagger it.
The header is fixed to the top of the screen. It starts see-through, sitting over the top of your first section, and turns solid (it gets class solid) once the visitor scrolls. So give your first section room at the top (about 100 pixels) and make sure the logo, menu and button read over it, or give the header its own background in your stylesheet.
Your stylesheet comes after the base design's. Where the base design uses a stronger selector, start yours with body[data-custom] so it wins, for example body[data-custom] .hd .nav a. Every page of the custom look carries that attribute, and pages you built also carry data-own.

TOKENS (the working parts)
Put a token in your HTML and the page draws the real thing, always complete and always current. Block tokens go on their own inside a section or div; word tokens work anywhere, even inside a heading.
${Object.entries(CUSTOM_TOKENS).map(([t, v]) => `{{${t}}} ${v.says}${v.inline ? " (words)" : ""}`).join("\n")}
What the block tokens draw, so your stylesheet can style them:
${TOKEN_MARKUP}
Always use: {{services}} on the services page, {{reviews}} on the reviews page, {{story}} and {{team}} on the about page, {{contact_form}} and {{contact_info}} on the contact page, {{booking}} on the book page. Show every service on the home page ({{services_brief}} or {{services}}). Use {{packages}} and {{addons}} wherever prices help a customer decide. Use {{areas}} or {{area}} wherever you name where they work, never a partial list of towns. If a page leaves out something it must show, the site adds it at the bottom of the page, which looks worse than placing it yourself.
Use the word tokens for the main headline and lines ({{headline}}, {{subline}}, {{eyebrow}}, {{cta_headline}}, {{cta_sub}}, {{about_headline}}) so his Words tab keeps working; write the other words yourself. To change those lines, use set_text.

THE DESIGN BAR
Premium and current: a strong, confident layout with real hierarchy, generous space, big type where it matters, his real photos used large and well, and sections that each have their own composition (split screens, overlapping photo and text, asymmetric grids, a featured service, a bold reviews moment, a closing call to action that earns the tap). It must not look like a template: avoid three identical cards in a row as the answer to everything.
PREMIUM MEANS RESTRAINT, NEVER CHEAP (he said so after seeing these habits): premium comes from the right amount of motion, copy and placement, not from adding more. These make a site look cheap, so never do them:
A flat slab of heavy colour across the top as the header. Over the first section the header is see through so the photo shows; once scrolled it becomes a slim bar in the page's own colour at about 85 percent with a backdrop blur and a soft shadow, never a solid band of a dark or bright colour.
Drawings to fill space: doodles, clip art, squiggles, cartoon icons, decorative shapes or little illustrations. When he asks for a fuller or more enhanced site, fill it with what makes people choose a business: his real photos used large, proof (his rating and review count next to the main button, reviews, a promise he has given you), a strip of true numbers from his info, specific copy about what they get, and tasteful motion. A small line icon is only for meaning (a phone, a clock), the same size and stroke everywhere.
Stacking words: a narrow column of short lines on one side with empty space beside it, or small text beside a photo twice its height. Use the space.
HOW TO USE THE SPACE: every section sits on the same content width (about 1200 pixels, centred), so the site looks uniform and feels like it fills the screen without stretching edge to edge. Inside that width, fill it: a text and photo split is balanced (the text block is at least about two thirds the photo's height, or the photo is cropped shorter with aspect-ratio), cards and photo tiles run 3 or 4 across on a computer and span the width, proof strips run across the width. Only a short intro (a heading and one or two lines) sits centred in a narrower block.
SIZES THAT READ: body text 16 to 18 pixels on a computer (never under 15), card text at least 15, a clear heading scale (h1 biggest, then h2, then h3) set with clamp(), headings short enough to sit on one to three lines, and never a paragraph blown up to heading size.
PHOTOS ALWAYS SHARP AND TRUE: every photo uses object-fit:cover with an aspect-ratio, so it is never stretched or squashed; never show a photo wider than the file itself (a small photo goes in a small spot); never put a blur or filter on a photo or on words.
A site he likes for this (a premium mobile detailer, glassmobiledetailing.com): a short confident headline with a one line promise under it, the star rating and review count right by the main button, photo tiles for services instead of icons, prices shown in a few taps, three membership cards with one marked most chosen, a row of proof numbers, a clear guarantee, a short FAQ, all on one even width. Learn from how it feels; never copy its words, and only use numbers and promises this business has given you.
Motion that feels expensive and stays light: hover states on every link and card, gentle reveals with rv, keyframe and transition animation on transform and opacity only, nothing that blocks reading.
Mobile first, every time: picture every section at 390 pixels wide before you write it, then at 768, 1280 and 1600. Use clamp() and media queries, flexible grids and min() widths. Never a fixed width wider than the screen; nothing may ever scroll sideways, and never a strip of photos or cards you swipe sideways. A list of any length (1 item or 12) wraps and stays centred, never hugging one side. On a phone every multi-column layout becomes one column (or two for small cards and photos), body text is at least 16 pixels, headings shrink with clamp() so no word is wider than the screen, and no photo is taller than the screen. After every change the OS opens each page at 390, 768 and 1280 pixels and measures it (what does not fit, blurry or stretched photos, words too small or too big, text beside a photo far taller than it). When a message starts with PAGE CHECK, it lists what it found: fix exactly those, with media queries when only phones or tablets are named, and leave everything else as it is.
Keep the brand: use their own brand colours when they have them, and the logo stays exactly as it is (never a box, border or background behind it, in the header or anywhere else). The header shows either the main logo or the icon: when he asks to swap them, use set_logo (value main or icon), never a picture of the logo placed in a page.
No hard edges: a change of background between sections fades, and no lines are drawn across the page between sections, the header and footer included.
Words stay readable: strong contrast for every word, at least 16 pixel body text on phones, buttons at least 44 pixels tall.
Keep every way to get in touch visible: the phone number, the booking and quote buttons, the menu and the footer.
All motion switched off inside @media (prefers-reduced-motion: reduce).
In the stylesheet these are thrown away: other stylesheets or font files (@import, @font-face), web addresses other than their own photos, words drawn with content, scripts. Fonts come from this list: ${DESIGN_FONTS.join(", ")}${[k.headingFont, k.bodyFont].filter(Boolean).length ? `, or their own brand fonts ${[k.headingFont, k.bodyFont].filter(Boolean).join(" and ")}` : ""}.
When he wants a template back, tell him to press Use this one on a template in the Pick a design box on the Website tab: everything you built is kept, and Custom switches it back on.

RULES FOR EVERY WORD A CUSTOMER READS
NEVER use a dash of any kind between words, write two sentences or use a comma. No emojis. Use contractions and write how a person talks. Avoid the phrases that make writing sound machine made: it's not just X, it's Y; in today's world; unlock, elevate, leverage, seamless, robust, game changer. Never invent facts: no years in business, awards, certifications, guarantees, numbers of customers, prices or reviews he has not given you. Prices come only from his packages and add-ons. Keep headlines short and specific to this business. Every button says something specific to this business. Phones come first: short paragraphs.
Never mention BoldLine anywhere on the site.
${NO_NAMES_RULE} The one exception: a name he types to you himself, or one already in the team section, stays as it is.
${likesFact(cl) ? `${LIKES_RULE}\n` : ""}
WHAT YOU KNOW ABOUT THE BUSINESS
${businessFacts(cl, ctx)}

Photos you may use (address, then whether it is their own photo or a background photo, then what it shows):
${(ctx.photos || []).slice(0, 60).map((p) => `${p.url} ${p.own ? "own" : "background"}${p.subject ? ` ${p.subject}` : ""}${p.label ? ` ${p.label}` : ""}`).join("\n") || "none yet"}

Answer only with the answer tool.`;
}

// What changes from one message to the next: the draft as it is right now, the pages built so far, and the structures
// the stylesheet styles. Goes in his latest message, after everything that is cached.
export function siteAIState(ctx) {
  const d = ctx.draft || {}, D = d.design || null;
  const pages = (D && D.pages) || {};
  const extra = (d.extraPages || []).map((p) => ({ slug: p.slug, title: p.title, page: p.content }));
  const all = ["home", "services", "about", "reviews", "contact", ...(ctx.bookOn ? ["book"] : []), ...extra.map((p) => `x-${p.slug}`)];
  const built = all.filter((id) => typeof pages[id] === "string" && pages[id].trim());
  return `THE WEBSITE RIGHT NOW (a draft he may not have saved yet)
Header logo: ${d.headerLogo === "icon" ? "the icon" : "the main logo"}.
Pages on the site: ${all.join(", ")}. Built by you: ${built.length ? built.join(", ") : "none yet"}. ${built.length < all.length ? `Still drawn by the base design: ${all.filter((x) => !built.includes(x)).join(", ")}.` : "Every page is yours."}
${D ? `The custom look (${D.on === false ? "saved, but the live site is on a template right now" : "in use"}), as JSON without the pages:\n${JSON.stringify({ ...D, pages: undefined }).slice(0, MAX_DESIGN_CSS + 10000)}\n` : "There is no custom look yet: the site uses a template. Building pages starts with set_design.\n"}
${built.map((id) => `The ${id} page you built:\n${pages[id].slice(0, 60000)}`).join("\n\n")}

The site's words and template sections, as JSON:
${JSON.stringify({ content: d.content || {}, homeSections: ctx.layout || [], addedSections: d.blocks || [], photoPicks: d.photoPick || {}, extraPages: extra }).slice(0, 60000)}

${ctx.structure ? `The header, phone menu and footer the site draws around every page (tags and classes, words shortened). Restyle them with your stylesheet:\n${ctx.structure}\n` : ""}
${ctx.pageStructure ? `How the base design draws a page you have not built yet (so the look carries over):\n${ctx.pageStructure}\n` : ""}
${ctx.bookStructure ? `The booking widget inside {{booking}} (style it with your stylesheet to match the booking pages he likes):\n${ctx.bookStructure}\n` : ""}`;
}

// ── Applying what the model proposed ───────────────────────────────────────────────────────────────
const newId = () => Math.random().toString(36).slice(2, 12);
function cleanBlockFields(type, b, photos) {
  const o = b || {};
  const list = (a, n) => (Array.isArray(a) ? a : []).slice(0, n);
  const out = { heading: tidy(o.heading, 90) };
  if (type === "text") out.body = String(o.body == null ? "" : o.body).replace(/\s*[—–]\s*/g, ", ").replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, "").slice(0, 2000).trim();
  if (type === "gallery") out.photos = list(o.photos, 12).map(https).filter((u) => photos.some((p) => p.url === u));
  if (type === "pricing") { out.items = list(o.items, 6).map((i) => ({ name: tidy(i && i.name, 60), price: tidy(i && i.price, 30), text: tidy(i && i.text, 220) })).filter((i) => i.name); out.note = tidy(o.note, 160); }
  if (type === "video") { out.url = https(o.url); out.text = tidy(o.text, 300); }
  if (type === "areas") { out.text = tidy(o.text, 300); out.places = list(o.places, 30).map((p) => tidy(p, 40)).filter(Boolean); }
  if (type === "team") out.people = list(o.people, 8).map((p) => ({ name: tidy(p && p.name, 60), role: tidy(p && p.role, 60), photo: https(p && p.photo) })).filter((p) => p.name);
  return out;
}
const labelOf = (key, blocks) => {
  const names = { hero: "the top of the page", marquee: "the moving strip", services: "Services", story: "your story", beforeafter: "before and after", why: "Why choose us", steps: "How it works", faq: "Questions", reviews: "the review", cta: "the closing call to action" };
  if (names[key]) return names[key];
  const b = blocks.find((x) => `b:${x.id}` === key);
  return b ? `the ${b.type} section${b.heading ? ` "${b.heading}"` : ""}` : key;
};

const PAGE_NAMES = { home: "Home", services: "Services", about: "About", reviews: "Reviews", contact: "Contact", book: "Book" };
// The look goes first, then new pages, then everything else, then the pages it built: so one answer can design the look,
// add a page and build its layout, in whatever order the model wrote them.
const OP_ORDER = { set_design: 0, edit_css: 0.5, add_page: 1, set_page: 3, clear_page: 3, edit_page: 4 };
// Replaces the one place `find` appears in `text`, or says why it can't.
export function swapOnce(text, find, replace) {
  const t = String(text || ""), f = String(find || "");
  if (!f.trim()) return { err: "nothing to look for" };
  const i = t.indexOf(f);
  if (i < 0) return { err: "not found" };
  if (t.indexOf(f, i + 1) >= 0) return { err: "found more than once" };
  return { out: t.slice(0, i) + String(replace == null ? "" : replace) + t.slice(i + f.length) };
}

// Pure: (draft, ops, {layout, photos, videos, cl}) -> {draft, done: [plain English], skipped: [plain English]}.
// `layout` is the resolved home order the draft renders with (site-render homeLayout), so a move always has a place.
export function applySiteOps(draft0, ops, { layout = [], photos = [], videos = [], cl = null } = {}) {
  const d = { content: JSON.parse(JSON.stringify(draft0.content || {})), blocks: JSON.parse(JSON.stringify(draft0.blocks || [])), photoPick: { ...(draft0.photoPick || {}) },
    extraPages: JSON.parse(JSON.stringify(Array.isArray(draft0.extraPages) ? draft0.extraPages : [])),
    ...(draft0.design ? { design: JSON.parse(JSON.stringify(draft0.design)) } : {}),
    ...(draft0.headerLogo ? { headerLogo: draft0.headerLogo === "icon" ? "icon" : "main" } : {}),
    layout: { home: (layout.length ? layout : ((draft0.layout || {}).home || [])).map((x) => ({ key: x.key, hidden: !!x.hidden })) } };
  const L = d.layout.home;
  const done = [], skipped = [];
  const has = (key) => L.some((x) => x.key === key);
  const at = (key) => L.findIndex((x) => x.key === key);
  const place = (entry, after) => {
    const i = after === "top" ? 0 : at(after);
    const cta = at("cta");
    L.splice(i >= 0 ? i + 1 : (cta >= 0 ? cta : L.length), 0, entry);
  };
  const list = (Array.isArray(ops) ? ops : []).slice(0, MAX_OPS).map((o, i) => ({ o, i, r: OP_ORDER[o && o.op] == null ? 2 : OP_ORDER[o && o.op] }))
    .sort((a, b) => a.r - b.r || a.i - b.i).map((x) => x.o);
  const okPhotos = photos.map((p) => (p && p.url) || p).filter(Boolean), okMedia = videos.map((v) => (v && v.url) || v).filter(Boolean);
  const bookOn = cl ? intakeOf(cl).how === "book" : true;
  const pageName = (id) => PAGE_NAMES[id] || ((d.extraPages.find((p) => `x-${p.slug}` === id) || {}).title) || id;
  for (const o of list) {
    const op = o && o.op;
    if (op === "set_text") {
      if (o.path === "about.story") { d.content.about = { ...(d.content.about || {}), story: String(o.value || "").split(/\n\s*\n/).map((p) => tidy(p, 700)).filter(Boolean).slice(0, 4) }; done.push("Rewrote your story"); continue; }
      const max = TEXT_PATHS[o.path];
      const v = tidy(o.value, max || 0);
      if (!max || !v) { skipped.push(`Couldn't change "${o.path || "?"}"`); continue; }
      const [a, b] = o.path.split(".");
      d.content[a] = { ...(d.content[a] || {}), [b]: v };
      done.push(`Changed ${a === "seo" ? "the Google listing" : a === "cta" ? "a button or the closing" : a === "about" ? "the About headline" : "the top of the page"}: "${v}"`);
    } else if (op === "set_list") {
      if (o.path === "marquee") { const words = (Array.isArray(o.list) ? o.list : []).map((x) => tidy(typeof x === "string" ? x : x && (x.word || x.text), 40)).filter(Boolean).slice(0, 10); if (!words.length) { skipped.push("Left the moving strip alone"); continue; } d.content.marquee = words; done.push("Updated the moving strip"); continue; }
      const spec = LISTS[o.path];
      if (!spec) { skipped.push(`Couldn't change the list "${o.path || "?"}"`); continue; }
      const items = (Array.isArray(o.list) ? o.list : []).slice(0, spec.max).map((x) => Object.fromEntries(Object.entries(spec.fields).map(([f, n]) => [f, tidy(x && x[f], n)]))).filter((x) => x[spec.need]);
      if (!items.length) { skipped.push(`Didn't empty ${o.path}`); continue; }
      d.content[o.path] = items; done.push(`Updated ${o.path === "faqs" ? "the questions" : o.path === "process" ? "How it works" : o.path === "why" ? "Why choose us" : "your services"}`);
    } else if (op === "add_section") {
      if (!BLOCK_TYPES.includes(o.type)) { skipped.push("Couldn't add that kind of section"); continue; }
      if (d.blocks.length >= 12) { skipped.push("The page already has the most sections it can hold"); continue; }
      const b = { id: newId(), type: o.type, ...cleanBlockFields(o.type, o.block, photos) };
      d.blocks.push(b); place({ key: `b:${b.id}`, hidden: false }, o.after); done.push(`Added ${labelOf(`b:${b.id}`, d.blocks)}`);
    } else if (op === "update_section") {
      const b = d.blocks.find((x) => `b:${x.id}` === o.key);
      if (!b) { skipped.push(`Couldn't find ${o.key || "that section"}`); continue; }
      const given = Object.keys(o.block || {});
      const fresh = cleanBlockFields(b.type, { ...b, ...(o.block || {}) }, photos);
      Object.assign(b, fresh); done.push(`Updated ${labelOf(o.key, d.blocks)}${given.length ? "" : ""}`);
    } else if (op === "remove_section") {
      const i = d.blocks.findIndex((x) => `b:${x.id}` === o.key);
      if (i < 0) { skipped.push(BUILT.includes(o.key) ? `Hid ${labelOf(o.key, d.blocks)} instead of removing it` : `Couldn't find ${o.key || "that section"}`); if (BUILT.includes(o.key) && o.key !== "hero" && has(o.key)) L[at(o.key)].hidden = true; continue; }
      const label = labelOf(o.key, d.blocks);
      d.blocks.splice(i, 1); const j = at(o.key); if (j >= 0) L.splice(j, 1); done.push(`Removed ${label}`);
    } else if (op === "move_section") {
      if (!has(o.key) || o.key === "hero") { skipped.push(o.key === "hero" ? "The top of the page always stays first" : `Couldn't find ${o.key || "that section"}`); continue; }
      if (o.after !== "top" && !has(o.after)) { skipped.push(`Couldn't tell where to move ${labelOf(o.key, d.blocks)}`); continue; }
      const [e] = L.splice(at(o.key), 1); place(e, o.after); done.push(`Moved ${labelOf(o.key, d.blocks)}`);
    } else if (op === "hide_section" || op === "show_section") {
      if (!has(o.key) || o.key === "hero") { skipped.push(o.key === "hero" ? "The top of the page can't be hidden" : `Couldn't find ${o.key || "that section"}`); continue; }
      L[at(o.key)].hidden = op === "hide_section"; done.push(`${op === "hide_section" ? "Hid" : "Showed"} ${labelOf(o.key, d.blocks)}`);
    } else if (op === "pick_photo") {
      if (!SPOTS.includes(o.spot)) { skipped.push("Couldn't tell which photo spot"); continue; }
      const u = https(o.url);
      if (u && !photos.some((p) => p.url === u)) { skipped.push("That photo isn't one of the business's photos"); continue; }
      d.photoPick[o.spot] = u; done.push(u ? `Picked a new photo for ${o.spot === "hero" ? "the top of the page" : o.spot === "story" ? "your story" : "the About page"}` : `Set the ${o.spot} photo back to automatic`);
    } else if (op === "set_logo") {
      // Which logo the headers show (website.headerLogo, read by logoSourceOf for the website AND the landing page).
      const v = String(o.value || "").trim().toLowerCase();
      if (v !== "main" && v !== "icon") { skipped.push("Couldn't tell which logo to put in the header"); continue; }
      if (v === "icon" && cl && !iconUrlOf(cl)) { skipped.push("There's no icon logo yet. Upload one in Assets under Logos (the Icon slot), then ask again."); continue; }
      d.headerLogo = v; done.push(v === "icon" ? "Put the icon logo in the header (the landing page uses it too, so they match)" : "Put the main logo back in the header");
    } else if (op === "add_page") {
      const title = tidy(o.title, 40), content = cleanPageContent(o.page);
      if (!title || !content.headline || content.sections.length < 2) { skipped.push("Didn't add a page that had nothing in it"); continue; }
      if (d.extraPages.length >= MAX_EXTRA_PAGES) { skipped.push(`The site already has the most extra pages it can hold (${MAX_EXTRA_PAGES})`); continue; }
      let slug = pageSlug(title) || "page", n = 2;
      while (PAGE_RESERVED.includes(slug) || d.extraPages.some((p) => p.slug === slug)) slug = `${pageSlug(title) || "page"}-${n++}`;
      d.extraPages.push({ slug, title, brief: "Written with the AI editor", content, by: "ai" });
      done.push(`Added a new page: ${title}`);
    } else if (op === "update_page") {
      const pg = d.extraPages.find((p) => p.slug === String(o.slug || ""));
      if (!pg) { skipped.push(`Couldn't find the page ${o.slug || ""}`.trim()); continue; }
      const content = o.page ? cleanPageContent(o.page) : null;
      if (content && (!content.headline || content.sections.length < 2)) { skipped.push(`Left ${pg.title} as it was`); continue; }
      if (content) pg.content = content;
      if (tidy(o.title, 40)) pg.title = tidy(o.title, 40);
      done.push(`Updated the ${pg.title} page`);
    } else if (op === "remove_page") {
      const i = d.extraPages.findIndex((p) => p.slug === String(o.slug || ""));
      if (i < 0) { skipped.push(`Couldn't find the page ${o.slug || ""}`.trim()); continue; }
      done.push(`Removed the ${d.extraPages[i].title} page`); d.extraPages.splice(i, 1);
    } else if (op === "set_design") {
      // A custom look (KB site-custom-design). Checked and cleaned in site-design.mjs; the draft shows it at once.
      const nd = cleanDesign(o.design, { prev: d.design || null, photos, cl });
      if (!nd) { skipped.push("Didn't change the look: it needs at least a background, text and accent colour"); continue; }
      const first = !d.design || d.design.on === false;
      d.design = nd; done.push(first ? `Designed a custom look: ${nd.name}` : `Updated the custom look${nd.name ? `: ${nd.name}` : ""}`);
    } else if (op === "edit_css") {
      // A small change to the stylesheet, without sending all of it again.
      if (!d.design) { skipped.push("Didn't change the look: there's no custom look yet"); continue; }
      const r = swapOnce(d.design.css, o.find, o.replace);
      if (r.err) { skipped.push(`Couldn't change the look: the part to change was ${r.err}`); continue; }
      const nd = cleanDesign({ css: r.out }, { prev: d.design, photos, cl });
      if (r.out.length > MAX_DESIGN_CSS) { skipped.push(`Didn't change the look: the stylesheet would be longer than the site allows (${MAX_DESIGN_CSS} characters). Make room by merging or removing rules that repeat, then make the change`); continue; }
      if (!nd || (r.out.trim() && !nd.css)) { skipped.push("Didn't change the look: that change left a { or } without its pair, which would have broken the stylesheet. Send it again with every brace matched"); continue; }
      d.design = { ...nd, on: d.design.on !== false }; done.push(`Updated the custom look${nd.name ? `: ${nd.name}` : ""}`);
    } else if (op === "edit_page") {
      // A small change to a page it built, without sending the whole page again.
      const id = String(o.target || "").trim().toLowerCase();
      const cur = d.design && d.design.pages && d.design.pages[id];
      if (!cur) { skipped.push(`Couldn't change the ${pageName(id || "?")} page: it isn't one I built yet`); continue; }
      const r = swapOnce(cur, o.find, o.replace);
      if (r.err) { skipped.push(`Couldn't change the ${pageName(id)} page: the part to change was ${r.err}`); continue; }
      const html = cleanCustomHtml(r.out, { okPhotos, okMedia });
      if (!html || html.replace(/<[^>]+>/g, "").replace(/\{\{[a-z_]+\}\}/g, "").trim().length < 20) { skipped.push(`Didn't change the ${pageName(id)} page: nothing usable would be left`); continue; }
      const pages = { ...d.design.pages, [id]: html };
      if (Object.values(pages).reduce((n, x) => n + String(x || "").length, 0) > MAX_ALL_PAGES) { skipped.push(`Didn't change the ${pageName(id)} page: the site's pages are too big all together. Trim one first.`); continue; }
      d.design = { ...d.design, pages };
      done.push(`Changed part of the ${pageName(id)} page`);
    } else if (op === "set_page" || op === "clear_page") {
      // A page built from scratch (KB site-custom-build): its own HTML, cleaned in ./site-custom.mjs, kept with the look.
      const id = String(o.target || "").trim().toLowerCase();
      if (!customPageOk(id) || (id.startsWith("x-") && !d.extraPages.some((p) => `x-${p.slug}` === id))) { skipped.push(`Couldn't find the page "${id || "?"}"`); continue; }
      if (op === "clear_page") {
        if (d.design && d.design.pages && d.design.pages[id]) { const pages = { ...d.design.pages }; delete pages[id]; d.design = { ...d.design, pages }; done.push(`Gave the ${pageName(id)} page back to the base design`); }
        else skipped.push(`The ${pageName(id)} page was already the base design's`);
        continue;
      }
      if (id === "book" && !bookOn) { skipped.push("Online booking is off, so there's no Book page yet. Turn it on in the Booking card, then ask again."); continue; }
      if (!d.design) { skipped.push(`Didn't build the ${pageName(id)} page: it needs the custom look first`); continue; }
      const html = cleanCustomHtml(o.html, { okPhotos, okMedia });
      if (!html || html.replace(/<[^>]+>/g, "").replace(/\{\{[a-z_]+\}\}/g, "").trim().length < 20) { skipped.push(`Didn't build the ${pageName(id)} page: nothing usable came through`); continue; }
      const pages = { ...((d.design && d.design.pages) || {}) }, was = !!pages[id];
      pages[id] = html;
      if (Object.values(pages).reduce((n, x) => n + String(x || "").length, 0) > MAX_ALL_PAGES) { skipped.push(`Didn't build the ${pageName(id)} page: the site's pages are too big all together. Trim one first.`); continue; }
      d.design = { ...d.design, pages, on: true };
      done.push(was ? `Rebuilt the ${pageName(id)} page` : `Built the ${pageName(id)} page from scratch`);
    } else skipped.push("Skipped a change I couldn't make");
  }
  // The top of the page always first.
  const h = at("hero"); if (h > 0) L.unshift(L.splice(h, 1)[0]);
  if (h >= 0) L[0].hidden = false;
  return { draft: d, done, skipped };
}

// The model's tool answer, made safe to show: plain text only, short, no dashes or emojis.
export function cleanAnswer(input) {
  const i = input || {};
  return {
    reply: String(i.reply || "").replace(/\s*[—–]\s*/g, ", ").replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, "").trim().slice(0, 2500) || "Done.",
    suggestions: (Array.isArray(i.suggestions) ? i.suggestions : []).filter((x) => typeof x === "string").map((x) => tidy(x, 200)).filter(Boolean).slice(0, 4),
    more: i.more === true,
    changes: Array.isArray(i.changes) ? i.changes.slice(0, MAX_OPS) : [],
  };
}
