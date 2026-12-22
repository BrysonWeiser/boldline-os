// The terms a client actually signs, checked by RUNNING the contract generator.
//
// Bryson, 2026-08-26, about to send his first agreement: *"i didnt go over with sebastian
// was the $400 minimum. if i remember correctly we only discussed $50 per qualified lead."*
// He was right, and the near miss was worse than a missing paragraph.
//
// 🔴 THE THING THIS SUITE EXISTS TO STOP: A TERM IN THE CONTRACT THAT THE CLIENT WAS NEVER
// TOLD. At $50 a lead a client would need eight qualified leads in a month to reach a $400
// floor, against an expectation of two to five. So the floor, not the rate, would have been
// what he paid nearly every month, and $400 on a $500 ad budget is 80% of ad spend from a
// client who had already rejected pricing in writing for being too large a share of budget.
// A number a client meets for the first time inside a signed document is how a first client
// becomes a former client.
//
// Two real bugs were found here and both are guarded below:
//   1. A WAIVED MINIMUM WAS IMPOSSIBLE TO EXPRESS. `cl.billingMonthly || pkg.price` treats
//      zero as absent, so waiving the floor silently printed the full package price.
//   2. THE CONTRACT AND THE INVOICE DISAGREED. Billing reads `cl.billingPerLead`; the
//      contract read only the niche default table. A client could sign one rate and be
//      invoiced another.
//
// The generator is sliced out of index.html and EXECUTED, never pattern-matched, because
// what matters is the sentence on the page the client signs (KB `repo-tests`).

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const S = readFileSync(join(ROOT, "index.html"), "utf8");

// Sliced on the declarations themselves rather than line numbers, so an unrelated edit
// above cannot silently shift the window and leave this suite testing nothing.
function decl(name, endMark) {
  const start = S.indexOf(`\nconst ${name}`);
  if (start < 0) throw new Error(`could not find ${name}`);
  const end = S.indexOf(endMark, start + name.length + 10);
  if (end < 0) throw new Error(`could not find the end of ${name}`);
  return S.slice(start, end + endMark.length);
}
const DEPS = [
  'var LOGO="";',                       // an image, irrelevant to the terms
  decl("ALL_FEATURES = [", "\n];"),
  decl("PKG_FEATURES = {", "\n};"),
  decl("PER_LEAD ", "};"),
  decl("monthsLabel", "\n};"),
  // 🔴 THE REAL ONE, NOT A STUB. makeContractHTML now asks resultWords what the client is
  // billed FOR (a lead, or a sale for a shop that takes no enquiries). A harness that stubbed
  // it would be more permissive than the page and would pass while the document said the
  // wrong thing; a harness that omits it throws, which is how this was found.
  decl("resultWords = (cl)", "\n};"),
  // The terms-version resolver lives beside makeContractHTML since v6, so billing-watch can
  // share it. Lifted for real, never stubbed: a stub would decide the version on its own.
  decl("TERMS_V2_FROM", "&& off.indexOf(fid) < 0);\n}"),
  decl("makeContractHTML=", "\n};"),
].join("\n");

let make;
try { make = new Function(DEPS + "\nreturn makeContractHTML;")(); }
catch (e) { console.error(`  FAIL  could not build the contract generator: ${e.message}`); process.exit(1); }

let pass = 0, fail = 0;
const ok = (name, cond, extra) => {
  if (cond) { pass++; return; }
  fail++;
  console.error(`  FAIL  ${name}${extra ? `\n        ${extra}` : ""}`);
};

