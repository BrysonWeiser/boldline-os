// The before and after slider (Bryson, 2026-12-31: "the photo is fine its after i use the slider on that one image").
// Dragging left ghost lines on one big photo. Now the divider moves on its own layer (transform, never `left`), and the
// slider loads a screen-sized copy from storage instead of the full camera file. Driven in a browser: the divider must
// sit exactly on the edge of the before photo at every position and width, and nothing may scroll sideways.
// Run: node tests/verify-before-after-slider.mjs
import { createRequire } from "node:module";
const B = await import("../netlify/lib/brand-style.mjs");
const { chromium } = createRequire(import.meta.url)("playwright");
let pass = 0, fail = 0;
const ok = (name, cond, info) => { if (cond) { pass++; console.log("  ✓", name); } else { fail++; console.log("  ✗", name, info === undefined ? "" : JSON.stringify(info).slice(0, 300)); } };

const ST = "https://abc.supabase.co/storage/v1/object/public/client-media/cv/";
const html = B.beforeAfterHTML([{ before: ST + "engine-before.jpg", after: ST + "engine-after.jpg", caption: "Engine bay" }, { before: ST + "wheel-b.jpg", after: ST + "wheel-a.jpg", caption: "Wheel" }]);
ok("🔴 the slider loads a screen-sized copy, never the full camera file", /render\/image\/public\/client-media\/cv\/engine-after\.jpg\?width=1600&amp;height=1600&amp;resize=contain/.test(html) && !/src="[^"]*object\/public\/client-media\/cv\/engine-after\.jpg"/.test(html) && /data-raw="https:\/\/abc\.supabase\.co\/storage\/v1\/object\/public\/client-media\/cv\/engine-after\.jpg"/.test(html));
ok("anything not in our storage is left as it is", /src="https:\/\/elsewhere\.example\/a\.jpg"/.test(B.beforeAfterHTML([{ before: "https://elsewhere.example/b.jpg", after: "https://elsewhere.example/a.jpg" }])));
ok("🔴 the divider is on its own layer, so a drag never repaints the photo", /\.ba-h\{[^}]*transform:translateZ\(0\)/.test(B.BEFORE_AFTER_CSS));
ok("🔴 nothing that sizes the slider by its container (container-type made it 0 wide in the AI's picker layout and the photos vanished)", !/container-type|cqw/.test(B.BEFORE_AFTER_CSS));

const px = (c) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1200"><rect width="1600" height="1200" fill="${c}"/></svg>`);
const browser = await chromium.launch();
for (const w of [390, 768, 1280, 1600]) {
  const page = await browser.newPage({ viewport: { width: w, height: 900 } });
  await page.route("**/*", (r) => { const u = r.request().url();
    if (u.startsWith("https://abc.supabase.co/")) return r.fulfill({ status: 200, contentType: "image/svg+xml", body: px(/before|-b\./.test(u) ? "#3a2a1a" : "#1a2a3a") });
    // The plain grid, plus the AI's picker layout: buttons beside one slider in a flex row, the slider's width set by nothing.
    return r.fulfill({ status: 200, contentType: "text/html", body: `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}.wrap{max-width:1100px;margin:0 auto;padding:0 20px}${B.BEFORE_AFTER_CSS}
.pk{display:flex;flex-wrap:wrap;gap:24px;align-items:center;max-width:1100px;margin:40px auto;padding:0 20px}.pk .pick{flex:0 0 240px}.pk .ba-sec{flex:0 0 auto}.pk .ba-grid{display:block}.pk .ba-item+.ba-item{display:none}.pk figcaption,.pk .ba-top{display:none}.pk .ba{height:min(300px,60vw)}</style></head>
<body>${html}<div class="pk"><div class="pick"><a>Engine bay</a></div>${html.replace(/id="before-after"/, 'id="ba2"')}</div><script>${B.BEFORE_AFTER_JS}</script></body></html>` }); });
  await page.goto("https://test.local/");
  const at = async (v) => page.evaluate((v) => { const ba = document.querySelector(".ba"), r = ba.querySelector("input"); r.value = v; r.dispatchEvent(new Event("input"));
    const box = ba.getBoundingClientRect(), h = ba.querySelector(".ba-h").getBoundingClientRect(), b = ba.querySelector(".ba-b");
    const cs = getComputedStyle(b).clipPath; return { line: h.left + h.width / 2 - box.left, want: box.width * v / 100, clip: cs, tf: getComputedStyle(ba.querySelector(".ba-h")).transform, wide: document.documentElement.scrollWidth - innerWidth }; }, v);
  const sizes = await page.evaluate(() => [...document.querySelectorAll(".ba")].filter((b) => b.offsetParent).map((b) => { const r = b.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; }));
  ok(`🔴 every slider has a real size, in a grid and in a picker layout (${w}px)`, sizes.length >= 3 && sizes.every(([a, b]) => a > 150 && b > 100), sizes);
  const rs = [];
  for (const v of [0, 23, 50, 77, 100]) rs.push(await at(v));
  ok(`🔴 the divider sits on the edge of the before photo at every position (${w}px)`, rs.every((r) => Math.abs(r.line - r.want) <= 1.5), rs.map((r) => [Math.round(r.line), Math.round(r.want)]));
  ok(`its own layer, nothing scrolls sideways (${w}px)`, rs.every((r) => r.tf !== "none" && r.wide <= 0), rs.map((r) => r.tf));
  await page.close();
}
// 🔴 Storage refuses the smaller copy, on a page that sizes each frame by its photo (as the AI's own page did): the photos
// must still show, from the stored file.
for (const w of [390, 1280]) {
  const page = await browser.newPage({ viewport: { width: w, height: 900 } });
  await page.route("**/*", (r) => { const u = r.request().url();
    if (u.includes("/render/image/")) return r.fulfill({ status: 400, contentType: "application/json", body: "{}" });
    if (u.startsWith("https://abc.supabase.co/")) return r.fulfill({ status: 200, contentType: "image/svg+xml", body: px("#334455") });
    return r.fulfill({ status: 200, contentType: "text/html", body: `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}.wrap{max-width:1100px;margin:0 auto;padding:0 20px}${B.BEFORE_AFTER_CSS}
.ba{aspect-ratio:auto}.ba>img{position:relative!important;height:auto!important;display:block}</style></head><body>${html.replace(/loading="lazy"/g, "")}<script>${B.BEFORE_AFTER_JS}</script></body></html>` }); });
  await page.goto("https://test.local/");
  await page.waitForTimeout(600);
  const r = await page.evaluate(() => [...document.querySelectorAll(".ba")].map((b) => ({ h: Math.round(b.getBoundingClientRect().height), imgs: [...b.querySelectorAll("img")].map((i) => [i.naturalWidth, i.getAttribute("src").includes("/object/public/")]) })));
  ok(`🔴 a refused copy falls back to the stored photo, so the frames never shrink to nothing (${w}px)`, r.length === 2 && r.every((x) => x.h > 100 && x.imgs.every(([nw, raw]) => nw > 0 && raw)), r);
  await page.close();
}
await browser.close();
console.log(`\n${fail ? "✕" : "✓"} verify-before-after-slider: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
