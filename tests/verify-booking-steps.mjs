// 🔴 THE BOOKING STEPS, ONE AT A TIME, PRICED BY VEHICLE SIZE (Bryson, 2026-12-29, for Covet Detailing: "1. Your car: required
// size choice ... Then optional Year, Make, Model, Color. 2. Package ... showing the exact price for the size they picked ...
// How often? ... VIP weekly: $100 off every Full Detail ... Never show a price per visit for VIP, only the $ off. 3. Add ons ...
// Stain removal is pick one level only. 4. Day and time ... 5. Details ... Then the deposit: half the total", and the fields the
// Covet dashboard gets: booking.vehicle, addons [{name, price}], vip, details [{label, value}], price = the total). Every part is
// off unless the business sets it up, so other businesses keep their steps (plus the progress bar and Back buttons). Driven in a
// browser on the website Book page AND the landing page at 390, 768, 1280 and 1600. KB website-booking-intake, booking-sync.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
let pass = 0, fail = 0;
const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("  ✗ " + name + (info !== undefined ? "  " + JSON.stringify(info).slice(0, 500) : "")); } };
const src = (f) => readFileSync(new URL(f, import.meta.url), "utf8");
const B = await import("../netlify/lib/booking.mjs");
const W = await import("../netlify/lib/booking-widget.mjs");
const S = await import("../netlify/lib/booking-sync.mjs");
const R = await import("../netlify/lib/site-render.mjs");
const L = await import("../netlify/functions/landing.mjs");
const UI = src("../index.html");

const DESC = "Coupe/Sedan $230, Small SUV $255, Truck $280, Large SUV $305, Van/Minivan $315. Takes about 5 hours.";
const SIZES = [["s1", "Coupe / Sedan", "Ex. Honda Civic, Toyota Camry"], ["s2", "Small SUV", "Ex. Toyota RAV4"], ["s3", "Truck", "Ex. Ford F-150"], ["s4", "Large SUV", "Ex. Chevy Tahoe"], ["s5", "Van / Minivan", "Ex. Honda Odyssey"]];
const covet = (extra = {}) => ({ id: "c1", name: "Covet Detailing", leadToken: "tok", businessPhone: "(602) 555-0100", intake: { how: "book" }, landingSlug: "covet",
  website: { theme: "showcase", published: true }, landingPage: { headline: "Love your car again", published: true },
  payments: { card: "stripe", links: [], inperson: false, charge: "deposit" }, payConnect: { provider: "stripe", account: "acct_test" },
  booking: { on: true, tz: "America/Phoenix", hours: [null, [480, 1080], [480, 1080], [480, 1080], [480, 1080], [480, 1080], [480, 1080]], leadHours: 2, daysAhead: 21, buffer: 30, askAddress: true, addressLabel: "Full address",
    packages: [
      { id: "full", name: "Full Detail", price: "$230", minutes: 300, desc: DESC },
      { id: "int", name: "Interior Detail", price: "$170", minutes: 180, desc: "Coupe/Sedan $170, Small SUV $185, Truck $200, Large SUV $215, Van/Minivan $225." },
      { id: "ext", name: "Exterior Detail", price: "$150", minutes: 120, prices: { s3: "$175" } },
      { id: "m1", name: "VIP Platinum", price: "$130", minutes: 300, plan: true, group: "Maintenance Plans", off: "$100", desc: "A Full Detail every week." },
      { id: "m2", name: "VIP Gold", price: "$150", minutes: 300, plan: true, group: "Maintenance Plans", off: "80", every: "every-2-weeks" },
      { id: "m3", name: "VIP Silver", price: "$180", minutes: 300, plan: true, group: "Maintenance Plans", desc: "A Full Detail every month, $50 off every Full Detail" }],
    addons: [{ id: "pet", name: "Pet hair removal", price: "$40", minutes: 30 },
      { id: "st1", name: "Stain removal (light)", price: "$30", minutes: 15, oneOf: "Stain removal" }, { id: "st2", name: "Stain removal (heavy)", price: "$60", minutes: 45, oneOf: "Stain removal" }],
    vehicle: { on: true, note: "Not sure? Pick the closest one and we'll confirm when we arrive.", details: true, sizes: SIZES.map(([id, name, ex]) => ({ id, name, ex })) },
    vip: { packages: ["full"], addonPct: 10 },
    questions: [{ id: "q1", label: "Gate code or parking notes" }, { id: "q2", label: "Any pets?" }, { id: "q3", label: "Is there water and power where the car will be?" }, { id: "q4", label: "Anything else we should know?" }],
    depositPct: 50, ...extra } });