const PKG = {
  id: "g-launch", name: "Launch System", platform: "Google Ads", price: 400, setup: 750,
  leadFee: true, pricingModel: "per_lead", tier: "launch", optimizationFreq: "monthly",
};
const BASE = {
  id: "abc12345", name: "Stencil & Thread", contactName: "Sebastian Perrin",
  niche: "Custom Apparel", packageId: "g-launch", contractTermMonths: 3,
  contractStart: "Aug 27, 2026", contractEnd: "Nov 26, 2026",
  // Pinned to v8: this suite guards the founding deal exactly as Sebastian signed it (no minimum during the initial
  // term, a minimum disclosed for renewal). Since v9 (KB complete-plan) nobody has a minimum, which verify-new-pricing
  // covers; an agreement already out under these terms must keep reading this way.
  contractTermsVersion: 8,
};

// ── 1. A founding client: pays per result, no floor, no setup ─────────────────
{
  const h = make({ ...BASE, billingPerLead: 50, billingMonthly: 0, billingSetup: 0 }, PKG);
  ok("the rate that was actually agreed appears", h.includes("$50 per qualified lead"));
  ok("🔴 the floor he was never told about does NOT appear anywhere", !h.includes("$400"),
    "a client must never meet a number for the first time inside a signed document");
  ok("the waiver is named as a term, not printed as a zero", h.includes("None during the Initial Term"));
  ok("so it never reads as $0/mo", !h.includes("$0/mo"));
  ok("the setup fee reads Waived", h.includes("Waived") && !h.includes("$750"));
  ok("🔴 a month with no leads costs him nothing", h.includes("Client owes Agency nothing for that month"));
  // Disclosed UP FRONT, which is the entire difference between an introductory rate and a
  // bait and switch.
  ok("🔴 the future minimum is disclosed in the agreement he signs today",
    h.includes("From any renewal term onward a Monthly Minimum will apply"));
  ok("and renewing is explicitly his choice", h.includes("under no obligation to renew"));
  ok("nothing is billed in advance, because there is no floor to bill", h.includes("Nothing is billed in advance"));
  ok("he is billed for results already delivered", h.includes("billed in arrears"));
  // 🔴 THE PAYMENT SECTION MUST AGREE WITH THE FEE SECTION. Clause 3.2 still authorised
  // recurring charges "for the duration of this Agreement" for a Monthly Minimum that does
  // not exist on this deal. A client reading only the payment section would reasonably
  // conclude he had signed up to a monthly debit he was expressly told he had not.
  ok("🔴 the payment section does not authorise a recurring subscription",
    h.includes("THERE IS NO RECURRING SUBSCRIPTION AND NO CHARGE IS TAKEN IN ADVANCE"));
  ok("and does not describe billing a minimum in advance",
    !h.includes("Monthly Minimum is billed monthly in advance"));
  ok("a month with no leads produces no charge at all",
    h.includes("A month that produces no Qualified Leads produces no charge."));
  ok("the card on file is still authorised for what IS owed",
    h.includes("using the payment method Client places on file"));
  // 🔴 The clause that would have hurt most. The standard exit recovers the gap between the
  // standard rate and a rate DISCOUNTED IN EXCHANGE FOR THE TERM. A founding waiver is not
  // that, and applying it would bill the full minimum for every month he had paid nothing on.
  ok("🔴 there is no early-termination fee", h.includes("THERE IS NO EARLY-TERMINATION FEE AND NO RATE CLAWBACK"));
  ok("🔴 and the waived minimum can never be clawed back", !h.includes("discounted rate actually paid"));
  ok("the greater-of rule is gone, there being no floor to be greater than",
    !h.includes("THE TWO ARE NEVER CHARGED TOGETHER"));
  ok("the section is titled for what it actually is", h.includes("4. Performance Fee"));
  // 🔴 THE ROW THIS SUITE MISSED THE FIRST TIME. Section 4 was checked and the KEY COMMERCIAL
  // TERMS box above it was not, so the summary the client reads FIRST still announced
  // "Whichever is higher, never both" while the agreement beneath had been rewritten to
  // remove exactly that rule. Checking the body and not the summary is the same class of
  // mistake as the bug this whole file exists to catch.
  ok("🔴 the summary box does not announce a rule the agreement no longer contains",
    !h.includes("Whichever is higher, never both"),
    "there is no minimum for a performance fee to be higher than");
  ok("and says what actually happens instead",
    h.includes("Nothing to combine. The performance fee is the entire fee."));
  // Everything protective must survive the swap. A half-adapted agreement is what a
  // dispute turns on.
  ok("the qualified-lead definition survives", h.includes("&ldquo;Qualified Lead&rdquo;"));
  ok("so does the disputes window", h.includes("ten (10) days of the invoice date"));
  ok("and the no-results warranty", h.includes("does not warrant that any lead will become a paying customer"));
  ok("and the ad-spend firewall", h.toLowerCase().includes("never held or advanced") || h.includes("Client&rsquo;s own"));
}

