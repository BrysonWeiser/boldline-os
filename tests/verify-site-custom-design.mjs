// A fully custom website look designed with the AI, beside the templates (Bryson, 2026-12-29: "for my own businesses
// websites I want the option to fully custom build it but i still want to keep the option to do one of the templates",
// then "AI designs it"). KB site-custom-design.
import { readFileSync } from "node:fs";
let pass = 0, fail = 0;
const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("  ✗ " + name + (info !== undefined ? "  " + JSON.stringify(info) : "")); } };
const src = (f) => readFileSync(new URL(f, import.meta.url), "utf8");
const D = await import("../netlify/lib/site-design.mjs");
const R = await import("../netlify/lib/site-render.mjs");
const A = await import("../netlify/lib/site-ai.mjs");
const UI = src("../index.html"), SITE = src("../netlify/functions/site.mjs"), BG = src("../netlify/functions/site-ai-background.mjs") + src("../netlify/lib/site-job.mjs");   // prep shared since 2027-01-02

const PHOTO = "https://x.supabase.co/storage/v1/object/public/client-media/c/photo/car.jpg";
const cl = { id: "c", name: "Covet Detailing", niche: "Auto Detailing", landingSlug: "covet", businessPhone: "6025550100",
  website: { theme: "showcase", content: { hero: { headline: "Detailing done right" }, services: [{ name: "Interior", blurb: "Deep clean" }] } } };
const good = { name: "Midnight Garage", base: "editorial", colors: { bg: "#0e2a22", ink: "#F3EBDD", accent: "#C9A86A" }, headingFont: "Cormorant Garamond", bodyFont: "Manrope", radius: 4,
  css: ".hero h1{letter-spacing:-.02em} .hero{background:url(" + PHOTO + ")}" };