const NOW = Date.parse("2026-12-30T15:00:00Z");
const slotOf = (cl, pkg, add = "") => B.bookingDays(cl, pkg, NOW, add).find((d) => d.slots.length).slots[0].start;

// ── 1. The rules on the server ─────────────────────────────────────────────────────────────────────────────
{
  const z = (n) => ({ id: "x", name: n });
  ok("a size's price is read from the description, however the slash is spaced", B.sizePriceOf({ price: "$230", desc: DESC }, z("Coupe / Sedan")) === "$230"
    && B.sizePriceOf({ price: "$230", desc: DESC }, z("Van / Minivan")) === "$315" && B.sizePriceOf({ price: "$230", desc: DESC }, z("Truck")) === "$280");
  ok("a price set for the size wins, and a size the description doesn't name falls back to the package price",
    B.sizePriceOf({ price: "$150", desc: DESC, prices: { x: "$999" } }, z("Truck")) === "$999" && B.sizePriceOf({ price: "$150", desc: DESC }, z("Boat")) === "$150");
  const cl = covet(), start = slotOf(cl, "full", "st1");
  const body = { packageId: "full", addons: ["st1", "st2", "pet"], start, name: "Sam", phone: "6025550100", address: "1 Main St, Gilbert",
    vehicle: { size: "s3", year: "2021", make: "Ford", model: "F-150", color: "Black" }, vip: "weekly", answers: { q1: "1234", q2: "One dog", q4: "" } };
  const r = B.makeBooking(cl, body, NOW, "b1"), bk = r.booking || {};
  ok("🔴 a VIP sign-up is charged the member price from the first visit: Truck Full Detail $280 minus Platinum's $100 = $180", bk.packagePrice === "$180" && bk.fullPrice === "$280", r.error || bk);
  ok("🔴 stain removal is pick one: only the first level picked is kept", (bk.addons || []).map((a) => a.id).join() === "pet,st1", bk.addons);
  ok("🔴 a VIP sign-up is charged and sent the REGULAR add-on prices (the dashboard takes the 10% off, never twice)", (bk.addons || []).map((a) => a.price).join() === "$40,$30", bk.addons);
  ok("🔴 the total is the member price plus the add-ons, and it is the booking's price", bk.price === "$250");
  ok("🔴 the deposit is half the total, stored so the pay page charges it", bk.deposit && bk.deposit.amount === "$125" && bk.deposit.kind === "deposit" && bk.deposit.pay === true, bk.deposit);
  ok("🔴 the VIP choices are exactly the subscription packages (Platinum / Gold / Silver): how often from its choice or description, money off from its box, a bare number or its description; sent as weekly / every-2-weeks / monthly",
    JSON.stringify(B.bookingConfig(cl).vip.options) === JSON.stringify([{ key: "weekly", label: "VIP Platinum", off: "$100", every: "Every week", pkg: "m1" }, { key: "every-2-weeks", label: "VIP Gold", off: "$80", every: "Every 2 weeks", pkg: "m2" }, { key: "monthly", label: "VIP Silver", off: "$50", every: "Every month", pkg: "m3" }]), B.bookingConfig(cl).vip.options);
  ok("how often is read from a package's name", B.vipKeyOf("Weekly Maintenance") === "weekly" && B.vipKeyOf("Every 2 Weeks") === "every-2-weeks" && B.vipKeyOf("Biweekly") === "every-2-weeks" && B.vipKeyOf("Monthly Plan") === "monthly");
  ok("with no package ticked for How often, nothing is offered", !B.bookingConfig(covet({ vip: {} })).vip.on);
  ok("the plan is recorded with its money off", bk.vip === "weekly" && bk.vipOff === "$100" && bk.vipLabel === "VIP Platinum");
  {
    const priced = covet(); priced.booking.packages = priced.booking.packages.map((x) => x.id === "m2" ? { ...x, prices: { s3: "$200" } } : x.id === "m3" ? { ...x, desc: "A Full Detail every month, $50 off every Full Detail. Sedan $180, Small SUV $205, Truck $230" } : x);
    const g = B.makeBooking(priced, { ...body, vip: "every-2-weeks", addons: [] }, NOW, "bg").booking, sv = B.makeBooking(priced, { ...body, vip: "monthly", addons: [] }, NOW, "bs").booking;
    ok("🔴 a tier's own Price by size box wins (Gold, Truck: $200), and the half deposit follows it", g && g.packagePrice === "$200" && g.price === "$200" && g.deposit.amount === "$100" && g.packageName === "Full Detail", g);
    ok("a size price written in the tier's description works too (Silver, Truck: $230)", sv && sv.packagePrice === "$230", sv);
    ok("🔴 One time still pays the regular Full Detail price for the size", B.makeBooking(priced, { ...body, vip: "", addons: [] }, NOW, "bo").booking.packagePrice === "$280");
  }
  ok("the vehicle is recorded with the size's name", JSON.stringify(bk.vehicle) === JSON.stringify({ size: "Truck", year: "2021", make: "Ford", model: "F-150", color: "Black" }));
  ok("every answered question is recorded with its label, blank ones left out", JSON.stringify(bk.details) === JSON.stringify([{ label: "Gate code or parking notes", value: "1234" }, { label: "Any pets?", value: "One dog" }]));
  ok("the lead says the car, the plan, the total and the answers", /Vehicle: Truck, 2021 Ford F-150, Black\./.test(r.lead.message) && /VIP Platinum, \$100 off every Full Detail, starting with this one \(\$180 instead of \$280\)/.test(r.lead.message)
    && /Total: \$250\./.test(r.lead.message) && /Members get 10% off add-ons on the final bill/.test(r.lead.message) && /Gate code or parking notes 1234/.test(r.lead.message));
  const P = S.syncPayload(cl, bk, "booking.created", NOW).booking;
  ok("🔴 the dashboard gets vehicle {size, year, make, model, color}", JSON.stringify(P.vehicle) === JSON.stringify(bk.vehicle));
  ok("🔴 the dashboard gets addons [{name, price}] with the price charged", P.addons.map((a) => `${a.name}=${a.price}`).join() === "Pet hair removal=$40,Stain removal (light)=$30");
  ok("🔴 the dashboard gets vip, details, packageName Full Detail and price = the total", P.vip === "weekly" && P.details.length === 2 && P.packageName === "Full Detail" && P.price === "$250");
  const once = B.makeBooking(cl, { ...body, vip: "" }, NOW, "b2").booking;
  ok("🔴 One time: no vip field at all, in the booking or what the dashboard gets", !("vip" in once) && !("vip" in S.syncPayload(cl, once, "booking.created", NOW).booking));
  const intr = B.makeBooking(cl, { ...body, packageId: "int", start: slotOf(cl, "int"), vip: "weekly", addons: [] }, NOW, "b3").booking;
  ok("VIP only goes with the packages it is offered with", intr && !intr.vip && intr.packagePrice === "$200", intr);
  ok("🔴 a size is required when the business asks for it", /vehicle size/.test(B.makeBooking(cl, { ...body, vehicle: {} }, NOW).error || ""));
  ok("🔴 with VIP on, the separate subscription packages can't be booked", /pick a package/.test(B.makeBooking(cl, { ...body, packageId: "m1", start: slotOf(cl, "m1") }, NOW).error || ""));
  const plain = { ...covet(), booking: { ...covet().booking, vehicle: {}, vip: {}, questions: [], depositPct: 0 } };
  const pb = B.makeBooking(plain, { packageId: "full", addons: [], start: slotOf(plain, "full"), name: "Sam", phone: "1", address: "x" }, NOW, "b4").booking;
  ok("a business without any of it books exactly as before (package price, no vehicle, vip or details)", pb.price === "$230" && !pb.vehicle && !pb.vip && !pb.details);
  ok("the public booking info carries the steps, never a deposit link", JSON.stringify(B.publicBooking(cl).vehicle.sizes.map((x) => x.name)) === JSON.stringify(SIZES.map((x) => x[1])) && !/depositLink/.test(JSON.stringify(B.publicBooking(cl))));
  const em = B.bookingConfirmEmail(cl, bk);
  ok("the confirmation email lists the vehicle, the plan and the total", /Truck, 2021 Ford F-150, Black/.test(JSON.stringify(em)) && /VIP Platinum/.test(JSON.stringify(em)) && /\$250/.test(JSON.stringify(em)));
}