// ── 1b. The agency's own details on the document ──────────────────────────────
// A contract is the most formal thing a client ever receives from BoldLine, so the address
// on it is the company one rather than a personal gmail (Bryson, 2026-08-26). It is also
// the address on the DocuSign go-live form, so the two agree.
{
  const h = make({ ...BASE, billingPerLead: 50, billingMonthly: 0, billingSetup: 0 }, PKG);
  ok("the agency is contactable on its own domain", h.includes("bryson@boldlinemedia.com"));
  ok("🔴 and never on a personal gmail", !h.includes("brysonaweiser@gmail.com"),
    "a personal address on a client agreement undercuts everything else on the page");
  ok("the legal entity is named in full", h.includes("BoldLine Media LLC"));
  ok("with its state of formation", h.includes("Arizona limited liability company"));
}

// ── 2. A standard client is untouched by any of it ────────────────────────────
{
  const h = make({ ...BASE, billingPerLead: 75 }, PKG);
  ok("a standard client still carries the monthly minimum", h.includes("$400/mo"));
  ok("and the greater-of rule", h.includes("THE TWO ARE NEVER CHARGED TOGETHER"));
  ok("and the standard section title", h.includes("4. Monthly Minimum and Performance Fee"));
  ok("and the summary box still states the greater-of rule", h.includes("Whichever is higher, never both"));
  ok("and the standard setup fee", h.includes("$750"));
  // 🔴 Checks that cancelling early COSTS something, not the exact wording. v3 replaced
  // "early-termination fee equal to one month" with the remaining months of the term, so a
  // phrase-match here reported the fee as GONE when it had only got bigger.
  ok("and a cost for cancelling early", h.includes("as liquidated damages and not as a penalty") && h.includes("Monthly Minimum"));
  ok("and a client WITH a minimum still has the advance-billing clause, which is what Stripe actually does",
    h.includes("Monthly Minimum is billed monthly in advance"));
  ok("their own agreed rate is used", h.includes("$75 per qualified lead"));
  ok("🔴 and it beats the niche default rather than the other way round", !h.includes("$50 per qualified lead"));
}

// ── 3. An explicit zero is not the same as an unset field ─────────────────────
// The two overrides are independent, and conflating them is how one waiver quietly grants
// another that was never agreed.
{
  const h = make({ ...BASE, billingPerLead: 50, billingSetup: 0 }, PKG);
  ok("waiving setup alone leaves the monthly minimum standing", h.includes("$400/mo"));
  ok("while the setup still reads Waived", h.includes("Waived") && !h.includes("$750"));
}
{
  const h = make({ ...BASE, billingPerLead: 50, billingMonthly: 0 }, PKG);
  ok("waiving the minimum alone leaves the setup fee standing", h.includes("$750"));
  ok("while the minimum reads as waived", h.includes("None during the Initial Term"));
}

// ── 4. The niche default still works when nothing is overridden ───────────────
{
  const h = make({ ...BASE, niche: "Roofing" }, PKG);
  ok("a client with no agreed rate falls back to the niche table", h.includes("$75 per qualified lead"));
}


