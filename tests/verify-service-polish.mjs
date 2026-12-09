// Typed services are reworded before they reach a client's website (KB service-polish).
// Bryson, 2026-12-09: "for the services for a clients website what's typed in is reworded to be clear and look/sound better".
import { readFileSync } from "node:fs";
import { typedItems, plainTidy, enforce, polishServices, factsIn, tidyLine, promptFor, asLines } from "../netlify/lib/service-polish.mjs";

let pass = 0, fail = 0;
const ok = (name, cond, why = "") => { if (cond) pass++; else { fail++; console.log("  FAIL ", name, why ? `(${why})` : ""); } };
const DASH = /[—–]|\w\s-\s\w/;

// 1. What was typed is read one service per line.
const typed = typedItems("adj $49\n\nmassage 60 min, $80\n- decompression therapy");
ok("one item per non-empty line", typed.length === 3, typed.length);
ok("list markers come off", typed[2].name === "decompression therapy", typed[2].name);
ok("a list from the editor is read too", typedItems([{ name: "Adjustment", blurb: "x" }, { name: "", blurb: "" }]).length === 1);

// 2. The facts that must survive.
ok("money and minutes are found", [...factsIn("massage 60 min, $80")].sort().join("|") === "$80|60 min", JSON.stringify(factsIn("massage 60 min, $80")));
ok("tidyLine removes long dashes and emojis", tidyLine("Adjustment — gentle 😀  care") === "Adjustment, gentle care", tidyLine("Adjustment — gentle 😀  care"));

// 3. The plain tidy (AI down): capitals, the price split off, nothing reworded, nothing lost.
const plain = plainTidy("adjustment, $49\nmassage");
ok("plain tidy capitalises", plain[0].name === "Adjustment" && plain[1].name === "Massage", plain.map((x) => x.name).join("|"));
ok("plain tidy keeps the price beside the name", plain[0].price === "$49", plain[0].price);

// 4. The model's answer is held to the rules.
const good = { services: [
  { name: "Chiropractic adjustment", price: "$49", blurb: "A gentle, hands on adjustment to get you moving again — fast.", detail: "We check what's going on and adjust what needs it. Visits are $49." },
  { name: "Therapeutic massage", price: "60 minutes, $80", blurb: "Sixty minutes to loosen tight muscles.", detail: "A full hour on the areas that need it most." },
  { name: "Spinal decompression", price: "", blurb: "Gentle traction that takes pressure off your spine. Elevate your day.", detail: "" },
] };
const out = enforce(typed, JSON.stringify(good));
ok("reworded when the answer fits", out.reworded === true);
ok("same count, same order", out.services.length === 3 && out.services[0].name === "Chiropractic adjustment" && out.services[2].name === "Spinal decompression");
ok("no dashes anywhere", out.services.every((x) => !DASH.test(`${x.name} ${x.blurb} ${x.detail}`)), JSON.stringify(out.services[0]));
ok("banned words come out", !/elevate/i.test(out.services[2].blurb), out.services[2].blurb);
ok("an empty detail falls back to the blurb", !!out.services[2].detail);
ok("🔴 a price the model dropped from the words the site shows is put back", /\$80/.test(`${out.services[1].blurb} ${out.services[1].detail}`) && /60 min/.test(`${out.services[1].blurb} ${out.services[1].detail}`.toLowerCase()), out.services[1].detail);
ok("a price it kept is not repeated", (out.services[0].detail.match(/\$49/g) || []).length === 1, out.services[0].detail);
ok("blurbs fit the cards", out.services.every((x) => x.blurb.length <= 140 && x.name.length <= 48));

// 🔴 MUTATIONS: a dropped, added or garbled service is never accepted.
ok("caught: the model drops a service", enforce(typed, { services: good.services.slice(0, 2) }).reworded === false);
ok("caught: the model adds one", enforce(typed, { services: [...good.services, good.services[0]] }).reworded === false);
ok("caught: not JSON", enforce(typed, "Sure! Here are your services").reworded === false);
ok("and the fallback still keeps every service", enforce(typed, "nope").services.length === 3);

// 5. The prompt: no dashes in it (a model mirrors the style it's given), health rule only for health businesses.
const pc = promptFor({ name: "Springbok Chiropractic", niche: "Chiropractor" }, typed);
const pp = promptFor({ name: "Shine Detail", niche: "Car detailing" }, typed);
ok("prompt has no long dashes", !/[—–]/.test(pc));
ok("health business gets the no-cures rule", /health business/.test(pc) && !/health business/.test(pp));
ok("prompt says never add or drop", /Never add, drop, merge or split/.test(pc));
ok("prompt lists every typed service", /1\. adj \$49/.test(pc) && /3\. decompression therapy/.test(pc), pc.slice(-200));

// 6. polishServices end to end with a stand-in model, and with the model failing.
const fake = (reply) => ({ messages: { create: async () => ({ content: [{ type: "text", text: typeof reply === "string" ? reply : JSON.stringify(reply) }] }) } });
const r1 = await polishServices("adj $49\nmassage 60 min, $80\n- decompression therapy", { name: "Springbok", niche: "Chiropractor" }, { anthropic: fake(good) });
ok("polishServices returns the reworded list", r1.reworded && r1.services.length === 3);
const r2 = await polishServices("adj $49", {}, { anthropic: { messages: { create: async () => { throw new Error("down"); } } } });
ok("when the AI is down it still tidies, and says it didn't reword", r2.reworded === false && r2.services[0].name === "Adj" && r2.services[0].price === "$49", JSON.stringify(r2));
ok("needs card lines read 'Name, price'", asLines(r1.services).split("\n")[0] === "Chiropractic adjustment, $49", asLines(r1.services));
ok("nothing typed, nothing returned", (await polishServices("  ", {}, { anthropic: fake(good) })).services.length === 0);

// 7. Wiring: the server action, the needs card and the website editor.
const site = readFileSync(new URL("../netlify/functions/site.mjs", import.meta.url), "utf8");
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
ok("server has the polish-services action (owner only, it's after the owner check)", site.indexOf('body.action === "polish-services"') > site.indexOf("if (!(await owner(req, supabase)))"));
ok("needs card: saving services rewords them", /if\(i\.id==="services"\)\{ saveServices\(ed\.val\); return; \}/.test(html));
ok("needs card: an already built site gets the new service cards", /content:\{\.\.\.c0,services:list\.map/.test(html));
ok("needs card: 'Use my wording' puts back what he typed", /const undoServices=/.test(html) && /services:svUndo\.typed/.test(html) && />Use my wording</.test(html));
ok("website editor: changed services are reworded before saving", /const todo=rows\.map\(\(x,i\)=>\[x,i\]\)\.filter\(\(\[x\]\)=>!known\.has\(svcKey\(x\)\)\)/.test(html) && /action:"polish-services",services:todo\.map/.test(html));
ok("website editor: he sees the rewording before it goes on the site", /then tap Save again/.test(html) && /return;\n\s*\}\n\s*\}catch\(e\)\{ \/\* saved as typed below \*\/ \}/.test(html));
ok("🔴 website editor: an unchanged service is never reworded", /const known=new Set\(\[\.\.\.svc,\.\.\.\(E\.polished\|\|\[\]\)\]\.map\(svcKey\)\)/.test(html));

console.log(fail ? `\n✗ verify-service-polish: ${pass} passed, ${fail} FAILED` : `✓ verify-service-polish: ${pass} checks passed`);
process.exit(fail ? 1 : 0);
