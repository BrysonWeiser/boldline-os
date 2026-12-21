// A client's campaign stage moves forward on its own, from what has actually happened.
// Bryson, 2026-12-20: Springbok's portal read "Onboarding 1/8" ("wouldnt they be at a higher stage than this?"), then
// "Make stages automatic". Run: node tests/verify-client-stage.mjs   KB client-stage-auto.
import { readFileSync } from "node:fs";
import { autoStage, stageOf, STAGE_ORDER } from "../netlify/lib/client-stage.mjs";

let pass = 0, fail = 0;
const ok = (n, c, x = "") => { if (c) pass++; else { fail++; console.log("  FAIL ", n, x); } };
const src = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const UI = src("index.html"), LIB = src("netlify/lib/client-stage.mjs");
const block = (s) => { const a = s.indexOf("// CLIENT-STAGE-MIRROR-START"), b = s.indexOf("// CLIENT-STAGE-MIRROR-END"); return a < 0 || b < 0 ? "" : s.slice(a, b); };
ok("🔴 the OS works the stage out with exactly the server's code (copied verbatim)", block(LIB).length > 800 && block(UI) === block(LIB));

const NOW = "2026-12-20T12:00:00Z";
const ago = (d) => new Date(Date.parse(NOW) - d * 864e5).toISOString();
const at = (cl) => autoStage(cl, NOW).id, shown = (cl) => stageOf(cl, NOW);

// The ladder, one fact at a time.
ok("nothing yet: Onboarding", at({}) === "onboarding");
ok("intake complete: Research", at({ intakeComplete: true }) === "research");
ok("competitor research running: Research", at({ marketResearch: { status: "running" } }) === "research");
ok("landing page drafted: Building", at({ intakeComplete: true, landingPage: { headline: "Feel better" } }) === "building");
ok("website written: Building", at({ website: { content: { services: [{ name: "Massage" }] } } }) === "building");
ok("landing page waiting on approval: Final Review", at({ landingPage: { headline: "x" }, approvals: [{ kind: "landing_page", status: "pending" }] }) === "review");
ok("an approval already answered doesn't hold it there", at({ landingPage: { headline: "x" }, approvals: [{ kind: "landing_page", status: "approved" }] }) === "building");
ok("a budget question is not a review of the work", at({ landingPage: { headline: "x" }, approvals: [{ kind: "budget", status: "pending" }] }) === "building");
ok("campaign built, not switched on: Final Review", at({ adPerf: { google: { campaigns: 1, live: 0 }, totals: { liveCampaigns: 0 } } }) === "review");
const live = (days, spend = 120) => ({ adPerf: { google: { campaigns: 1, live: 1 }, totals: { liveCampaigns: 1, spend30d: spend }, runtime: days == null ? {} : { "google:1": { since: ago(days), exact: true } } } });
ok("🔴 ads switched on: Active (Springbok's case)", at(live(5)) === "active");
ok("ads on but nothing spent yet: still Active", at(live(null, 0)) === "active");
ok("🔴 ads running 30 days: Optimizing", at(live(30)) === "optimizing" && /30 days/.test(autoStage(live(30), NOW).why));
ok("29 days is not yet Optimizing (no rounding up)", at(live(29)) === "active");
ok("30 days on the calendar but no spend now is not Optimizing", at(live(40, 0)) === "active");
ok("a website-only client whose site is live: Active", at({ website: { published: true, content: { services: [{ name: "x" }] } } }) === "active");
ok("a combined client's live website alone doesn't call the ads Active", at({ landingPage: { headline: "x" }, website: { published: true, content: { services: [{ name: "x" }] } } }) === "building");
ok("🔴 never a timer: Scaling is never reached by facts alone", STAGE_ORDER.every((s) => s !== "scaling" || at(live(400)) !== "scaling"));
ok("every answer says why, in plain words", [{}, { intakeComplete: true }, live(5), live(40)].every((c) => /^[A-Z][a-z]/.test(autoStage(c, NOW).why)));

// His pick and the facts.
ok("🔴 Springbok: picked Onboarding long ago, ads live now -> shows Active", shown({ stage: "onboarding", ...live(5) }) === "active");
ok("a later stage he picked stays (Scaling is his call)", shown({ stage: "scaling", ...live(5) }) === "scaling");
ok("🔴 the facts never drag a client backwards", shown({ stage: "active", intakeComplete: true }) === "active");
ok("🔴 Paused, picked by hand, always wins", shown({ stage: "paused", ...live(40) }) === "paused");
ok("an unknown old value falls back to the facts", shown({ stage: "whatever", ...live(5) }) === "active");

// Every place that shows a stage uses it.
const raw = UI.replace(block(UI), "").match(/\b(?:cl|c|client)\.stage\b/g) || [];
ok("🔴 no screen in the OS reads the hand-picked stage directly", raw.length === 0, raw.join(","));
ok("the client header, list, filter, health score and reports use it", (UI.match(/stageInfo\(stageOf\(/g) || []).length >= 4 && /stageFilter!=="all" && stageOf\(cl\)!==stageFilter/.test(UI) && /score \+= stageScore\[stageOf\(cl\)\]/.test(UI));
const P = src("netlify/functions/portal.mjs");
ok("🔴 the client's portal shows it", /import \{ stageOf \} from "\.\.\/lib\/client-stage\.mjs"/.test(P) && /s\.id === stageOf\(cl\)/.test(P) && !/s\.id === cl\.stage/.test(P));
const A = src("netlify/functions/alerts-watch.mjs");
ok("the alerts job treats a live client as live", /ACTIVE_STAGES\.includes\(stageOf\(cl\)\)/.test(A));
const R = src("netlify/lib/report-shared.mjs");
ok("reports and the server health score use it", !/\b(?:cl|c|client)\.stage\b/.test(R) && /stageScore\[stageOf\(cl\)\]/.test(R));
ok("the Edit screen shows the automatic stage and why, and how to hand it back", /Moves forward on its own\. Right now the facts say/.test(UI) && /Current \(automatic\)/.test(UI) && /idx<=ai\?"onboarding"/.test(UI));

console.log(`verify-client-stage: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