// ── Cleaning what the AI writes ────────────────────────────────────────────────
{
  const d = D.cleanDesign(good, { photos: [{ url: PHOTO }] });
  ok("a design keeps its look, colours made #RRGGBB", d && d.on === true && d.base === "editorial" && d.colors.bg === "#0E2A22" && d.headingFont === "Cormorant Garamond" && d.radius === 4);
  ok("their own photo may be used in the stylesheet", d.css.includes(`url("${PHOTO}")`));
  ok("without a background, text and accent colour there is no design", D.cleanDesign({ colors: { bg: "#000" } }) === null);
  ok("a font that isn't on the list is dropped; their own Brand kit font is allowed", D.cleanDesign({ ...good, headingFont: "Comic Sans MS" }).headingFont === ""
    && D.cleanDesign({ ...good, headingFont: "Covet Serif" }, { cl: { brandKit: { headingFont: "Covet Serif" } } }).headingFont === "Covet Serif");
  ok("an unknown base becomes Showcase; corners stay 0 to 40", D.cleanDesign({ ...good, base: "wix" }).base === "showcase" && D.cleanDesign({ ...good, radius: 900 }).radius === 40);
  ok("a later change keeps the rest of the look", (() => { const n = D.cleanDesign({ css: ".x{color:red}" }, { prev: D.cleanDesign(good) }); return n.base === "editorial" && n.colors.accent === "#C9A86A" && n.css === ".x{color:red}"; })());
  const bad = D.cleanDesignCss(`.a{color:red} </style><script>alert(1)</script> @import url(https://evil.example/x.css); @font-face{font-family:x;src:url(https://evil.example/f.woff)}
    .b{background:url(https://evil.example/t.png)} .c::after{content:"Built by BoldLine"} .d::before{content:"★"} .e{width:expression(alert(1))} .f{background:url(javascript:alert(1))} .g{content:attr(title)} .h::after{content:"Book now — today 😀"}`, [PHOTO]);
  ok("🔴 the stylesheet can never leave its style tag", !bad.includes("<"));
  ok("🔴 no other stylesheet, font file or outside address", !/@import|@font-face|evil\.example/i.test(bad));
  ok("🔴 no scripts by the back door", !/expression\(|javascript:/i.test(bad));
  ok("🔴 no words drawn by the stylesheet (they would dodge the writing rules); a symbol may stay", !/Built by|Book now/.test(bad) && bad.includes('content:"★"') && !/attr\(/.test(bad));
  ok("🔴 no BoldLine, no dashes, no emojis", !/boldline/i.test(bad) && !/[—–]/.test(bad) && !/😀/.test(bad));
  ok("a stylesheet with broken braces is dropped whole", D.cleanDesignCss(".a{color:red") === "" && D.cleanDesignCss(".a{color:red}}") === "");
  ok("the stylesheet has a size limit", D.cleanDesignCss(".a{}".repeat(20000)).length <= D.MAX_DESIGN_CSS);
}

// ── The page ──────────────────────────────────────────────────────────────────
{
  const d = D.cleanDesign(good, { photos: [{ url: PHOTO }] });
  const on = { ...cl, website: { ...cl.website, design: d } };
  const html = R.renderSite(on, "home", { base: "https://covet.example" });
  ok("🔴 a custom look draws the page on its base structure, in its own colours, fonts and corners", /data-theme="editorial"/.test(html) && /--bg:#0E2A22/.test(html) && /--ac:#C9A86A/.test(html)
    && /Cormorant\+Garamond/.test(html) && /:root\{--r:4px\}/.test(html));
  ok("its stylesheet is on the page, followed by the guard", html.indexOf(".hero h1{letter-spacing:-.02em}") > 0 && html.indexOf(D.DESIGN_GUARD) > html.indexOf(".hero h1{letter-spacing:-.02em}"));
  ok("🔴 the guard: nothing scrolls sideways, the logo never sits in a box", /overflow-x:clip/.test(D.DESIGN_GUARD) && /\.hd \.brand img,\.x-logo\{background:none!important/.test(D.DESIGN_GUARD));
  ok("🔴 even a stylesheet saved before cleaning can't leave the style tag", !/<script>alert/.test(R.renderSite({ ...cl, website: { ...cl.website, design: { ...d, css: "</style><script>alert(1)</script>" } } }, "home", { base: "https://covet.example" })));
  ok("switched off, the site is the template again", /data-theme="showcase"/.test(R.renderSite({ ...cl, website: { ...cl.website, design: { ...d, on: false } } }, "home", { base: "https://covet.example" })));
  ok("a preview of the custom look works while it is off, and a template preview shows the template", /--bg:#0E2A22/.test(R.renderSite({ ...cl, website: { ...cl.website, design: { ...d, on: false } } }, "home", { base: "https://covet.example", theme: "custom" }))
    && !/--bg:#0E2A22/.test(R.renderSite(on, "home", { base: "https://covet.example", theme: "showcase" })));
  ok("words stay readable: an ink too close to the background is swapped", /--ink:#F5F5F3/.test(R.renderSite({ ...cl, website: { ...cl.website, design: D.cleanDesign({ ...good, colors: { bg: "#0E2A22", ink: "#123326", accent: "#C9A86A" } }) } }, "home", { base: "https://covet.example" })));
  const kit = R.siteBrandKit(on);
  ok("🔴 one business, one look: the landing page takes the custom colours, fonts and corners", kit && kit.bg === "#0E2A22" && kit.accent === "#C9A86A" && /Cormorant Garamond/.test(kit.display) && kit.radius === "4px");
  ok("every page carries the look", /--bg:#0E2A22/.test(R.renderSite(on, "services", { base: "https://covet.example" })) && /--bg:#0E2A22/.test(R.renderSite(on, "contact", { base: "https://covet.example" })));
  ok("a preview link can ask for the custom look", /THEME_IDS\.includes\(t\) \|\| t === "custom"/.test(SITE));
}

// ── The AI chat ──────────────────────────────────────────────────────────────
{
  const r = A.applySiteOps({ content: {} }, [{ op: "set_design", design: good }, { op: "set_design", design: { css: ".hd{backdrop-filter:blur(9px)}" } }], { layout: [{ key: "hero" }], photos: [{ url: PHOTO }] });
  ok("the AI designs a look into the draft, then changes one part of it", r.draft.design && r.draft.design.base === "editorial" && r.draft.design.css === ".hd{backdrop-filter:blur(9px)}"
    && r.done[0] === "Designed a custom look: Midnight Garage" && /Updated the custom look/.test(r.done[1]));
  ok("a design with no colours is skipped and said so", A.applySiteOps({}, [{ op: "set_design", design: { css: ".a{}" } }], {}).skipped.length === 1);
  ok("set_design is on the AI's menu", A.SITE_AI_TOOL.input_schema.properties.changes.items.properties.op.enum.includes("set_design"));
  const sys = A.siteAISystem({ ...cl, brandKit: { headingFont: "Covet Serif" } }, { photos: [] })
    + A.siteAIState({ draft: { ...cl.website, design: D.cleanDesign(good) }, layout: [], structure: "<body><header class=\"hd\"></header></body>" });
  ok("🔴 the AI is told every page rule for its stylesheet (phone first, no sideways scroll, logo, fades, contrast, contact, reduced motion)",
    /390 pixels wide/.test(sys) && /nothing may ever scroll sideways/.test(sys) && /never a box, border or background behind it/.test(sys) && /No hard edges/.test(sys)
    && /strong contrast/.test(sys) && /Keep every way to get in touch visible/.test(sys) && /prefers-reduced-motion: reduce/.test(sys));
  ok("it sees the current look, the page structure, and the fonts it may use (their own included)", /The custom look \(in use\)/.test(sys) && /<header class="hd">/.test(sys) && /Covet Serif/.test(sys) && /Cormorant Garamond/.test(sys));
  ok("no dashes in what it is told", !/[—–]/.test(sys));
  const st = D.designStructure(R.renderSite(cl, "home", { base: "https://covet.example" }));
  ok("the structure it sees is tags and classes, without styles, scripts or addresses", st.length > 500 && st.length <= 18000 && /class="hd"/.test(st) && !/<style|<script|href=/.test(st));
  ok("🔴 the background job hands it the structures and the draft's design, and applies the changes with the client", /const home = renderSite\(dcl, "home", view\)/.test(BG) && /designStructure\(mainOf\(renderSite\(dcl, "book", view\)\)/.test(BG)
    && /design: d0\.design \|\| cl\.website\.design/.test(BG) && /applySiteOps\(cur, a\.changes, \{ layout: curLayout, photos, videos, cl \}\)/.test(BG) && /let cur = draft, curLayout = layout/.test(BG));
}

// ── The OS ───────────────────────────────────────────────────────────────────
{
  ok("🔴 the draft carries the look, so the preview shows it and Save keeps it", /design:w\.design&&w\.design\.colors\?JSON\.parse\(JSON\.stringify\(w\.design\)\):null\}\);/.test(UI)
    && /\.\.\.revPatch\(\),\.\.\.\(draft\.design\?\{design:draft\.design\}:\{\}\)(,\.\.\.\(draft\.headerLogo\?\{headerLogo:draft\.headerLogo\}:\{\}\))?\}\};/.test(UI) && /\.\.\.\(draft\.design\?\{design:draft\.design\}:\{\}\),history:seHistory\(snap,w\.history\)/.test(UI));
  ok("undo brings the old look back", /design:w\.design\|\|null,at:new Date/.test(UI) && /\.\.\.\("design" in h\?\{design:h\.design\|\|undefined\}:\{\}\)/.test(UI));
  ok("the editor preview shows the custom look while it is on", /draft\.design&&draft\.design\.on!==false\?"custom":\(w\.theme\|\|"aurora"\)/.test(UI));
  ok("🔴 the Pick a design box has a Custom tile next to the templates: Build it with the AI, or Use this one / Change it with the AI",
    /Custom, built with the AI/.test(UI) && /Build it with the AI<\/button>/.test(UI) && /theme="custom" height=\{720\}/.test(UI) && /Change it with the AI<\/button>/.test(UI));
  ok("🔴 picking a template keeps the custom look, switched off; picking it again switches it on", /save\(\{theme:id,\.\.\.\(w\.design\?\{design:\{\.\.\.w\.design,on:false\}\}:\{\}\)\}\)/.test(UI) && /save\(\{design:\{\.\.\.w\.design,on:true\}\}\)/.test(UI));
  ok("only where the AI editor is: his own businesses and Signature clients", /aiDesign=isOwned\(client\)\|\|wdTerms\(client\)\.tier==="signature"/.test(UI) && /\{aiDesign&&\(w\.design&&w\.design\.colors\?/.test(UI));
  ok("the button opens the AI chat and sends the request", /window\.dispatchEvent\(new CustomEvent\("bl-site-ai",\{detail:\{text:SITE_AI_DESIGN_ASK\}\}\)\)/.test(UI) && /window\.addEventListener\("bl-site-ai",on\)/.test(UI)
    && /useEffect\(\(\)=>\{ if\(start&&!busy\)\{ send\(start\); onStarted&&onStarted\(\); \} \},\[start\]\)/.test(UI));
  ok("the chat offers it as a first idea, then the next page", /built\?"Build the next page":"Build my website from scratch"/.test(UI) && /x==="Build my website from scratch"\?SITE_AI_DESIGN_ASK:x/.test(UI)
    && /not one of the templates/.test(UI.slice(UI.indexOf("const SITE_AI_DESIGN_ASK="), UI.indexOf("const SITE_AI_DESIGN_ASK=") + 400)));
  ok("light or dark is hidden for a custom look (it has its own colours)", /theme!=="aurora"&&theme!=="custom"&&<div/.test(UI));
}

console.log(`${fail ? "✕" : "✓"} verify-site-custom-design: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
