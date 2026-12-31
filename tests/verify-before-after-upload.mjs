// Before and afters from one file (Bryson, 2026-12-29: "make it so i can upload a file with before and after images").
// KB before-after-upload. A .zip, many photos picked at once, or one side-by-side picture; the OS pairs them, shows each
// pair (swap / leave out / caption), and uploads nothing until he presses Add.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const UI = readFileSync(new URL("../index.html", import.meta.url), "utf8");
let pass = 0, fail = 0;
const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("  ✗ " + name + (info !== undefined ? "  " + JSON.stringify(info) : "")); } };
const slice = (a, b) => UI.slice(UI.indexOf(a), UI.indexOf(b));
const block = slice("// BRAND-PACK-START", "// BRAND-PACK-END");
const OS = new Function(`${block}; return { baPairFiles, baSide, baKey, baCaption, bkPackEntries };`)();
const E = (...names) => names.map((path) => ({ path, size: 1000, get: async () => path }));
const names = (r) => r.pairs.map((p) => `${p.before.path}>${p.after.path}`);

let r = OS.baPairFiles(E("truck-after.jpg", "truck-before.jpg", "suv before.png", "suv after.png"));
ok("pairs by name, whatever order the files come in", names(r).sort().join() === "suv before.png>suv after.png,truck-before.jpg>truck-after.jpg", names(r));
ok("the shared name becomes the caption", r.pairs.map((p) => p.caption).sort().join() === "Suv,Truck");
r = OS.baPairFiles(E("Before/IMG_4031.jpg", "Before/IMG_4033.jpg", "After/IMG_4032.jpg", "After/IMG_4034.jpg"));
ok("Before and After folders pair in order", names(r).join() === "Before/IMG_4031.jpg>After/IMG_4032.jpg,Before/IMG_4033.jpg>After/IMG_4034.jpg", names(r));
ok("a camera file name is never a caption", r.pairs.every((p) => p.caption === ""));
r = OS.baPairFiles(E("IMG_2.jpg", "IMG_10.jpg", "IMG_1.jpg", "IMG_11.jpg"));
ok("unnamed photos pair in order, counting numbers properly (2 before 10)", names(r).join() === "IMG_1.jpg>IMG_2.jpg,IMG_10.jpg>IMG_11.jpg", names(r));
r = OS.baPairFiles(E("ceramic coat before and after.jpg"));
ok("one picture named before-and-after is cut in two", r.split.length === 1 && !r.pairs.length);
r = OS.baPairFiles(E("collage.jpg"));
ok("one picture on its own is tried as a side-by-side", r.split.length === 1);
r = OS.baPairFiles(E("a-before.jpg", "a-after.jpg", "lonely-before.jpg", "notes.pdf", "x.HEIC", "__MACOSX/._a.jpg"));
ok("🔴 nothing vanishes: every unused file says why", r.pairs.length === 1 && r.skipped.length === 3 && r.skipped.some((x) => /no photo to pair/.test(x.why)) && r.skipped.some((x) => /HEIC/.test(x.why)) && r.skipped.some((x) => /not a photo/.test(x.why)), r.skipped);
r = OS.baPairFiles(E(...Array.from({ length: 10 }, (_, i) => [`j${i}-before.jpg`, `j${i}-after.jpg`]).flat()), 2);
ok("only as many pairs as there's room for (6 a page)", r.pairs.length === 2 && r.skipped.filter((x) => /6 pairs/.test(x.why)).length === 8);
ok("words that only contain 'after' don't count (afterglow)", OS.baSide("afterglow.jpg") === "" && OS.baSide("x_after.jpg") === "after" && OS.baSide("Pre-wash.jpg") === "before");

