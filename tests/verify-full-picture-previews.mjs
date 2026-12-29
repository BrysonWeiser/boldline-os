// Every preview in the OS shows the WHOLE picture or video, never a crop (Bryson, 2026-12-29: "for some reason the os still
// isnt showing the full picture unless thats just how the preview is. if thats the case I want to make sure its always
// showing the full image even in the previews"). Pages a visitor sees (website, landing page) are designs and may fill a
// frame; the OS and the client portal are where he checks his own files, so they show all of each one. KB os-photo-weight.
import { readFileSync } from "node:fs";
let pass = 0, fail = 0;
const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("  ✗ " + name + (info !== undefined ? "  " + JSON.stringify(info) : "")); } };
const UI = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const PORTAL = readFileSync(new URL("../netlify/functions/portal.mjs", import.meta.url), "utf8");
const crops = (UI.match(/objectFit:\s*["']cover["']/g) || []).length;
ok("🔴 no preview in the OS crops a picture or video", crops === 0, crops);
ok("previews show the whole picture instead", (UI.match(/objectFit:"contain"/g) || []).length >= 27);
ok("a picture that doesn't fill its box sits on a dark backdrop, not a hole", (UI.match(/objectFit:"contain",backgroundColor:"rgba\(0,0,0,\.28\)"/g) || []).length >= 25);
ok("🔴 the before and after check shows each whole photo", /<img src=\{src\} alt=\{l\} style=\{\{position:"absolute",inset:0,width:"100%",height:"100%",objectFit:"contain"/.test(UI));
ok("the client portal's file list shows the whole picture too", /\.media-thumb\{[^}]*object-fit:contain/.test(PORTAL) && !/\.media-thumb\{[^}]*object-fit:cover/.test(PORTAL));
console.log(`${fail ? "✕" : "✓"} verify-full-picture-previews: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
