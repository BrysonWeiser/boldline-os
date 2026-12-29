// Assets has its own place to upload photos and videos (Bryson, 2026-12-29: "in assets there isnt a spot for me to upload
// pictures so make one"). Driven in a browser on the real OS at 390 and 1400 (scratchpad upl.mjs): two photos and a video
// picked at once all land in Assets, the photos tagged with what they show. KB client-media-upload.
import { readFileSync } from "node:fs";
let pass = 0, fail = 0;
const ok = (name, cond) => { if (cond) pass++; else { fail++; console.log("  ✗ " + name); } };
const UI = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const at = UI.indexOf("const uploadAssets = async");
const fn = UI.slice(at, at + 1200);
ok("🔴 Assets has an upload for photos and videos", at > 0 && /Upload photos or videos/.test(UI) && /<input type="file" multiple accept="image\/\*,video\/\*,\.heic,\.heif"[^>]*onChange=\{e=>\{[^}]*uploadAssets\(f\)/.test(UI));
ok("it goes through the one upload path, so files keep their full size", /bkUpload\(client,f,vid\?"video":"photo"/.test(fn) && !/osAiShot|osShrink/.test(fn));
ok("photos are tagged with what they show, so the website places them", /vid\?\{\}:\{subject:upSubj\}/.test(fn) && /aria-label="What these photos show"/.test(UI));
ok("several at once, and one bad file does not stop the rest", /for \(const f of list\)/.test(fn) && /catch\(e\)\{ bad\.push/.test(fn));
ok("the new files appear straight away", /if\(latest\) onUpdate\(\{\.\.\.client,mediaLibrary:latest\}\)/.test(fn));
ok("the button can't be pressed twice while uploading", /disabled=\{!!mediaBusy\}/.test(UI) && /if\(!list\.length\|\|mediaBusy\) return/.test(fn));
console.log(`${fail ? "✕" : "✓"} verify-assets-upload: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
