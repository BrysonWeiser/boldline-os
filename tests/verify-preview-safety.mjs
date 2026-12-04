// 🔴 A PREVIEW MUST NEVER CHANGE ANYTHING REAL.
//
// Bryson, 2026-09-01, after finding that the landing page preview navigated to the OS:
// *"make sure to always check that things like that dont happen with future clients or
// anything we build."* So this is the enforcement, not a note. The rule it enforces:
//
//   Anything the OS renders into an iframe so Bryson can LOOK at it must be incapable of
//   writing to a client's record, sending to a real person, spending money, or navigating
//   the OS away from itself.
//
// That rule is easy to agree with and easy to break, because every one of these previews is
// built by handing a REAL client object, carrying REAL access tokens, to the same renderer
// that serves the real thing. Same origin, same token, same code. The only thing standing
// between "looking at it" and "doing it" is a guard somebody remembered to add.
//
// Two live bugs of exactly this shape were found in one sitting:
//
//   1. The landing page preview navigated the frame to the OS on its main button, because a
//      bare `href="#lead-form"` inside an `iframe srcdoc` resolves against the PARENT
//      document. It also carried the real leadToken and would have posted a phantom lead.
//   2. 🔴 THE CLIENT PORTAL PREVIEW ACTUALLY FIRED. Pressing Approve or Request Changes in
//      the preview sent a real POST with the client's real portal token and recorded a
//      decision the client never made. Confirmed in a headless browser, not inferred.
//
// 🔴 THE MANIFEST BELOW IS THE POINT OF THIS FILE. Every `srcDoc` embed in the OS must be
// listed with what makes it safe. A new preview added without an entry FAILS THIS SUITE,
// which forces the question to be asked once rather than discovered by a client.

import { osShowsServedPortal } from "./helpers/portal-script.mjs";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const UI = readFileSync(join(ROOT, "index.html"), "utf8");

let pass = 0, fail = 0;
const ok = (name, cond, extra) => {
  if (cond) { pass++; return; }
  fail++;
  console.error(`  FAIL  ${name}${extra ? `\n        ${extra}` : ""}`);
};

// ── Every embed the OS renders, and why each one cannot do harm ──────────────
// Adding a preview means adding a row here. That is the whole mechanism.
const MANIFEST = {
  // Also covers BoldLine's own audience pages (2026-09-15): `AudiencePagesCard` renders them
  // through this SAME embed, handing it the account with `landingPage` swapped, so it carries
  // the same real leadToken and rides the same guard. That is a reason to keep using this
  // component rather than a second preview, and a reason to re-read this row if anyone ever
  // gives audience pages their own.
  "Landing Page Preview": "carries the real leadToken; guarded by an about: check before the intake fetch",
  // The same page, filling the screen (Bryson, 2026-12-03, "open up the landing page full screen as if I just came from
  // the ad"). Deliberately a srcdoc overlay, NOT a new tab: a tab would get the OS's address and the form would post a
  // real lead; srcdoc keeps location at about:srcdoc so the same guard holds. KB landing-full-screen.
  "Landing page, full screen": "same html as Landing Page Preview, in a srcdoc frame (about:srcdoc), so the about: guard stops the intake fetch and the pixels",
  "Client Portal": "carries the real portalToken; guarded by BL_PREVIEW blocking every non-GET request",
  "Service Agreement": "inert document, no fetch / form / onclick / external links",
  "Contract": "inert document, no fetch / form / onclick / external links",
  "Email preview": "sandboxed with no allow-scripts, so nothing in it can run",
  // Added 2026-09-16 with the signed-contract viewer. Same inert document as "Contract"; it
  // exists separately because it is now labelled as TODAY'S TERMS rather than as the
  // agreement, and is folded away behind a toggle so it can never be mistaken for the
  // document the client signed.
  "Current terms": "inert document, no fetch / form / onclick / external links",
  // 🔴 THE ONLY EMBED IN THE OS THAT IS NOT `srcDoc`. It loads the stored signed PDF over a
  // short-lived Supabase signed URL, which is a different origin holding a read-only file. It
  // cannot reach the OS, and the URL it is given expires within the hour. What makes it safe
  // is what is NOT there: no allow-forms, no allow-same-origin, no token of ours in the page.
  "Signed agreement": "a cross-origin, read-only PDF on an expiring signed URL; nothing of ours is in it",
  // Added 2026-10-06 with the website builder. Carries the client's REAL leadToken in its contact
  // form, so three locks: no allow-same-origin on the frame, an about: check before the form's
  // fetch, and every link intercepted in the preview (it only asks the OS to switch tabs).
  "Website preview": "sandbox allow-scripts only; form refuses to send from about:; links intercepted to postMessage",
  "Website agreement preview": "sandbox=\"\" (no scripts, no forms, no navigation); a static document with nothing to click",
  // Added 2026-11-05: the in-OS demo viewer (Bryson: "a way to exit out of them in the os"). A URL frame onto the
  // DEMO HOST (the client-websites site), so a different origin from the OS. Sandboxed with scripts and popups only:
  // no allow-same-origin, no allow-forms, no top navigation, so it can neither read the OS nor move it. The demo page
  // itself sends nothing (DEMO_GUARD_JS) and never counts a view from inside a frame (demoOpenJS).
  "Demo website": "a cross-origin demo on the demo host; sandbox allow-scripts + popups only (no same-origin, forms or top navigation)",
};

