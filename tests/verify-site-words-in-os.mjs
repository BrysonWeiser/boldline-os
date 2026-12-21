// The website editor always shows the words that are saved on the website, and never blanks them.
// Bryson, 2026-12-20: "i know that the services and some previous things ive done have been saved to the website but
// they arent saved in the os for me to see and or change that needs to be fixed."
// Cause: after "Make it their website" the editor kept the empty draft from the preview stage, so every Words box was
// blank, and a Save from there wrote the blanks over the real words. Driven in a real browser: the actual OS page, a
// stand-in database, the real buttons. Run: node tests/verify-site-words-in-os.mjs   KB site-words-in-os.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const { DEMO } = await import("../scripts/site-showcase-demo.mjs");

let pass = 0, fail = 0;
const ok = (n, c, x = "") => { if (c) pass++; else { fail++; console.log("  FAIL ", n, x); } };
const UI = readFileSync(new URL("../index.html", import.meta.url), "utf8");

ok("the preview-stage editor and the real one are separate (never share one draft)", /<SiteEditorCard key="pitch"[^>]*pitch\/>/.test(UI) && /<SiteEditorCard key="site"/.test(UI));
ok("a Save with no words never replaces a site that has them", /keepWords=!seHasWords\(draft\.content\)&&seHasWords\(w\.content\)/.test(UI) && /content:keepWords\?w\.content:/.test(UI));

// The pitch link (Bryson, 2026-12-20: "pressed save and rebuild the website and it didnt show the saved things only the old
// stuff"): once it is their website, the link draws their saved website, not the preview's first copy.
{ const { pitchClientOf } = await import("../netlify/lib/demo-site.mjs");
  const pitch = { content: { services: [{ name: "Old pitch service" }], hero: { headline: "Old" } }, theme: "editorial", stock: [] };
  const before = pitchClientOf({ id: "p", data: { name: "Clinic" } }, pitch);
  ok("before it is their website, the link shows the preview", before.website.content.services[0].name === "Old pitch service");
  const after = pitchClientOf({ id: "p", data: { name: "Clinic", website: { content: { services: [{ name: "Edited service" }], hero: { headline: "New" } }, theme: "showcase", layout: { home: [{ key: "hero" }] }, blocks: [{ id: "b1", type: "text", body: "Hi" }] } } }, pitch);
  ok("🔴 once it is their website, the link shows the saved words (his edits)", after.website.content.services[0].name === "Edited service" && after.website.content.hero.headline === "New");
  ok("🔴 ...and his design and sections, not the preview's", after.website.theme === "showcase" && after.website.blocks.length === 1 && !!after.website.layout); }
