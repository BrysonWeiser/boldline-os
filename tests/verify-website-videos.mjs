// Videos on the website (Bryson, 2026-12-29: "a place to upload videos for the website ... videos of a detail ... and also
// a video of me talking to the camera ... move them wherever i want on the website and to show or not show different
// photos or videos even if they are in the assets tab"). KB website-videos.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const UI = readFileSync(new URL("../index.html", import.meta.url), "utf8");
let pass = 0, fail = 0;
const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("  ✗ " + name + (info !== undefined ? "  " + JSON.stringify(info) : "")); } };
const R = await import("../netlify/lib/site-render.mjs");

// Where a newly shown video goes.
const spot = new Function(UI.slice(UI.indexOf("const seVideoSpot="), UI.indexOf("const seNewBlock=")) + "; return seVideoSpot;")();
const L = ["hero", "marquee", "services", "story", "why", "cta"].map((key) => ({ key }));
ok("talking to the camera goes right after the story", spot(L, "talk") === 4);
ok("without a story it goes right under the top of the page", spot(L.filter((x) => x.key !== "story"), "talk") === 1);
ok("work clips go just above the closing call to action", spot(L, "work") === 5);

// The tab.
ok("the editor has a Videos tab", /\{!pitch&&tab\("videos","Videos"\)\}/.test(UI));
const tabSrc = UI.slice(UI.indexOf('{open==="videos"&&'), UI.indexOf('{open==="sections"&&<div>'));
ok("it lists every video in Assets", /category==="video"&&\/\^https:\/\.test\(m\.url\|\|""\)/.test(tabSrc));
ok("🔴 nothing in Assets is on the site until he presses Show it", !/useEffect/.test(tabSrc) && /none of them is on the website until you press Show it/.test(tabSrc));
ok("each shown video is its own section, so Sections moves it anywhere", /seNewBlock\("video"\)/.test(tabSrc) && /layout:\{home:\[\.\.\.L\.slice\(0,i\),\{key:"b:"\+b\.id,hidden:false\}/.test(tabSrc));
ok("Hide keeps its spot; Show brings it back there", /hidden:true/.test(tabSrc) && /if\(b0\)\{ setLay\(lay\.map\(x=>x\.key==="b:"\+b0\.id\?\{\.\.\.x,hidden:false\}/.test(tabSrc));
ok("two kinds: our work, and me talking to the camera", /work:\{label:"Our work"/.test(UI) && /talk:\{label:"Me talking to the camera"/.test(UI));
ok("uploading goes straight into Assets, 50 MB each at most", /bkUpload\(client,f,"video"\)/.test(tabSrc) && /50\*1024\*1024/.test(tabSrc));
ok("phone videos are shown tall", /seVideoTall\(m\.url\)/.test(tabSrc) && /\.\.\.\(tall\?\{tall:true\}:\{\}\)/.test(tabSrc));
ok("photos can be hidden the same way (Photos tab)", /togglePhotoOff\(m\.url\)/.test(UI));

// How it looks on the site.
const V = "https://x.supabase.co/storage/v1/object/public/client-media/c1/video/a.mp4";
const cl = { id: "c1", name: "Covet Detailing", niche: "Auto Detailing", leadToken: "T", landingSlug: "covet", internal: true, owned: true,
  website: { published: true, content: { hero: { headline: "Covet" }, story: { text: "We care." } },
    blocks: [{ id: "v1", type: "video", heading: "A quick hello", url: V, tall: true }, { id: "v2", type: "video", heading: "See the work", url: V.replace("a.mp4", "b.mp4") }, { id: "v3", type: "video", heading: "Hidden one", url: V.replace("a.mp4", "c.mp4") }],
    layout: { home: [{ key: "hero" }, { key: "b:v1" }, { key: "story" }, { key: "b:v3", hidden: true }, { key: "b:v2" }, { key: "cta" }] } } };
const html = R.renderSite(cl, "home", { base: "https://covet.example", theme: "aurora" });
ok("a shown video is on the page, in the order he set", html.indexOf("A quick hello") > 0 && html.indexOf("A quick hello") < html.indexOf("See the work"));
ok("🔴 a hidden video is not on the page", !html.includes("Hidden one") && !html.includes("c.mp4"));
ok("a phone video is shown tall", /aspect-ratio:9\/16/.test(html));
ok("iPhones show the first frame, not a black box", html.includes(V + "#t=0.1"));

const require = createRequire(new URL("../package.json", import.meta.url));
const { chromium } = require("playwright");
const b = await chromium.launch();
for (const theme of ["aurora", "cinematic", "editorial", "showcase"]) {
  const page = R.renderSite(cl, "home", { base: "https://covet.example", theme });
  for (const W of [390, 768, 1280, 1600]) {
    const p = await b.newPage({ viewport: { width: W, height: 900 } });
    await p.route("**/*", (r) => r.request().url().startsWith("https://covet.example") ? r.fulfill({ contentType: "text/html", body: page }) : r.fulfill({ status: 204, body: "" }));
    await p.goto("https://covet.example/"); await p.waitForTimeout(150);
    const m = await p.evaluate(() => { const vs = [...document.querySelectorAll("video")].map((v) => v.parentElement.getBoundingClientRect()); return { over: document.documentElement.scrollWidth - innerWidth, vids: vs.map((r) => [Math.round(r.width), Math.round(r.height)]) }; });
    ok(`${theme} at ${W}: no sideways scroll and the videos fit`, m.over <= 0 && m.vids.length === 2 && m.vids.every(([w]) => w > 0 && w <= W), m);
    await p.close();
  }
}
await b.close();

console.log(`${fail ? "✕" : "✓"} verify-website-videos: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