// ── 2. The steps on the page ───────────────────────────────────────────────────────────────────────────────
{
  const h = W.bookingWidgetHTML(covet());
  const order = ["bkpr", "bkv", "bkp", "bka", "bkd", "bkf"].map((id) => h.indexOf(`id="${id}"`));
  ok("🔴 the order: progress bar, your car, package, add-ons, day and time, details", order.every((x, i) => x > 0 && (i === 0 || x > order[i - 1])), order);
  ok("the progress bar names every step", /<li data-s="bkv" class="on now">Your car<\/li><li data-s="bkp">Package<\/li><li data-s="bka">Add-ons<\/li><li data-s="bkd">Time<\/li><li data-s="bkf">Details<\/li>/.test(h));
  ok("every size shows its examples, with the Not sure line under them", SIZES.every(([, n, ex]) => h.includes(`<b>${n.replace("/", "/")}</b><em>${ex}</em>`)) && /Not sure\? Pick the closest one/.test(h));
  ok("🔴 year, make, model and color are optional, on the details step, so tapping a size can move straight on", /Your vehicle \(optional\)/.test(h)
    && ["bkvy", "bkvm", "bkvo", "bkvc"].every((id) => h.indexOf(`id="${id}"`) > h.indexOf('id="bkf"')) && !/id="bkv"[^]*?data-next[^]*?id="bkp"/.test(h.slice(0, h.indexOf('id="bkp"') + 9)));
  ok("VIP members are told the add-on discount comes off their final bill", /<p class="bk-pn" id="bkpa" hidden>VIP members: 10% off add-ons is taken off your final bill\.<\/p>/.test(h));
  {
    // "Fill in the VIP details for me": the helpers are lifted out of the OS page and run on Covet's own card.
    const H = src("../index.html"), a = H.indexOf("const bkVipOff ="), b = H.indexOf("\n}", H.indexOf("function bkVipFill(")) + 2;
    const fill = new Function(H.slice(a, b) + "\nreturn bkVipFill;")();
    const sz = [["s1","Sedan","$230"],["s2","Small SUV","$255"],["s3","Truck","$280"],["s4","Large SUV","$305"],["s5","Van","$315"]];
    const cfg0 = { vehicle: { on: true, sizes: sz.map(([id, name]) => ({ id, name })) }, vip: { packages: ["full"], addonPct: 10, note: "old" },
      packages: [{ id: "full", name: "Full Detail", price: "$230", prices: Object.fromEntries(sz.map(([id, , pr]) => [id, pr])), desc: "Inside and out" },
        { id: "m1", name: "VIP Platinum", plan: true, every: "weekly", off: "$100", desc: "First visit full price" },
        { id: "m2", name: "VIP Gold", plan: true, desc: "Every 2 weeks, $80 off" },
        { id: "m3", name: "VIP Silver", plan: true, every: "monthly", off: "50", prices: { s1: "$999" } }] };
    const f = fill(cfg0), pk = (id) => f.packages.find((x) => x.id === id), row = (id) => sz.map(([z]) => pk(id).prices[z]).join(",");
    ok("🔴 Fill in the VIP details: each tier's prices by size are the Full Detail price minus its money off (his exact numbers)",
      row("m1") === "$130,$155,$180,$205,$215" && row("m2") === "$150,$175,$200,$225,$235" && row("m3") === "$180,$205,$230,$255,$265", [row("m1"), row("m2"), row("m3")]);
    ok("🔴 Fill in the VIP details: his What's included wording, per tier",
      pk("m1").desc === "A Full Detail every week, at $100 off every Full Detail, starting with your first visit. Members also get 10% off add-ons and priority scheduling: your spot is held on a set schedule, and you get first pick of open times. Cancel anytime."
      && /^A Full Detail every 2 weeks, at \$80 off every Full Detail, starting with your first visit\./.test(pk("m2").desc) && /^A Full Detail every month, at \$50 off every Full Detail/.test(pk("m3").desc), f.packages.map((x) => x.desc));
    ok("Fill in the VIP details: the line under the choices, and nothing else touched",
      f.vip.note === "$X off every Full Detail, starting with your first. 10% off add-ons and priority scheduling. Cancel anytime." && pk("full").desc === "Inside and out" && JSON.stringify(pk("full").prices) === JSON.stringify(cfg0.packages[0].prices), f.vip.note);
    const fc = B.bookingConfig({ name: "Covet", intake: { how: "book" }, booking: { ...f, on: true, hours: cfg0.hours } }).vip;
    ok("after filling, the tiers still read as weekly / every 2 weeks / monthly with $100 / $80 / $50 off", fc.options.map((o) => o.key + o.off).join() === "weekly$100,every-2-weeks$80,monthly$50", fc.options);
    ok("no long dashes in what it writes", !/[\u2013\u2014]/.test(JSON.stringify(f)));
  }
  {
    const W2 = await import("../netlify/lib/booking-widget.mjs");
    const c2 = covet({ vip: { packages: ["full"], addonPct: 10, note: "$X off every Full Detail, starting with your first. 10% off add-ons and priority scheduling. Cancel anytime." } });
    const h2 = W2.bookingWidgetHTML(c2);
    ok("his own line already says 10% off add-ons, so the extra add-ons line isn't shown twice", h2 ? !/id="bkpa"/.test(h2) && /10% off add-ons and priority scheduling/.test(h2) : /!\/add\.\?ons\?\/i\.test\(P\.note/.test(readFileSync(new URL("../netlify/lib/booking-widget.mjs", import.meta.url), "utf8")));
  }
  ok("each card carries its price for every size", h.includes('data-prices="s1=$230;s2=$255;s3=$280;s4=$305;s5=$315"') && h.includes('data-prices="s1=$150;s2=$150;s3=$175;s4=$150;s5=$150"'));
  ok("🔴 the separate Maintenance Plans cards are gone while How often is on", !/class="bk-p[^"]*" data-id="m\d"|Maintenance Plans|\$130|\$180/.test(h));
  ok("How often: One time and the three VIP choices, each as money off, never a price per visit", /<b>One time<\/b>/.test(h) && /VIP Platinum<\/b><i data-off="\$100" data-every="Every week">Every week · \$100 off every visit/.test(h)
    && /VIP Gold<\/b><i data-off="\$80" data-every="Every 2 weeks">/.test(h) && /VIP Silver<\/b><i data-off="\$50" data-every="Every month">/.test(h) && !/per visit/i.test(h));
  ok("stain removal sits as one pick-one group", /<div class="bk-one" data-one="stain removal"><h3 class="bk-g">Stain removal <small>\(pick one\)<\/small>/.test(h) && (h.match(/data-one="stain removal"/g) || []).length === 3);
  ok("the details step asks every question, and the old free-text box gives way to them", ["Gate code or parking notes", "Any pets?", "Is there water and power where the car will be?", "Anything else we should know?"].every((q) => h.includes(`>${q}<input class="bk-in bk-q"`)) && !/name="no"/.test(h));
  ok("the card says the deposit is half", /50% deposit/.test(h));
  ok("Back on every step after the first, none on the first", (h.match(/data-back/g) || []).length === 4 && !/id="bkv"[^]*?data-back[^]*?id="bkp"/.test(h.replace(/id="bkp"[^]*$/, 'id="bkp"')));
  const plain = W.bookingWidgetHTML({ booking: { on: true, packages: [{ id: "p", name: "Wash", price: "$50", minutes: 60 }] } });
  ok("a business without sizes starts on Pick a package, numbered 1, with the free-text box", /id="bkp"><h2 class="bk-h"><span>1<\/span>Pick a package/.test(plain) && !/id="bkv"/.test(plain) && /name="no"/.test(plain));
  const js = W.bookingWidgetJS(covet());
  ok("the shipped script carries no comments and books only through the relative /book path", !/\/\/(?!\/)/.test(js.replace(/https:\/\//g, "")) && /fetch\('\/book\?token=/.test(js));
  ok("🔴 a preview never books", /BKP=String\(location\.href\)\.indexOf\('about:'\)===0/.test(js) && /if\(BKP\)\{bdone\('Preview only\. Nothing was booked\.'\);return;\}/.test(js));
}

// ── 3. The OS setup ────────────────────────────────────────────────────────────────────────────────────────
ok("the OS setup: vehicle sizes with the usual car sizes button", /Use the usual car sizes/.test(UI) && /BK_CAR_SIZES = \[\["Coupe \/ Sedan"/.test(UI));
ok("the OS setup: a price by size on each package", /<div style=\{lbl\}>Price by size<\/div>/.test(UI) && /setPkg\(i,"prices",/.test(UI));
ok("the OS setup: pick-one add-on groups, How often (VIP), extra questions, deposit share", /Pick-one group \(optional\)/.test(UI) && /How often\? \(VIP\)<\/div>/.test(UI) && /Money off each visit \(VIP\)/.test(UI) && /Your subscription packages are the choices/.test(UI)
  && /Extra questions on the details step/.test(UI) && /of their total<\/option>/.test(UI) && /a job has to finish by closing, so/.test(UI) && /The money off starts with their first visit, and the subscription cards/.test(UI) && !/first visit is the normal price/.test(UI) && /The money off starts with their first visit\. A VIP booking is charged that subscription package's own Price by size/.test(UI) && /A VIP booking is the first member visit: the money off starts with it/.test(UI) && /h&&cfg\.finishBy&&/.test(UI) && /Last start time \(jobs can run later\)/.test(UI) && /Members' money off add-ons \(said on the page, taken off their final bill, never on the website\)/.test(UI) && /<div style=\{lbl\}>How often<\/div><select value=\{p\.every\|\|""\}/.test(UI) && /bkSizeRead\(p\.desc,z\)\|\|bkSizeRead\(was,z\)/.test(UI) && /addonPct:Number\(cfg\.vip\.addonPct\)\|\|0/.test(UI));
ok("the OS save keeps them all", /onUpdate\(\{\.\.\.client, booking:\{\.\.\.b0, \.\.\.cfg, packages, addons, vehicle, vip, questions, depositPct:/.test(UI) && /oneOf:String\(a\.oneOf\|\|""\)\.trim\(\)/.test(UI));

// ── 4. In a browser: the website Book page and the landing page ─────────────────────────────────────────────
let chromium; try { ({ chromium } = createRequire(import.meta.url)("playwright")); } catch { console.log("  (no browser here, skipped the drive)"); }
if (chromium) {
  const b = await chromium.launch();
  const cl = covet();
  const pages = { "the website Book page": R.renderSite(cl, "book", { base: "https://covet.example" }), "the landing page": L.renderLandingPage(cl) };
  const days = B.bookingDays(cl, "full", NOW, "st2");
  for (const [label, html] of Object.entries(pages)) for (const w of [390, 768, 1280, 1600]) {
    const c = await b.newContext({ viewport: { width: w, height: 900 } }), p = await c.newPage();
    const errs = []; p.on("pageerror", (e) => errs.push(String(e)));
    let posted = null;
    await p.route("https://covet.test/**", async (rt) => {
      const u = new URL(rt.request().url());
      if (u.pathname === "/book" && rt.request().method() === "POST") { posted = JSON.parse(rt.request().postData()); return rt.fulfill({ json: { ok: true, when: "Wednesday at 10:00 AM", deposit: { amount: "$187.50", kind: "deposit", link: "https://covet.test/pay" } } }); }
      if (u.pathname === "/book") return rt.fulfill({ json: { ok: true, days } });
      if (u.pathname === "/") return rt.fulfill({ status: 200, contentType: "text/html", body: html });
      return rt.fulfill({ status: 404, body: "" });
    });
    await p.route(/^(?!https:\/\/covet\.test)/, (rt) => rt.fulfill({ status: 404, body: "" }));
    await p.goto("https://covet.test/", { waitUntil: "load" });
    const vis = (sel) => p.evaluate((s) => { const e = document.querySelector(s); return !!e && !e.closest("[hidden]") && getComputedStyle(e).display !== "none"; }, sel);
    const wide = () => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    const at = `${label} @${w}`;
    ok(`only the car step shows at first, under the progress bar (${at})`, await vis("#bkv") && await vis("#bkpr") && !(await vis("#bkp")) && !(await vis("#bkd")));
    ok(`no Continue button on the car step (${at})`, !(await p.evaluate(() => !!document.querySelector("#bkv [data-next]"))));
    await p.click('.bk-s[data-name="Van / Minivan"]');
    ok(`🔴 tapping a size moves straight to the packages (${at})`, await vis("#bkp") && !(await vis("#bkv")));
    ok(`the package step shows the prices for a van (${at})`, await vis("#bkp") && !(await vis("#bkv")) && /\$315/.test(await p.textContent('.bk-p[data-id="full"] span')) && /\$225/.test(await p.textContent('.bk-p[data-id="int"] span')));
    ok(`the progress bar moved on (${at})`, await p.evaluate(() => document.querySelector('.bk-prog li[data-s="bkp"]').classList.contains("now") && document.querySelector('.bk-prog li[data-s="bkv"]').classList.contains("on") && parseInt(document.getElementById("bkbar").style.width) === 40));
    await p.click('.bk-p[data-id="full"]');
    ok(`Full Detail asks How often, and stays on the step (${at})`, await vis("#bkpl") && await vis("#bkp"));
    ok(`each VIP tier reads as how often and money off every Full Detail (${at})`, /VIP PlatinumEvery week · \$100 off every Full Detail/.test(await p.textContent("#bkpl")) && /VIP SilverEvery month · \$50 off every Full Detail/.test(await p.textContent("#bkpl")), await p.textContent("#bkpl"));
    ok(`the add-on discount line waits until a VIP choice is picked (${at})`, !(await vis("#bkpa")));
    await p.check('input[name=bkvip][value="monthly"]');
    ok(`then says the 10% off add-ons comes off the final bill (${at})`, await vis("#bkpa"));
    ok(`the line under it says $50 off every Full Detail, starting with the first (${at})`, (await p.textContent("#bkpn")) === "$50 off every Full Detail, starting with your first. Cancel anytime." && await vis("#bkpn"), await p.textContent("#bkpn"));
    ok(`nothing sideways on the package step (${at})`, (await wide()) <= 0, await wide());
    await p.click("#bkp [data-next]");
    ok(`the add-ons step is next (${at})`, await vis("#bka") && !(await vis("#bkp")));
    ok(`🔴 add-ons keep their regular price for a VIP (no double discount) (${at})`, /^\$60 · adds 45 min$/.test(await p.textContent('label.bk-a:has(input[value="st2"]) i')), await p.textContent('label.bk-a:has(input[value="st2"]) i'));
    await p.check('.bk-a input[value="st1"]'); await p.check('.bk-a input[value="st2"]');
    ok(`🔴 picking the heavy stain level unticks the light one (${at})`, !(await p.isChecked('.bk-a input[value="st1"]')) && await p.isChecked('.bk-a input[value="st2"]'));
    await p.click("#bka [data-back]");
    ok(`Back goes to the package step with the choices kept (${at})`, await vis("#bkp") && await p.isChecked('input[name=bkvip][value="monthly"]'));
    await p.click("#bkp [data-next]"); await p.click("#bka [data-next]");
    await p.waitForSelector(".bk-t");
    ok(`the day and time step (${at})`, await vis("#bkd") && !(await vis("#bka")));
    const cal = await p.evaluate(() => { const kids = [...document.getElementById("bkdays").children], heads = kids.slice(0, 7).map((x) => x.textContent).join();
      const W = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
      const wrong = kids.map((x, i) => [x, i]).filter(([x]) => x.classList.contains("bk-d")).filter(([x, i]) => W[(i - 7) % 7] !== (x.getAttribute("aria-label") || "").slice(0, 3)).map(([x]) => x.getAttribute("aria-label"));
      const cols = getComputedStyle(document.getElementById("bkdays")).gridTemplateColumns.split(" ").length;
      return { heads, wrong, cols, wide: document.documentElement.scrollWidth - innerWidth }; });
    ok(`🔴 the days are a calendar: Sunday on the far left, Saturday on the far right, every date under its weekday (${at})`, cal.heads === "Sun,Mon,Tue,Wed,Thu,Fri,Sat" && cal.cols === 7 && cal.wrong.length === 0 && cal.wide <= 0, cal);
    await p.click(".bk-t");
    ok(`a time goes to the details with a summary of it all (${at})`, await vis("#bkf") && /Full Detail \(Van \/ Minivan\), VIP Silver \+ Stain removal \(heavy\)/.test(await p.textContent("#bksum")));
    ok(`nothing sideways on the details step (${at})`, (await wide()) <= 0, await wide());
    await p.fill("#bkvm", "Honda"); await p.fill("#bkvo", "Odyssey");
    await p.fill('input[name="ad"]', "1 Main St, Gilbert, AZ"); await p.fill('input[name="nm"]', "Sam Lee"); await p.fill('input[name="ph"]', "6025550100");
    await p.fill('.bk-q[data-q="q1"]', "Gate 1234"); await p.fill('.bk-q[data-q="q3"]', "Yes, both");
    await p.click('#bkform button[type=submit]');
    await p.waitForSelector("#bkok", { state: "visible" });
    ok(`🔴 it sends the size, the car, the plan, the add-on and the answers (${at})`, posted && posted.packageId === "full" && posted.vehicle.size === "s5" && posted.vehicle.make === "Honda" && posted.vehicle.model === "Odyssey"
      && posted.vip === "monthly" && posted.addons.join() === "st2" && posted.answers.q1 === "Gate 1234" && posted.answers.q3 === "Yes, both" && !("q2" in posted.answers), posted);
    ok(`booked: the deposit button shows and the steps are put away (${at})`, /Pay the \$187\.50 deposit/.test(await p.textContent("#bkok")) && !(await vis("#bkf")) && !(await vis("#bkpr")));
    ok(`no page errors (${at})`, errs.length === 0, errs);
    await c.close();
  }
  // A business without sizes or VIP: package first, Back from the time step, still books.
  const plain = { ...covet(), booking: { ...covet().booking, vehicle: {}, vip: {}, questions: [], depositPct: 0, addons: [] } };
  const c = await b.newContext({ viewport: { width: 390, height: 900 } }), p = await c.newPage();
  await p.route("https://covet.test/**", (rt) => new URL(rt.request().url()).pathname === "/book" ? rt.fulfill({ json: { ok: true, days } }) : rt.fulfill({ status: 200, contentType: "text/html", body: R.renderSite(plain, "book", { base: "https://covet.example" }) }));
  await p.route(/^(?!https:\/\/covet\.test)/, (rt) => rt.fulfill({ status: 404, body: "" }));
  await p.goto("https://covet.test/", { waitUntil: "load" });
  await p.click('.bk-p[data-id="int"]'); await p.waitForSelector(".bk-t");
  const st = await p.evaluate(() => ({ p: document.getElementById("bkp").hidden, d: document.getElementById("bkd").hidden, n: document.querySelectorAll(".bk-prog li:not([hidden])").length }));
  ok("without sizes or add-ons, a package goes straight to the times, three steps on the bar", st.p && !st.d && st.n === 3, st);
  await p.click("#bkd [data-back]");
  ok("and Back returns to the packages", await p.evaluate(() => !document.getElementById("bkp").hidden));
  await c.close();
  await b.close();
}

console.log(`${fail ? "✕" : "✓"} verify-booking-steps: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
