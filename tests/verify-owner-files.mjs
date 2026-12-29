// Files, websites he likes, and QR codes (Bryson, 2026-12-13: "build a way for me to be able to upload files videos etc
// for my other businesses section in the os I also want a way to be able to upload example sites that I like" and "I also
// need a way to make QR codes for those sites and clients sites if they want it"). KB owner-files.
// Run: node tests/verify-owner-files.mjs
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let pass = 0; const fails = [];
const ok = (what, cond, detail = "") => { if (cond) pass++; else fails.push(`${what}${detail ? " — " + detail : ""}`); };
const S = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const FN = readFileSync(new URL("../netlify/functions/owner-files.mjs", import.meta.url), "utf8");
const L = await import("../netlify/lib/site-likes.mjs");
const { ownPath } = await import("../netlify/functions/owner-files.mjs");
const dashFree = (s) => !/[—–]/.test(s);

// ── 1. Private, signed in, his own businesses only ──────────────────────────────────────────────
ok("🔴 the bucket is created PRIVATE", /createBucket\(BUCKET, \{ public: false \}\)/.test(FN) && !/public: true/.test(FN));
ok("🔴 no file is ever given a public address", !/getPublicUrl/.test(FN));
ok("opened links last one hour", /createSignedUrl\(p, 3600/.test(FN));
ok("🔴 the owner's sign-in is checked before anything else", FN.indexOf("await owner(req, db)") > 0 && FN.indexOf("await owner(req, db)") < FN.indexOf("req.text()"));
ok("🔴 only for a record that is one of HIS businesses", /!\(cl\.internal && cl\.owned\)/.test(FN));
ok("🔴 open and delete only take paths in this business's own folders", /filter\(\(p\) => ownPath\(id, p\)\)/.test(FN)
  && ownPath("b1", "b1/files/1-a.pdf") && ownPath("b1", "b1/likes/1-a.png") && !ownPath("b1", "b2/files/1-a.pdf") && !ownPath("b1", "b1/files/../../b2/x") && !ownPath("b1", "b1/other/x"));
ok("the function never writes the record, so an open screen can't be raced", !/\.from\("clients"\)\.update/.test(FN));

// ── 2. Files stay out of everything public ─────────────────────────────────────────────────────
ok("🔴 a file entry only names a path in its own files folder", !!L.cleanFile({ path: "b1/files/1-x.pdf", name: "x.pdf" }, "b1") && L.cleanFile({ path: "b2/files/1-x.pdf" }, "b1") === null && L.cleanFile({ path: "b1/files/../x" }, "b1") === null);
const card = S.slice(S.indexOf("function FilesCard("), S.indexOf("const OF_DESIGN_NAMES"));
ok("🔴 the Files card never touches the media library (which feeds ads and pages)", card.length > 500 && !/mediaLibrary/.test(card));
ok("files are kept on their own key", /files:\[\.\.\.added\.reverse\(\), \.\.\.\(cur\.current\.files\|\|\[\]\)\]/.test(card));
ok("both cards only show on his own businesses", /\{isOwned\(client\)&&<FilesCard /.test(S) && /\{isOwned\(client\)&&<SitesILikeCard /.test(S));
ok("over 50 MB is refused before uploading, in plain words", /file\.size > OF_MAX_BYTES/.test(S) && /is over 50 MB/.test(S));
const kinds = [["clip.MOV", "video/quicktime"], ["a.pdf", "application/pdf"], ["b.HEIC", ""], ["c.xlsx", ""], ["d.docx", ""], ["e.zip", ""], ["f.m4a", "audio/mp4"], ["g.bin", ""], ["h.csv", "text/csv"]];
const osKind = new Function(S.slice(S.indexOf("const ofKindOf = "), S.indexOf("const ofBtn = ")) + "return ofKindOf;")();
ok("the OS and the server sort files the same way", kinds.every(([n, t]) => osKind(t, n) === L.fileKind(t, n)), kinds.map(([n, t]) => `${n}:${osKind(t, n)}/${L.fileKind(t, n)}`).join(" "));
ok("photo previews are small copies, never the full photo", /transform: \{ width: 240, height: 240/.test(FN) && /thumb: true/.test(S));

// ── 3. Websites he likes steer the writers, never get copied ───────────────────────────────────
const cl = { id: "b1", name: "Desert Gloss", niche: "Auto Detailing", siteLikes: [
  { id: "a", url: "https://www.apple.com/", note: "Huge photo up top — clean", design: "Light, big type.", use: true },
  { id: "b", url: "https://off.example/", note: "ignore me", use: false }] };
const fact = L.likesFact(cl);
ok("🔴 the writer is told what he likes", /apple\.com/.test(fact) && /Huge photo/.test(fact) && /Light, big type/.test(fact));
ok("one he switched off is left out", !/off\.example/.test(fact));
ok("no dashes reach a prompt from his notes", dashFree(fact));
ok("nothing liked: prompts are exactly as before", L.likesFact({ name: "x" }) === "" && L.likesFact({ siteLikes: [{ use: false, note: "x" }] }) === "");
const { buildPrompt } = await import("../netlify/functions/site-build-background.mjs");
const { siteAISystem } = await import("../netlify/lib/site-ai.mjs");
const bp = buildPrompt(cl), sp = siteAISystem(cl, { draft: { content: {} }, photos: [], layout: [] });
ok("🔴 the website builder reads them, with the do-not-copy rule", /Websites the owner likes/.test(bp) && bp.includes(L.LIKES_RULE));
ok("🔴 the website AI editor reads them too", /Websites he likes/.test(sp) && sp.includes(L.LIKES_RULE));
ok("without any, neither prompt mentions them", !/Websites the owner likes|direction only/.test(buildPrompt({ name: "Y" })) && !/Websites he likes|direction only/.test(siteAISystem({ name: "Y" }, { draft: { content: {} }, photos: [], layout: [] })));
ok("the rules and study prompt carry no dashes (a model mirrors its prompt)", dashFree(L.LIKES_RULE) && dashFree(L.STUDY_PROMPT));
const st = L.parseStudy("DESIGN: Dark page — bold white type.\nCLOSEST: Editorial");
ok("the study answer is read, dashes stripped, closest design kept", /Dark page, bold white type/.test(st.design) && st.closest === "editorial");
ok("an unknown design name is dropped, not guessed", L.parseStudy("DESIGN: x\nCLOSEST: aurora").closest === "");
const cleaned = L.cleanLike({ id: "z", url: "http://insecure.example", shots: ["b1/likes/1.png", "b2/likes/2.png", "b1/files/3.pdf"], closest: "bogus" }, "b1");
ok("🔴 a liked site keeps only https links and its own screenshots", cleaned.url === "" && cleaned.shots.length === 1 && cleaned.shots[0] === "b1/likes/1.png" && cleaned.closest === "");
ok("page summary reads title, description and headings", /Title: Acme/.test(L.pageSummary('<title>Acme</title><meta name="description" content="We fix"><h1>Big <b>win</b></h1>')) && /Headings: Big win/.test(L.pageSummary("<h1>Big <b>win</b></h1>")));

// ── 4. QR codes ───────────────────────────────────────────────────────────────────────────────────
ok("🔴 the QR maker is a pinned version", /qrcode-generator@1\.4\.4\/qrcode\.js/.test(S) && !/qrcode-generator@(latest|1)\//.test(S));
ok("🔴 a QR button sits beside the live website (clients and his own)", /\{w\.published&&live&&<QrButton url=\{live\} label="Website"/.test(S));
ok("🔴 and beside a published landing page", /client\.landingPage\.published&&landingUrlFor\(client\)&&\(\s*<QrButton url=\{landingUrlFor\(client\)\} label="Landing page"/.test(S));
const lo = await import("../netlify/lib/lead-origin.mjs");
ok("🔴 a lead from a QR scan reads \"QR code\", not an ad", lo.leadOrigin({ utm_source: "qr_code", utm_medium: "print" }).label === "QR code (print)" && lo.leadOrigin({ utm_source: "qr_code", utm_medium: "print" }).paid === false);
ok("the OS's own copy of the source list agrees", /const LO_SOURCES = \[\[\/\^qr\/i,"QR code"\]/.test(S));

// Driven in a browser: the cards and the QR sheet, at phone, tablet, laptop and desktop widths.
const Babel = require("@babel/standalone");
const cut = (a, b) => S.slice(S.indexOf(a), S.indexOf(b));
const palette = S.slice(S.indexOf("const C = {"), S.indexOf("};", S.indexOf("const C = {")) + 2);
const app = `const {useState,useEffect,useRef}=React;${palette}
const inp={width:"100%",boxSizing:"border-box",padding:"10px 13px",borderRadius:10,color:C.text,fontSize:13};
const uid=()=>Math.random().toString(36).slice(2,9);
function Label({children}){ return <div style={{fontSize:10,fontWeight:700,textTransform:"uppercase",color:C.textMuted}}>{children}</div>; }
function Card({children,style}){ return <div style={{backgroundColor:C.bg2,border:"1px solid "+C.border,borderRadius:14,padding:"15px 16px",...style}}>{children}</div>; }
const osKeepPhoto=async(f)=>f, osAiShot=async(f)=>f;
${cut("const bkParseColor = ", "// The main colours in a picture")}
const supabaseClient={auth:{getSession:async()=>({data:{session:{access_token:"t"}}})}};
${cut("// ─── FILES AND WEBSITES YOU LIKE", "// ─── ONLINE BOOKING (owned businesses)")}
function Harness(){ const [c,setC]=useState({id:"b1",name:"Desert Gloss Mobile Detailing",internal:true,owned:true,brandKit:{primary:"#0B3D91"},
  files:[{path:"b1/files/1-launch-video-final-cut-for-instagram.mov",name:"launch-video-final-cut-for-instagram.mov",size:48000000,kind:"video",addedAt:"2026-12-13T20:00:00Z"},
    {path:"b1/files/2-partner-agreement.pdf",name:"partner-agreement.pdf",size:240000,kind:"pdf",addedAt:"2026-12-12T20:00:00Z"},
    {path:"b1/files/3-truck.jpg",name:"truck.jpg",size:1900000,kind:"photo",addedAt:"2026-12-11T20:00:00Z"}],
  siteLikes:[{id:"a",url:"https://www.apple.com/",note:"Huge photo at the top and almost no words.",design:"Light page, huge bold type, one big product photo per screen.",closest:"showcase",use:true,shots:["b1/likes/1.png"]},
    {id:"b",url:"https://example.com/",note:"",design:"",use:false,shots:[]}]});
  window.__c=c; return <div style={{display:"grid",gap:12,maxWidth:900,margin:"0 auto",padding:12}}><FilesCard client={c} onUpdate={setC}/><SitesILikeCard client={c} onUpdate={setC}/>
    <QrButton url="https://desertgloss.com/" label="Website" client={c} style={{padding:8}}/></div>; }
ReactDOM.createRoot(document.getElementById("root")).render(<Harness/>);`;
const js = Babel.transform(app, { presets: ["react"] }).code;
const vend = (f) => readFileSync(new URL("./helpers/vendor/" + f, import.meta.url), "utf8");
const { chromium } = require("playwright");
const b = await chromium.launch();
const calls = [];
for (const [w, h] of [[390, 900], [768, 1000], [1280, 900], [1600, 1000]]) {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  const errs = []; p.on("pageerror", (x) => errs.push(x.message));
  p.on("dialog", (d) => d.accept());
  await p.route("**/unpkg.com/qrcode-generator@1.4.4/qrcode.js", (r) => r.fulfill({ contentType: "text/javascript", body: vend("qrcode-generator-1.4.4.js") }));
  await p.route("**/.netlify/functions/owner-files", async (r) => { const body = JSON.parse(r.request().postData() || "{}"); calls.push(body);
    const urls = Object.fromEntries((body.paths || []).map((x) => [x, "https://signed.example/" + x]));
    const out = body.action === "sign" ? { ok: true, signedUrl: "https://upload.example/" + body.filename, path: `b1/${body.folder}/9-${body.filename}` }
      : body.action === "confirm" ? { ok: true, file: { path: body.path, name: body.name, size: body.size, type: body.type, kind: "doc", addedAt: "2026-12-13T21:00:00Z" } }
      : body.action === "study" ? { ok: true, like: { ...body.like, design: "Dark and bold.", closest: "editorial" } }
      : { ok: true, urls };
    await r.fulfill({ contentType: "application/json", body: JSON.stringify(out) }); });
  await p.route("**/upload.example/**", (r) => r.fulfill({ status: 200, body: "{}" }));
  await p.route("**/signed.example/**", (r) => r.fulfill({ contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="60"/>' }));
  // A real origin, so the OS's own relative function address resolves the way it does on the live site.
  await p.route("https://os.test/", (r) => r.fulfill({ contentType: "text/html", body: `<html><head><meta charset="utf-8"></head><body style="margin:0;background:#05060A"><div id="root"></div><script>${vend("react.production.min.js")}</script><script>${vend("react-dom.production.min.js")}</script><script>${js}</script></body></html>` }));
  await p.goto("https://os.test/");
  await p.waitForSelector("text=Files");
  if (process.env.SHOT) await p.screenshot({ path: `${process.env.SHOT}/owner-files-${w}.png`, fullPage: true });
  ok(`${w}px: renders without errors`, errs.length === 0, errs.join(" | "));
  ok(`${w}px: 🔴 nothing scrolls sideways`, await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  ok(`${w}px: the top line says what's stored`, await p.locator("text=3 files, 48 MB").count() === 1);
  ok(`${w}px: a long file name stays on its row`, await p.evaluate(() => [...document.querySelectorAll("div")].filter((d) => d.textContent === "launch-video-final-cut-for-instagram.mov").every((d) => d.scrollWidth <= d.parentElement.parentElement.clientWidth + 1)));
  ok(`${w}px: Open, Download and delete fit on screen`, await p.evaluate(() => [...document.querySelectorAll("button")].filter((x) => /^(Open|Download)$/.test(x.textContent)).every((x) => { const r = x.getBoundingClientRect(); return r.right <= window.innerWidth + 1 && r.width > 0; })));
  if (w === 390) {
    // Upload a file: sign, PUT, confirm, then it lands on the record's own list.
    await p.setInputFiles('input[type=file]:not([accept])', { name: "menu.docx", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", buffer: Buffer.from("x") });
    await p.waitForSelector("text=1 file saved.");
    const c = await p.evaluate(() => window.__c);
    ok("🔴 an upload lands on the business's own file list, newest first", c.files.length === 4 && c.files[0].name === "menu.docx" && c.files[0].path === "b1/files/9-menu.docx" && !c.mediaLibrary);
    ok("the upload asked for the private files folder", calls.some((x) => x.action === "sign" && x.folder === "files" && x.clientId === "b1"));
    await p.click('button[aria-label="Delete partner-agreement.pdf"]');
    await p.waitForFunction(() => window.__c.files.length === 3);
    ok("🔴 delete removes it from storage and the list", calls.some((x) => x.action === "delete" && x.paths[0] === "b1/files/2-partner-agreement.pdf"));
    // Add a liked site: saved straight away, then studied.
    await p.click("text=+ Add a website you like");
    await p.fill('input[placeholder="example.com"]', "stripe.com");
    await p.fill("textarea", "Calm, lots of space");
    await p.click("text=Save and study it");
    await p.waitForFunction(() => (window.__c.siteLikes || []).some((x) => x.url === "https://stripe.com/" && x.design === "Dark and bold."));
    const lk = (await p.evaluate(() => window.__c.siteLikes))[0];
    ok("🔴 a liked site is saved, then the AI's read is added to it", lk.url === "https://stripe.com/" && lk.note === "Calm, lots of space" && lk.closest === "editorial" && lk.use === true);
    ok("the study call carried his note and link", calls.some((x) => x.action === "study" && x.like.url === "https://stripe.com/" && x.like.note === "Calm, lots of space"));
    await p.locator("button", { hasText: "Guiding the website" }).first().click();
    ok("he can switch one off without deleting it", (await p.evaluate(() => window.__c.siteLikes))[0].use === false);
    // The QR sheet.
    await p.locator("button", { hasText: /^QR code$/ }).click();
    await p.waitForSelector('img[alt="QR code for https://desertgloss.com/"]');
    const src = await p.getAttribute('img[alt="QR code for https://desertgloss.com/"]', "src");
    ok("🔴 a QR code is drawn", /%3Cpath%20d%3D%22M/.test(src));
    ok("🔴 the brand colour is used when it's dark enough to scan", decodeURIComponent(src).includes('fill="#0B3D91"'));
    const matrix = await p.evaluate(() => { const qr = qrcode(0, "M"); qr.addData("https://desertgloss.com/?utm_source=qr_code&utm_medium=print"); qr.make(); return qr.getModuleCount(); });
    ok("🔴 it encodes the marked link, with a full quiet zone", decodeURIComponent(src).includes(`viewBox="0 0 ${matrix + 8} ${matrix + 8}"`));
    if (process.env.SHOT) await p.screenshot({ path: `${process.env.SHOT}/owner-files-qr.png` });
    ok("PNG and print downloads are offered", await p.locator("text=Download PNG").count() === 1 && await p.locator("text=Download for print").count() === 1);
    const [dl] = await Promise.all([p.waitForEvent("download"), p.click("text=Download for print")]);
    ok("the print file is an SVG named for the business", /^desert-gloss-mobile-detailing-website-qr\.svg$/.test(dl.suggestedFilename()), dl.suggestedFilename());
    ok("🔴 the QR sheet fits a phone", await p.evaluate(() => { const d = document.querySelector('[aria-label="QR code"] > div'); const r = d.getBoundingClientRect(); return r.left >= 0 && r.right <= window.innerWidth; }));
  }
  await p.close();
}
await b.close();
// A colour too light for a camera stays black.
const qrBits = new Function(S.slice(S.indexOf("const qrLum = "), S.indexOf("const qrSave = ")) + "return {qrReadable};")();
ok("🔴 a light brand colour is refused for the QR (a camera can't read it)", qrBits.qrReadable("#0B3D91") && qrBits.qrReadable("#111111") && !qrBits.qrReadable("#FFD54F") && !qrBits.qrReadable("#7FDBFF"));

console.log(fails.length ? `\n✗ verify-owner-files: ${pass} passed, ${fails.length} FAILED\n  ${fails.join("\n  ")}` : `✓ verify-owner-files: ${pass} checks passed`);
process.exit(fails.length ? 1 : 0);