// ── 5. The Billing card must agree with the contract ──────────────────────────
// 🔴 THE SAME FALSY BUG LIVED IN TWO PLACES. The card Bryson reads would have shown $400 to
// a founding client whose signed agreement said the minimum was waived. Two surfaces
// disagreeing about what someone owes is the failure this whole file exists to prevent, so
// the shape of that read is pinned rather than left to a future edit.
{
  const at = S.indexOf("function BillingCard");
  // Comments in this component explain the very rule being checked, so a prose mention
  // would satisfy a regex that the code did not (KB `repo-tests`, the comment trap).
  const card = S.slice(at, at + 4000).split("\n").filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l)).join("\n");
  // Since v9 (KB complete-plan) the card asks `minimumOf`, the one helper the agreement also asks, and THAT is where
  // the null check has to live.
  const minOf = S.slice(S.indexOf("function minimumOf("), S.indexOf("function rollingTerm("));
  ok("the billing card reads the minimum with a null check, not a falsy one",
    /const minimum=minimumOf\(client,pkg\)/.test(card) && /v !== null && v !== undefined && String\(v\)\.trim\(\) !== ""/.test(minOf) && !/billingMonthly \|\|/.test(minOf),
    "`||` treats a waived $0 minimum as unset and shows the package price instead");
  ok("🔴 and no longer uses the falsy form", !/client\.billingMonthly\|\|\(pkg/.test(card));
  ok("the setup fee beside it still uses a null check too",
    /const setup=agreedSetupOf\(client, pkg\);/.test(card) && /v !== null && v !== undefined && String\(v\)\.trim\(\) !== ""/.test(S.slice(S.indexOf("function agreedSetupOf("), S.indexOf("function agreedSetupOf(") + 400)));
}