// 🔴 NOT IN THE MANIFEST, AND DELIBERATELY SO: saved landing pages (2026-09-04). They are the
// sharpest preview-safety case in the codebase, because an archived page carries the client's
// REAL lead token and lands in a PUBLIC bucket, so a tap on its form would create a real lead
// from a page nobody is running. They are absent here because they are not `srcDoc` embeds:
// they are neutralised at the moment they are WRITTEN (every script, the form action, the
// token and every href) and opened in a new tab rather than inside the OS. Guarded by
// tests/verify-page-archive.mjs. If an archive is ever shown in an iframe instead, it belongs
// in the manifest above.

// 🔴 ALSO NOT IN THE MANIFEST: the marketing site's TEST COPY (2026-10-06), Netlify's branch address
// for the dev branch, where Bryson looks at a site change before it goes live. It is a whole separate
// address, not an OS embed, so it has its own guard (every POST, beacon and form is stopped on any
// "name--site.netlify.app" address) and its own suite, tests/verify-site-test-copy.mjs, which RUNS it.

// 🔴 ALSO NOT IN THE MANIFEST: the SAMPLE WEBSITES on the marketing site (2026-10-07), boldlinemedia.com/
// examples/<design>/. They are pages, not OS embeds, and show a made-up business rendered by the real site
// builder, whose contact form posts to /lead (forwarded to the OS lead intake). Their own guard stops every
// send, and tests/verify-sample-sites.mjs RUNS it in a browser and watches the network.