ok("the pitch card drops Rebuild and the design pills once it is their website (they only changed the old copy)", /\{!hasSite&&<div style=\{\{display:"flex",alignItems:"center",gap:6,flexWrap:"wrap",marginTop:9\}\}>/.test(UI) && /This is their website now\. The link shows their real site/.test(UI));
ok("🔴 the site check reruns when the words change (no stale \"No services\" after Bring the words back)", /const chkKey=JSON\.stringify\(\[draft\.content,draft\.layout,draft\.blocks,/.test(UI));

const DEAL = readFileSync(new URL("../netlify/functions/website-deal.mjs", import.meta.url), "utf8");
ok("🔴 the server makes the preview link if a site with words has none, before deciding it isn't built", /const newKey = cl\.website && cl\.website\.content && cl\.website\.content\.hero && !cl\.website\.previewKey \? randomBytes/.test(DEAL)
  && DEAL.indexOf("if (newKey) cl.website") < DEAL.indexOf('case "send-review"') && /website: \{ \.\.\.base0\.website, previewKey: newKey \}/.test(DEAL));
ok("a demo that becomes a client comes with its preview link", /fromDemo:\{prospectId:p\.id, builtAt:demo\.builtAt\|\|null\}, previewKey:siteKey\(\)/.test(UI));

const services = ["Table massage", "Chiropractic adjustments", "Cupping therapy", "Prenatal massage", "Sports recovery", "Posture coaching", "Kinesiology taping"]
  .map((name) => ({ name, blurb: `${name}, done well.`, detail: `More about ${name.toLowerCase()} on the Services page.` }));
const WORDS = { ...DEMO.website.content, services,
  hero: { eyebrow: "Massage and chiropractic in Mesa", headline: "Feel better, move better.", lineA: "Feel better,", lineB: "move better.", sub: "Care from people who listen first." },
  about: { headline: "Care that starts with listening", story: ["It started with a simple idea.", "Every visit starts with a conversation."] },
  cta: { headline: "Ready to feel better?", sub: "Call us and we will find a time.", button: "Call to book", explore: "See our services", send: "Call us" },
  marquee: ["Table massage", "Chiropractic"], seo: { title: "Springbok Wellness", description: "Massage and chiropractic in Mesa." } };
const base = { ...DEMO, id: "sw-test", name: "Springbok Test Clinic", niche: "Massage and Chiropractic", stage: "onboarding", mediaLibrary: [], reviews: "",
  websiteDeal: { agreement: { status: "completed" }, invoices: { full: { paidAt: "2026-12-10" } } }, website: undefined };

// The OS's own page with a stand-in for the database: same screens, same buttons, nothing real touched.
const fakeDb = (rows) => `window.__S={rows:${JSON.stringify(rows)}};(function(){const S=window.__S;
function Q(t){this.t=t;this.f={};this.op="select";this.one=false}
["select","order","limit","neq","gte","lte","in","not","is","ilike","or","filter","range","contains","gt","lt"].forEach(k=>Q.prototype[k]=function(){return this});
Q.prototype.eq=function(k,v){this.f[k]=v;return this};Q.prototype.maybeSingle=Q.prototype.single=function(){this.one=true;return this};
Q.prototype.update=function(v){this.op="update";this.v=v;return this};Q.prototype.insert=Q.prototype.upsert=function(v){this.op="insert";this.v=v;return this};Q.prototype.delete=function(){this.op="delete";return this};
Q.prototype.then=function(a,b){let o={data:null,error:null};if(this.t==="clients"){if(this.op==="update"){const r=S.rows.find(r=>r.id===this.f.id);if(r)r.data=JSON.parse(JSON.stringify(this.v.data))}
else{const rs=this.f.id?S.rows.filter(r=>r.id===this.f.id):S.rows;o.data=this.one?(rs[0]?JSON.parse(JSON.stringify(rs[0])):null):JSON.parse(JSON.stringify(rs))}}else o.data=this.one?null:[];return Promise.resolve(o).then(a,b)};
const ch={on(){return ch},subscribe(){return ch},unsubscribe(){}};const ss={access_token:"t",user:{id:"u1",email:"owner@example.com"}};
const c={auth:{getSession:async()=>({data:{session:ss}}),getUser:async()=>({data:{user:ss.user}}),onAuthStateChange:(f)=>{setTimeout(()=>f("SIGNED_IN",ss),0);return{data:{subscription:{unsubscribe(){}}}}},signOut:async()=>({})},
from:(t)=>new Q(t),channel:()=>ch,removeChannel(){},rpc:async()=>({data:null,error:null}),storage:{from:()=>({upload:async()=>({data:{},error:null}),getPublicUrl:()=>({data:{publicUrl:""}}),createSignedUrl:async()=>({data:{signedUrl:""}}),remove:async()=>({}),list:async()=>({data:[]})})}};
window.supabase={createClient:()=>c}})();`;

let chromium = null; try { ({ chromium } = createRequire(import.meta.url)("/opt/node22/lib/node_modules/playwright")); } catch {}
let reach = false; try { reach = (await fetch("https://unpkg.com/react@18/umd/react.production.min.js", { method: "HEAD" })).status < 500; } catch {}
if (!chromium || !reach) console.log(`  SKIP  browser part (${!chromium ? "no browser" : "the OS's scripts can't be downloaded here"})`);
else {
  const browser = await chromium.launch();
  const open = async (cl, fn) => {
    const p = await browser.newPage({ viewport: { width: 1400, height: 1000 } });
    p.on("dialog", (d) => d.accept());
    await p.route(/supabase-js/, (r) => r.fulfill({ contentType: "application/javascript", body: fakeDb([{ id: cl.id, data: cl }]) }));
    await p.route(/\.netlify\/functions\//, async (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify((fn && fn(r.request().url(), JSON.parse(r.request().postData() || "{}"))) || { ok: true }) }));
    await p.route("https://os.test/", (r) => r.fulfill({ contentType: "text/html", body: UI }));
    await p.goto("https://os.test/", { waitUntil: "load" });
    await p.getByText(cl.name).first().waitFor({ timeout: 30000 });
    await p.getByText(cl.name).first().click(); await p.waitForTimeout(1500);
    await p.getByText("Website", { exact: true }).last().click(); await p.waitForTimeout(2000);
    return p;
  };
  const words = async (p) => { await p.getByRole("button", { name: "Words", exact: true }).click({ timeout: 8000 }); await p.waitForTimeout(600);
    return p.$$eval("#site-editor-card input, #site-editor-card textarea", (els) => els.map((e) => e.value)); };
  const saveBtn = (p) => p.locator("#site-editor-card").getByRole("button", { name: "Save to the website" });
  const db = (p) => p.evaluate(() => window.__S.rows[0].data.website || {});

  // 1. His exact path: the preview to pitch, then "Make it their website".
  {
    const cl = { ...base, pitchSite: { status: "done", token: "a".repeat(32), theme: "showcase", builtAt: "2026-12-12T00:00:00Z", expiresAt: "2099-01-30T00:00:00Z", content: WORDS, stock: [] } };
    const p = await open(cl, (u, j) => /demo-site/.test(u) ? (j.action === "content" ? { ok: true, content: WORDS, stock: [], theme: "showcase", builtAt: "2026-12-12T00:00:00Z", media: [] }
      : { ok: true, demo: { status: "done", url: "https://demo.test/x/", expiresAt: "2099-01-30T00:00:00Z" } }) : null);
    ok("it starts at the preview stage (no website words yet)", (await p.getByText("Photos, reviews and Meet the doctor").count()) === 1);
    await p.getByRole("button", { name: "Make it their website" }).click({ timeout: 8000 }); await p.waitForTimeout(2500);
    const v = await words(p);
    ok("🔴 after \"Make it their website\" every service shows in the Words tab", services.every((s) => v.includes(s.name)), JSON.stringify(v.slice(0, 8)));
    ok("🔴 ...and the headline, story, buttons and search listing", ["Feel better, move better.", "Ready to feel better?", "See our services", "Massage and chiropractic in Mesa.", "It started with a simple idea.\n\nEvery visit starts with a conversation."].every((x) => v.includes(x)));
    ok("🔴 adopting gives the site its private preview link (\"Email them the preview\" needs it)", /^[0-9a-f]{24}$/.test(String((await db(p)).previewKey || "")));
    ok("🔴 nothing reads as unsaved, so there is no blank draft waiting to be saved over the words", await saveBtn(p).isDisabled() && !(await p.getByText("Throw away changes").count()));
    await p.close();
  }
  // 2. The words saved elsewhere (another device, the server) reach an open editor he hasn't touched.
  {
    const cl = { ...base, website: { content: { ...WORDS, services: services.slice(0, 2) }, theme: "showcase" } };
    const p = await open(cl);
    await words(p);
    await p.evaluate((all) => { const r = window.__S.rows[0]; r.data = { ...r.data, website: { ...r.data.website, content: { ...r.data.website.content, services: all } } }; window.dispatchEvent(new Event("focus")); }, services);
    await p.waitForTimeout(2500);
    const v = await p.$$eval("#site-editor-card input, #site-editor-card textarea", (els) => els.map((e) => e.value));
    ok("🔴 services saved somewhere else appear in an open editor", services.every((s) => v.includes(s.name)));
    // ...but his own unsaved typing is never thrown away by that.
    const box = p.locator("#site-editor-card input").nth(1); await box.fill("My own headline"); await p.waitForTimeout(300);
    await p.evaluate(() => { const r = window.__S.rows[0]; r.data = { ...r.data, website: { ...r.data.website, content: { ...r.data.website.content, marquee: ["Changed"] } } }; window.dispatchEvent(new Event("focus")); });
    await p.waitForTimeout(2500);
    ok("his unsaved typing stays put when the record changes underneath", (await box.inputValue()) === "My own headline");
    await p.close();
  }
  // 3. Springbok as it is now: the words blanked by the old bug, an earlier save still holding them, a headline written since.
  {
    const cl = { ...base, website: { theme: "showcase", content: { hero: { headline: "Written since" } },
      history: [{ content: { hero: { headline: "x" } }, at: "2026-12-19T20:00:00Z" }, { content: WORDS, at: "2026-12-18T03:00:00Z" }] } };
    const p = await open(cl);
    const before = await words(p);
    ok("a blanked site shows the way back", (await p.getByText("Some of the website's words are missing here").count()) === 1 && !before.includes("Table massage"));
    ok("it names the right day in Arizona time", /saved on Dec 17/.test(await p.locator("#site-editor-card").innerText()));
    await p.getByRole("button", { name: "Bring the words back" }).click(); await p.waitForTimeout(1500);
    const w = await db(p), v = await p.$$eval("#site-editor-card input, #site-editor-card textarea", (els) => els.map((e) => e.value));
    ok("🔴 one press puts every service back, on the record and in the boxes", (w.content.services || []).length === services.length && services.every((s) => v.includes(s.name)));
    ok("🔴 ...the story, the closing words and the search listing too", (w.content.about.story || []).length === 2 && w.content.cta.headline === "Ready to feel better?" && w.content.seo.description === WORDS.seo.description);
    ok("🔴 anything written since the bug is kept", w.content.hero.headline === "Written since");
    ok("Undo can take it back (the version before is saved)", (w.history || []).length === 3 && w.history[0].content.hero.headline === "Written since");
    ok("the notice goes away once the words are back", (await p.getByText("Some of the website's words are missing here").count()) === 0);
    await p.close();
  }
  // 5. Springbok as adopted before the fix: words, no preview link. Opening the Website tab gives it one.
  {
    const p = await open({ ...base, website: { theme: "showcase", content: WORDS } });
    await p.waitForTimeout(1500);
    ok("🔴 a site adopted before the fix gets its preview link when the Website tab opens", /^[0-9a-f]{24}$/.test(String((await db(p)).previewKey || "")));
    await p.close();
  }
  // 4. A site whose words are all there never shows the notice.
  {
    const p = await open({ ...base, website: { theme: "showcase", content: WORDS, history: [{ content: WORDS, at: "2026-12-18T03:00:00Z" }] } });
    await words(p);
    ok("a healthy site shows no notice", (await p.getByText("Some of the website's words are missing here").count()) === 0);
    await p.close();
  }
  await browser.close();
}
console.log(`verify-site-words-in-os: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