// ── 6. The Billing card must be able to EXPRESS these terms ───────────────────
// 🔴 THE ORDERING BUG BRYSON HIT. The per-qualified-lead rate is a CONTRACT TERM, printed
// in the agreement the client signs. It was only editable once Stripe billing was active,
// which happens after signing, so the one number defining what the client agreed to was
// unreachable at the moment it had to be set. And a $0 monthly was refused outright with
// "Stripe requires a recurring amount" — true of a SUBSCRIPTION, but results-only pricing
// creates no subscription at all, so that constraint belonged on the Stripe button.
{
  const at = S.indexOf("function BillingCard");
  const card = S.slice(at, S.indexOf("function ", at + 20) > 0 ? S.indexOf("\nfunction ", at + 20) : at + 20000)
    .split("\n").filter((l) => !/^\s*(\/\/|\*|\/\*|\{\/\*)/.test(l)).join("\n");

  ok("🔴 the per-lead rate can be set before billing is ever live",
    /adjPerLead/.test(card) && /Per Qualified \{client\.billingResultKind==="sale"\?"Sale":"Lead"\}/.test(card),
    "it is a contract term, so it must be settable before the contract is generated");
  // 🔴 AND SO MUST EVERYTHING ELSE THE AGREEMENT PRINTS ABOUT THE FEE. Bryson, 2026-09-17, on
  // Air Suds' finished contract: *"the contract didnt update with the way hes going to be
  // billed. it still says 15% of monthly ad spend"*. The Billing for switch, the sentence saying
  // which purchases count, and the rate were all inside the `managed` branch, which means behind
  // Stripe, which happens AFTER signing. The order was impossible: send the contract, then get
  // the ability to make the contract correct. A store client would have been sent the package
  // default no matter what had been agreed on the call.
  //
  // Proven by POSITION rather than by reading a label: anything rendered before `{managed&&<>`
  // begins cannot be inside it. `contractGaps` sends him here by name, so the control has to
  // exist when he arrives.
  {
    const gate = card.indexOf("{managed&&<>");
    ok("the Stripe-gated section is still there to be outside of", gate > 0, String(gate));
    for (const [what, needle] of [
      ["the Billing for switch", "billingResultKind:k"],
      ["the sentence saying which purchases count", "billingSaleDefinition:v"],
      ["the rate editor", "setRateInput(String(perLeadRate))"],
    ]) {
      const at = card.indexOf(needle);
      ok(`🔴 ${what} is reachable before billing is set up`, at > 0 && at < gate,
        at < 0 ? "not found at all" : `it sits inside the Stripe-gated block (${at} > ${gate})`);
    }
    // 🔴 POSITION IS NOT ENOUGH, AND A MUTATION PROVED IT. Putting the section back behind
    // Stripe by changing its own condition to `managed&&(` left it sitting before the other
    // gated block, so every check above still passed while the control was invisible again.
    // The CONDITION the section renders under is the thing that decides whether it is reachable.
    {
      const head = card.indexOf(">What you bill for<");
      ok("the billing-basis section is there to be checked", head > 0, String(head));
      const gateExpr = card.slice(Math.max(0, head - 400), head);
      const opens = [...gateExpr.matchAll(/\{([A-Za-z0-9_.!&|="'? ]{1,60})&&\(/g)].map((m) => m[1]);
      const own = opens.length ? opens[opens.length - 1] : "";
      ok("🔴 it does not render behind the Stripe gate", !!own && !/managed|status===|stripeCustomerId/.test(own),
        `it renders under \`${own}\`, which is exactly the ordering bug: the contract cannot be `
        + "made correct until after it has been signed");
    }

    // The lead queue genuinely does need a customer in Stripe, so it stays behind the gate.
    const queue = card.indexOf("unbilledLeads.length===0");
    ok("but approving leads onto an invoice still waits for Stripe", queue > gate,
      "nothing can be invoiced to a customer that does not exist yet");
  }
  ok("and the editor saves it onto the client", /billingPerLead:rate/.test(card));
  ok("opening the editor pre-fills the rate already agreed", /setAdjPerLead\(perLeadRate>0/.test(card));

  ok("🔴 a zero monthly is no longer refused outright",
    !/Monthly fee must be greater than zero/.test(card),
    "that message blocked every results-only client");
  ok("it is refused only when there is no per-lead rate either, which bills nothing ever",
    /!\(noMinimumTerms\(client\)\?planFee>0:m>0\)&&!\(effRate>0\)/.test(card));
  ok("the Stripe constraint sits on the Stripe button instead", /monthly>0\s*\n?\s*\?\s*<button onClick=\{setupBilling\}/.test(card));
  // 🔴 UPDATED 2026-08-27. This used to assert the card EXPLAINED that nothing could
  // happen ("no subscription to create"), which was an accurate description of a dead end:
  // the client could not be charged at all. Explaining a hole is not the same as not having
  // one. The right behaviour is a card saved with no subscription behind it, and each
  // approved batch of leads invoiced to it. Covered fully in `verify-results-only-billing`.
  ok("🔴 a results-only client can actually be set up to pay",
    /Save a Card on File/.test(card) && /callBilling\("save-card"/.test(card),
    "with no monthly minimum there is nothing to subscribe to, so a card is saved directly");
  ok("and the dead-end copy that replaced a working button is gone",
    !/no subscription to create/.test(card));

  ok("🔴 the card no longer calls it a management fee",
    !/management fee/i.test(card),
    "that model was rejected in writing by the first client and replaced on 2026-08-18");
  // 🔴 THE RATE IS SHOWN, IN THIS CLIENT'S OWN WORD. The card used to say "lead" everywhere
  // regardless, so the screen where the fee is set disagreed with the agreement it prints
  // (Bryson, 2026-09-17: *"make sure everything has the correct terminology"*). It now takes its
  // vocabulary from `resultWords`, the same helper the contract asks, so the two cannot drift.
  ok("it shows the rate beside the minimum", /\/qualified \{itNoun\}/.test(card));
  ok("🔴 and the card's wording comes from the contract's own vocabulary",
    /const W = resultWords\(client\);/.test(card) && /const itNoun = W\.itNoun/.test(card),
    "a second vocabulary in the OS is a second thing to forget when the switch is flipped");
  ok("🔴 and no client-facing line in it hardcodes lead any more",
    !/qualified leads? (is|are|show|they|delivered)/.test(card) && !/Approve some leads first/.test(card),
    "these are the lines a client billed per sale would have read as wrong");
  ok("and says plainly when there is no minimum", /No monthly minimum/.test(card));
}


// ── 7. 🔴 THE PORTAL RENDERS ITS OWN COPY, AND IT HAD DRIFTED ─────────────────
// The client portal builds the contract from netlify/lib/contract-shared.cjs, a second
// implementation of the same document. Every founding-terms change landed in index.html
// and NONE of them landed there, so the client would have signed a PDF saying "no monthly
// minimum, no early-termination fee" and then read a portal contract saying $400/mo,
// greater-of, billed in advance, with a rate clawback on exit. Two documents, same client,
// different terms.
//
// So this compares the OUTPUT of both, not the source. Comparing source would pass on two
// files that merely look similar; only the rendered text is what anyone signs or reads.
{
  const portal = await import("../netlify/lib/contract-shared.cjs");
  const mkPortal = portal.makeContractHTML || (portal.default && portal.default.makeContractHTML);
  ok("the portal exports the contract renderer", typeof mkPortal === "function");

  if (typeof mkPortal === "function") {
    const CASES = [
      ["a founding client", { ...BASE, billingPerLead: 50, billingMonthly: 0, billingSetup: 0 }],
      ["a standard client", { ...BASE, billingPerLead: 75 }],
      ["setup waived only", { ...BASE, billingPerLead: 50, billingSetup: 0 }],
      ["minimum waived only", { ...BASE, billingPerLead: 50, billingMonthly: 0 }],
      ["a niche-default client", { ...BASE, niche: "Roofing" }],
      // 🔴 A PER-SALE CLIENT, because every case above is a lead client and the two copies both
      // call `resultWords` — so a drift on the SALE side renders identically in all of them and
      // the comparison passes while the copies disagree. Proved by mutating the OS copy's
      // `resultWords(cl)` to `resultWords({})`: nothing failed until this row existed. Same trap
      // as the logo branch in verify-lead-handoff, and the same lesson: a mutation that does not
      // reach the output is indistinguishable from a guard that works.
      ["a client billed per sale", { ...BASE, billingPerLead: 25, billingResultKind: "sale",
        billingSaleDefinition: "a new monthly subscription, or a single order of 25 bottles or more" }],
    ];
    for (const [label, cl] of CASES) {
      // The OS copy has LOGO in scope and the portal takes it as an argument; both are
      // stubbed empty so the comparison is about the WORDS, not the image.
      const a = make(cl, PKG);
      const b = mkPortal(cl, PKG, "");
      ok(`🔴 both copies render an identical contract for ${label}`, a === b,
        a === b ? "" : `they differ by ${Math.abs(a.length - b.length)} characters. ` +
          `A client signs one and reads the other in their portal.`);
    }
    // And spot-check that the portal specifically carries the terms that matter most,
    // so a future "make them equal" that equalises them WRONGLY still fails.
    const f = mkPortal({ ...BASE, billingPerLead: 50, billingMonthly: 0, billingSetup: 0 }, PKG, "");
    ok("the portal shows no monthly minimum", f.includes("None during the Initial Term"));
    ok("the portal shows the agreed rate", f.includes("$50 per qualified lead"));
    ok("🔴 the portal never shows the floor he was not told about", !f.includes("$400"));
    ok("the portal carries the no-clawback promise", f.includes("THERE IS NO EARLY-TERMINATION FEE"));
    ok("and the company email", f.includes("bryson@boldlinemedia.com"));
  }
}

console.log(`verify-founding-terms: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