// ── 1. 🔴 NO UNREVIEWED PREVIEWS ─────────────────────────────────────────────
{
  // Pull the title off every iframe that is handed rendered HTML.
  const embeds = [];
  // 🔴 FitFrame (2026-10-09) is a frame that shrinks a document to fit a phone. Its one inner <iframe> takes its title
  // and content from whoever uses it, so the scan reads each <FitFrame ...> use as the embed instead.
  const fa = UI.indexOf("function FitFrame("), fb = fa < 0 ? -1 : UI.indexOf("\n}\n", fa);
  const UIs = fa < 0 ? UI : UI.slice(0, fa) + UI.slice(fb);
  for (const f of UI.matchAll(/<FitFrame\b[^>]*>/g)) {
    const t = /title="([^"]+)"/.exec(f[0]);
    embeds.push({ title: t ? t[1] : "(untitled)", tag: f[0] });
  }
  const re = /<iframe\b[^>]*src[Dd]oc[^>]*>/g;
  let m;
  while ((m = re.exec(UIs))) {
    const tag = m[0];
    const t = /title="([^"]+)"/.exec(tag);
    embeds.push({ title: t ? t[1] : "(untitled)", tag });
  }
  // 🔴 AND THE ONES THAT ARE NOT `srcDoc`. The scan above looks only for embeds handed
  // rendered HTML, which was every embed in the OS until the signed-contract viewer arrived
  // and pointed an iframe at a URL instead. An embed is an embed: if the OS puts something in
  // a frame, the question of what stops it doing harm has to be answered for it too.
  // 🔴 `src={...}` ONLY, which is the OS rendering a frame inside itself. A first pass matched
  // every `src=` and swept in the saved-page viewer, whose iframe is written into a STRING for
  // a document that opens in its own tab — already out of scope for the reason set out below
  // the manifest, and carrying a runtime title this file could never match anyway.
  for (const m2 of UIs.matchAll(/<iframe\b(?![^>]*src[Dd]oc)[^>]*\ssrc=\{[^>]*>/g)) {
    const t = /title="([^"]+)"/.exec(m2[0]);
    embeds.push({ title: t ? t[1] : "(untitled)", tag: m2[0] });
  }
  // The contract embed is built by string concatenation rather than JSX, so it is matched
  // separately; without this the suite would silently cover one fewer preview than it claims.
  for (const t of (UI.match(/srcdoc="'\+[a-zA-Z]+/g) || [])) {
    const line = UI.slice(UI.indexOf(t) - 400, UI.indexOf(t) + 200);
    const title = /title="([^"]+)"/.exec(line);
    if (title && !embeds.some((e) => e.title === title[1])) embeds.push({ title: title[1], tag: line });
  }

  ok("the OS still renders previews at all", embeds.length >= 4, `found ${embeds.length}`);
  ok("🔴 FitFrame passes on the sandbox it is given and adds no permissions of its own", fa > 0 && /\{\.\.\.\(sandbox\?\{sandbox\}:\{\}\)\}/.test(UI.slice(fa, fb)) && !/allow-/.test(UI.slice(fa, fb)));
  for (const e of embeds) {
    ok(`🔴 the "${e.title}" preview is accounted for`, !!MANIFEST[e.title],
      "a new preview was added without deciding what stops it changing real data. Add it to "
      + "MANIFEST in this file, with a real guard, and add an assertion for that guard below.");
  }
  {
    const tag = (UI.match(/<iframe title="Demo website"[^>]*>/) || [""])[0];
    const sb = (tag.match(/sandbox="([^"]*)"/) || [, null])[1];
    ok("🔴 the demo viewer is sandboxed with scripts and popups only (never same-origin, forms or top navigation)",
      sb === "allow-scripts allow-popups allow-popups-to-escape-sandbox", sb);
    ok("🔴 the demo viewer only ever shows the demo host, with ?me=1", /src=\{own\}/.test(tag) && /const own=demoOwnUrl\(v\.url\);/.test(UI)
      && /const DEMO_ORIGIN_OS="https:\/\/boldline-sites\.netlify\.app";/.test(UI));
  }
  ok("🔴 every untitled embed is rejected", !embeds.some((e) => e.title === "(untitled)"),
    "an embed with no title cannot be reasoned about or matched to the manifest");
}

