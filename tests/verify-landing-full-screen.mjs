// Open the landing page full screen, as someone who clicked the ad sees it, without ever sending a real lead (Bryson,
// 2026-12-03: "I also want to be able to open up the landing page full screen as if I just came from the ad it will be
// attached to"). Run: node tests/verify-landing-full-screen.mjs
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
let pass = 0; const fails = [];
const ok = (what, cond, detail = "") => { if (cond) pass++; else fails.push(`${what}${detail ? " — " + detail : ""}`); };
const require = createRequire(import.meta.url);
const S = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const { renderLandingPage } = await import("../netlify/functions/landing.mjs");
const PAGE = renderLandingPage({ id: "c1", name: "Springbok Wellness", niche: "Chiropractor", leadToken: "REAL-TOKEN", landingSlug: "sb",
  landingPage: { headline: "Chiropractic care in Gilbert", subheadline: "Same week visits", ctaText: "Request an Appointment", published: true } });
const Babel = require("@babel/standalone");
const palette = S.slice(S.indexOf("const C = {"), S.indexOf("};", S.indexOf("const C = {")) + 2);
const comp = S.slice(S.indexOf("function LandingPreview({client, overrideLanding, height, scaleTo}){"), S.indexOf("// The new landing page design library"));
ok("the preview has a Full screen button and a portal-based overlay", /⤢ Full screen<\/button>/.test(comp) && /ReactDOM\.createPortal\(v,document\.body\)/.test(comp));
ok("🔴 the full-screen view is a srcdoc frame, never a new tab with a real address", /<iframe srcDoc=\{html\} title="Landing page, full screen"/.test(comp) && !/window\.open\(/.test(comp));
const app = `const {useState,useEffect}=React;${palette}
const supabaseClient={auth:{getSession:async()=>({data:{session:{access_token:"t"}}})}};
window.__leadPosts=0;
const realFetch=window.fetch.bind(window);
window.fetch=async(u,o)=>{ if(String(u).indexOf("/.netlify/functions/landing")>=0) return new Response(window.__PAGE,{status:200}); return realFetch(u,o); };
${comp}
function Harness(){ return <div style={{width:390}}><LandingPreview client={{id:"c1",name:"Springbok Wellness",landingSlug:"sb",landingPage:{headline:"x"}}}/></div>; }
ReactDOM.createRoot(document.getElementById("root")).render(<Harness/>);`;
const js = Babel.transform(app, { presets: ["react"] }).code;
const vend = (f) => readFileSync(new URL("./helpers/vendor/" + f, import.meta.url), "utf8");
const { chromium } = require("playwright");
const b = await chromium.launch();
for (const [w, h] of [[390, 844], [1280, 800]]) {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  let leadPosts = 0; await p.route("**/lead**", (r) => { leadPosts++; r.fulfill({ status: 200, body: "{}" }); });
  await p.setContent(`<html><body style="margin:0"><div id="root"></div><script>window.__PAGE=${JSON.stringify(PAGE).replace(/</g, "\\u003c")};</script><script>${vend("react.production.min.js")}</script><script>${vend("react-dom.production.min.js")}</script><script>${js}</script></body></html>`);
  await p.getByRole("button", { name: "⤢ Full screen" }).click();
  const box = await p.locator('iframe[title="Landing page, full screen"]').boundingBox();
  ok(`🔴 @${w}: it fills the whole screen at the real width`, !!box && Math.round(box.width) === w && Math.round(box.height) === h, JSON.stringify(box));
  const fr = p.frameLocator('iframe[title="Landing page, full screen"]');
  ok(`@${w}: it is the real page`, (await fr.locator("h1").first().textContent()).includes("Chiropractic care in Gilbert"));
  const href = await p.frames().find((f) => f.name() === "" && f !== p.mainFrame() && f.url().startsWith("about:srcdoc") && f.parentFrame() === p.mainFrame() && true).evaluate(() => location.href).catch(() => "");
  ok(`🔴 @${w}: inside, the page has no real address, so its guard is on`, String(href).startsWith("about:"), href);
  await fr.locator('#lf input[name="name"], #lf input').first().fill("Test Person").catch(() => {});
  const phone = fr.locator('#lf input[type="tel"], #lf input[name="phone"]').first();
  if (await phone.count()) await phone.fill("4805550100");
  await fr.locator('#lf button[type="submit"], #lf .cta').first().click().catch(() => {});
  await p.waitForTimeout(500);
  ok(`🔴 @${w}: submitting the form inside sends no lead`, leadPosts === 0, `${leadPosts} posts`);
  await p.keyboard.press("Escape");
  ok(`@${w}: Esc closes it`, (await p.locator('iframe[title="Landing page, full screen"]').count()) === 0);
  await p.getByRole("button", { name: "⤢ Full screen" }).click();
  await p.getByRole("button", { name: "Close preview" }).click();
  ok(`@${w}: Close returns to the OS`, (await p.locator('iframe[title="Landing page, full screen"]').count()) === 0 && errs.length === 0, errs.join(" | "));
  await p.close();
}
await b.close();
if (fails.length) { console.log(`✕ ${fails.length} failed, ${pass} passed`); fails.forEach((f) => console.log("  ✕ " + f)); process.exit(1); }
console.log(`✓ verify-landing-full-screen: ${pass} checks passed`);