// The screen: nothing uploads before Add; swap, leave out and caption are there; it works on a phone picker.
ok("the button takes a zip or many photos", /fileBtn\("Upload a file of before and afters","image\/\*,\.zip,application\/zip",readBaFile,"bafile",true\)/.test(UI));
const read = slice("const readBaFile = ", "const swapBa = ");
ok("🔴 reading a file uploads nothing", !/bkUpload|onUpdate/.test(read));
ok("each pair can be swapped, left out and captioned", /Swap before and after/.test(UI) && /Leave this one out/.test(UI) && /capBa\(r\.id,e\.target\.value\)/.test(UI));
ok("🔴 before and after photos go up at their own size (only HEIC is turned into a full-size JPEG)", /bkUpload\(client, await osKeepPhoto\(r\.before\), "before-after"\)/.test(UI));
ok("never more than 6 on the page", /beforeAfter:\[\.\.\.pairs, \.\.\.added\]\.slice\(-6\)/.test(UI));

// Cutting a side-by-side picture, in a real browser.
const require = createRequire(new URL("../package.json", import.meta.url));
const { chromium } = require("playwright");
const b = await chromium.launch(); const pg = await b.newPage();
await pg.goto("about:blank");
const split = slice("async function baSplitImage", "// BRAND-PACK-END");
const out = await pg.evaluate(async (src) => {
  const baSplitImage = new Function(src + "; return baSplitImage;")();
  const mk = async (w, h, two) => { const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d");
    g.fillStyle = "#ff0000"; g.fillRect(0, 0, w, h); g.fillStyle = "#0000ff"; if (two === "lr") g.fillRect(w / 2, 0, w / 2, h); else g.fillRect(0, h / 2, w, h / 2);
    return new File([await new Promise((r) => c.toBlob(r, "image/png"))], "x.png", { type: "image/png" }); };
  const px = async (f) => { const bm = await createImageBitmap(f); const c = document.createElement("canvas"); c.width = bm.width; c.height = bm.height; const g = c.getContext("2d"); g.drawImage(bm, 0, 0);
    const d = g.getImageData(bm.width >> 1, bm.height >> 1, 1, 1).data; return { w: bm.width, h: bm.height, red: d[0] > 200 && d[2] < 60, blue: d[2] > 200 && d[0] < 60 }; };
  const lr = await baSplitImage(await mk(2400, 900, "lr")), tb = await baSplitImage(await mk(800, 1800, "tb")), sq = await baSplitImage(await mk(900, 900, "lr"));
  return { lr: lr && [await px(lr[0]), await px(lr[1])], tb: tb && [await px(tb[0]), await px(tb[1])], sq };
}, split);
await b.close();
ok("a side-by-side picture: left is before, right is after", out.lr && out.lr[0].red && out.lr[1].blue, out.lr);
ok("a top-and-bottom picture: top is before, bottom is after", out.tb && out.tb[0].red && out.tb[1].blue, out.tb);
ok("🔴 each half keeps the full resolution of the file (2400 x 900 gives two 1200 x 900 halves)", out.lr && out.lr[0].w === 1200 && out.lr[0].h === 900 && out.tb && out.tb[0].w === 800 && out.tb[0].h === 900, out.lr);
ok("a PNG stays a lossless PNG when it is split", /png \? "image\/png" : "image\/jpeg", 0\.95/.test(UI));
ok("a square photo isn't cut", out.sq === null);
ok("🔴 one photo of a pair can be replaced IN PLACE (same spot in the order, so an AI picker that follows the order stays right)", /beforeAfter: pairs\.map\(p=>p\.id===id\?\{\.\.\.p,\[side\]:r\.url\}:p\)/.test(UI)
  && /fileBtn\("Replace before"/.test(UI) && /fileBtn\("Replace after"/.test(UI) && /bkUpload\(client, await osKeepPhoto\(file\), "before-after"\)/.test(UI));
ok("each pair's photos open full size with a tap, so a bad copy can be spotted", /<a href=\{p\.after\} target="_blank" rel="noopener noreferrer"/.test(UI) && /<a href=\{p\.before\} target="_blank" rel="noopener noreferrer"/.test(UI));

console.log(`${fail ? "✕" : "✓"} verify-before-after-upload: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