// ── 1a. 🔴 THE WEBSITE PREVIEW (2026-10-06) ─────────────────────────────────
{
  const SITE = readFileSync(join(ROOT, "netlify/lib/site-render.mjs"), "utf8");
  const tag = (UI.match(/<iframe title="Website preview"[^>]*>/) || [""])[0];
  ok("🔴 the website preview frame is sandboxed to scripts only (no same-origin, no forms, no top navigation)",
    /sandbox="allow-scripts"/.test(tag) && !/allow-(same-origin|forms|top-navigation|popups)/.test(tag), tag);
  const form = SITE.slice(SITE.indexOf("function formScript"), SITE.indexOf("// ── Page pieces"));
  ok("🔴 the website's form checks for a preview BEFORE it sends", form.indexOf("if(PREVIEW){done();return;}") > 0
    && form.indexOf("if(PREVIEW){done();return;}") < form.indexOf("fetch('/lead"), "a preview must never create a real lead");
  ok("🔴 in a preview every link is intercepted and only asks the OS to switch tabs",
    /if\(PREVIEW\)\{e\.preventDefault\(\);if\(pg&&window\.parent\)/.test(SITE));
  ok("PREVIEW is the about: test the landing page already proves", /var PREVIEW=String\(location\.href\)\.indexOf\('about:'\)===0;/.test(SITE));
}
{
  const tag = (UI.match(/<iframe title="Website agreement preview"[^>]*>/) || [""])[0];
  ok("🔴 the website agreement preview runs nothing at all (empty sandbox)", /sandbox=""/.test(tag) && !/allow-/.test(tag), tag);
}

// ── 1b. 🔴 THE SIGNED CONTRACT VIEWER ────────────────────────────────────────
// Added 2026-09-16 so the OS shows the document a client actually signed rather than a
// re-render of today's terms. Two embeds came with it and each needs its own answer.
{
  const card = UI.slice(UI.indexOf("function SignedContractCard"), UI.indexOf("function ContractTabContent"));
  ok("the signed-contract card exists to be checked", card.length > 500, `${card.length} chars`);

  // 🔴 NOTHING OF OURS IS INSIDE THAT FRAME. It points at a Supabase signed URL, a different
  // origin serving a read-only file. Giving it allow-same-origin would hand a PDF viewer the
  // OS's own origin, and allow-forms would let a crafted document post somewhere.
  ok("🔴 the signed PDF frame is not granted same-origin or forms",
    !/title="Signed agreement"[^>]*sandbox="[^"]*allow-(same-origin|forms)/.test(card),
    "a frame on an expiring external URL must not be handed the OS's origin");

  // 🔴 THE LINK IS FETCHED, NEVER STORED. A viewing URL that outlived the page would be a
  // readable contract sitting in a record, which is the opposite of keeping it private.
  ok("🔴 the viewing link is never written back to the client record",
    !/onUpdate\s*&&\s*onUpdate\([^)]*signedContract/.test(card) && !/signedContractUrl/.test(UI),
    "a stored viewing link is a contract anyone holding the record can read");

  // 🔴 THE RE-RENDER IS NEVER THE HEADLINE ONCE SOMETHING IS SIGNED. This is the actual ask:
  // the OS must not present today's terms as the agreement.
  ok("🔴 the re-render is labelled as today's terms, not as the agreement",
    /Today&rsquo;s terms, rebuilt from this record/.test(card)
    && /This is not the signed agreement/.test(card),
    "an unlabelled re-render beside a signed contract is the bug this card was built to end");
  ok("🔴 and it is folded away rather than shown by default",
    /const \[showTerms,setShowTerms\]=useState\(false\)/.test(card),
    "shown open, it reads as the contract again");

  // The three states, and that the middle one speaks up.
  ok("a signed contract with no stored copy says so plainly",
    /Signed Copy Not Here Yet/.test(card) && /has not fetched the signed document/.test(card),
    "silence here means the OS quietly falls back to the re-render");
  // 🔴 THE RULE EXISTS TWICE, WHICH IS THE STANDING TRAP IN THIS CODEBASE. `contractView` is
  // in the shared module the server uses and mirrored in the browser bundle, because the OS
  // is one static file that cannot import it. Whitespace is stripped rather than normalised,
  // so the two are compared on what they DO and a reformat of either does not fail this.
  ok("🔴 the rule lives in one place and both copies agree", (() => {
    const lib = readFileSync(join(ROOT, "netlify/lib/docusign-archive.mjs"), "utf8");
    const bare = (t) => t.replace(/\s+/g, "");
    const shape = 'if(c.signedContractPath)return"signed";if(c.contractSigned)return"pending";return"draft";';
    return bare(lib).includes(shape) && bare(UI).includes(shape);
  })(), "the OS and the server disagree about which document is the agreement");
}

// ── 2. The landing page: cannot post, cannot navigate away ───────────────────
{
  const { renderLandingPage } = await import("../netlify/functions/landing.mjs");
  const page = renderLandingPage({
    name: "Stencil & Thread", landingSlug: "s", leadToken: "REAL-TOKEN",
    campaignSetup: { serviceArea: "Eugene, OR" },
    landingPage: { headline: "Shirts", subheadline: "Fast", ctaText: "Get a quote", published: true },
  });

  // 🔴 The send moved to `/lead` on 2026-09-15 so a page still reaches the intake when it is
  // served from another domain (KB `landing-pages-per-audience`). Both halves are required to
  // be present before their order is judged: a missing guard indexes to -1, which compares as
  // "before" everything and would have passed this on a page carrying no guard whatsoever.
  {
    const g = page.indexOf("indexOf('about:')===0");
    const f = page.indexOf("fetch('/lead?token=");
    ok("the preview guard and the send are both on the page", g >= 0 && f >= 0, `guard ${g}, send ${f}`);
    ok("🔴 a submit from a preview cannot reach the intake", g >= 0 && f >= 0 && g < f,
      "the guard has to sit BEFORE the send, or it is not a guard");
  }
  ok("🔴 and its own buttons cannot navigate the frame to the OS",
    /querySelectorAll\('a\[href\^="#"\]'\)/.test(page) && /preventDefault\(\)/.test(page),
    "a bare fragment href resolves against the PARENT document inside an iframe srcdoc");
}

// ── 3. 🔴 THE PORTAL: the one that was actually firing ───────────────────────
// 🔴 ONE PAGE SINCE 2026-10-07. The OS used to carry its own copy of the portal, and this
// section checked both copies carried the guard. Now the OS preview fetches the REAL page and
// places it with srcdoc (PortalPreview), so the guard below is the one that runs in the OS
// too, PROVIDED two things stay true, both pinned at the end of this section: the frame is
// filled with srcdoc (so its address is about:srcdoc and the guard arms), and loading the
// page is a read that writes nothing.
{
  const { _internal } = await import("../netlify/functions/portal.mjs");
  const pkg = { id: "g-launch", name: "Launch System", platform: "Google Ads", price: 400, setup: 750, tier: "launch" };
  const client = {
    name: "Stencil & Thread", contactName: "Sebastian", packageId: "g-launch",
    portalToken: "REAL-CLIENT-TOKEN", leadsLog: [], commLog: [],
    approvals: [{ id: "a1", kind: "landing_page", title: "Page", body: "b", status: "pending", createdAt: "2026-09-01T00:00:00Z" }],
  };
  const served = _internal.makePortalHTML(client, pkg);

  // 🔴 THE DETECTION ITSELF, not just the branch it guards. A first pass asserted only that
  // the pieces were present, and setting BL_PREVIEW=false still passed: a guard that is never
  // armed reads identically to one that works. Pin the expression.
  const ARMED = /BL_PREVIEW=String\(location\.href\)\.indexOf\('about:'\)===0/;

  for (const [label, html] of [["served portal", served]]) {
    ok(`🔴 ${label} actually detects a preview, rather than defining the flag`, ARMED.test(html),
      "BL_PREVIEW=false leaves every string in this suite intact while disarming the guard "
      + "completely, which is the exact shape of a mutation that got through once");
    ok(`🔴 ${label} blocks every state-changing request in a preview`,
      /BL_PREVIEW/.test(html) && /if\(m==='GET'\|\|m==='HEAD'\)return _blFetch/.test(html)
        && /Promise\.reject\(new Error\('preview'\)\)/.test(html),
      "pressing Approve in the preview sent a real POST carrying the client's real portal "
      + "token and recorded a decision the client never made");
    ok(`${label} still allows reads, so the preview renders`, /m==='GET'\|\|m==='HEAD'/.test(html),
      "blocking everything would make the preview useless, which gets the guard removed later");
    ok(`${label} says out loud that it is a preview`, /Preview only\. Buttons here do nothing\./.test(html),
      "a button that silently does nothing reads as broken, and broken previews get 'fixed' "
      + "by deleting the guard");
    ok(`${label} suppresses the failure alert`, /window\.alert=function\(\)\{\}/.test(html));
    ok(`${label} answers no to any confirm`, /window\.confirm=function\(\)\{return false;\}/.test(html),
      "deleting a client's uploaded file asks for confirmation first, so this stops it earlier");
  }

  // 🔴 THE OS PREVIEW IS THIS PAGE, PLACED WITH SRCDOC. If someone "simplifies" it to
  // src="/portal?token=...", the frame's address becomes a real https URL, BL_PREVIEW reads
  // false, and every Approve and Save in the OS preview writes to the client's live record.
  ok("🔴 the OS preview shows the served portal rather than a copy", osShowsServedPortal(UI));
  {
    const a = UI.indexOf("function PortalPreview(");
    const comp = a < 0 ? "" : UI.slice(a, UI.indexOf("\n}\n", a));
    ok("🔴 and fills its frame with srcdoc, which is what arms the guard",
      /<iframe srcDoc=\{html\}/.test(comp) && !/<iframe[^>]*\ssrc=/.test(comp),
      "a src= frame has a real address, so BL_PREVIEW reads false and the buttons go live");
  }
  // 🔴 AND LOADING IT CHANGES NOTHING. The preview now makes a real request on every view, so
  // the page-load path of the portal must stay a pure read: no write, no alert, no email.
  {
    const PSRC = readFileSync(join(ROOT, "netlify/functions/portal.mjs"), "utf8");
    const a = PSRC.indexOf('if (event.httpMethod !== "GET")');
    const getPath = a < 0 ? "" : PSRC.slice(a, PSRC.indexOf("export default", a));
    ok("the portal's page-load path was found", getPath.length > 200);
    ok("🔴 opening the portal writes nothing, so viewing it from the OS cannot change the record",
      getPath.length > 200 && !/\.(update|insert|upsert|delete)\(/.test(getPath) && !/dispatchAlert|sendEmail|notify/i.test(getPath),
      "the OS preview loads this page every time Bryson opens a client");
    // 2026-10-21: the page load also LOOKS at Google and Meta (has the client accepted our access yet?). That look
    // lives in ad-link.mjs, out of sight of the check above, so it is pinned here: read only, and the one job that
    // saves what it finds is ad-access-watch, which no preview can reach.
    const AL = readFileSync(join(ROOT, "netlify/lib/ad-link.mjs"), "utf8");
    const oa = AL.indexOf("export async function observeAccess(");
    const obs = oa < 0 ? "" : AL.slice(oa, AL.indexOf("\n}\n", oa));
    ok("🔴 the portal's 'have they accepted yet' look is called on page load, and writes and tells nobody",
      /observeAccess\(cl, liveAccessApi\(\)/.test(getPath) && obs.length > 200
        && !/\.(update|insert|upsert|delete)\(|dispatchAlert|sendEmail|notify|linkClientAccount/i.test(obs),
      "a look that saved or alerted would fire every time Bryson previews a client");
  }

  // The token is genuinely present, which is what makes the guard load-bearing rather than
  // theoretical. An assertion the data cannot violate is not a test.
  ok("🔴 the preview really does carry the client's live token",
    served.includes("REAL-CLIENT-TOKEN"),
    "if it did not, this whole suite would be guarding nothing");
}

// ── 4. The contract: inert by construction ───────────────────────────────────
{
  const shared = readFileSync(join(ROOT, "netlify/lib/contract-shared.cjs"), "utf8");
  for (const [what, pattern] of [["fetch", /fetch\(/], ["a form", /<form/], ["an onclick", /onclick/]]) {
    ok(`the contract document contains no ${what}`, !pattern.test(shared),
      "the contract preview is deliberately unsandboxed, which is only safe while the "
      + "document itself can do nothing");
  }
}

// ── 5. The email preview: nothing in it may run ──────────────────────────────
{
  ok("🔴 the email preview is sandboxed with no allow-scripts",
    /title="Email preview" srcDoc=\{open\.html\} sandbox=""/.test(UI),
    "email bodies are assembled from client data and rendered same-origin with the OS; "
    + "scripts have no business running there");
}

console.log(`verify-preview-safety: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
