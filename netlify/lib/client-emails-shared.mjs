// Branded, DARK-THEME client lifecycle emails for BoldLine Media.
//
// One shared "shell" (logo header + dark card + footer, table-based + inline
// styles so it survives email clients) wraps a set of per-stage templates
// (welcome, onboarding, invoice, receipt, past-due, renewal, thank-you…).
// Each template takes a `ctx` of client-specific values and returns
// {subject, preheader, bodyHtml}; renderClientEmail() wraps that in the shell.
//
// Rendered + sent from the OS "Emails" tab (netlify/functions/client-email.mjs).
// Sending reuses the existing Resend sender (report-shared.sendEmail), which
// already delivers client reports — so these send today, no new config.

import { GOLD, escapeHTML } from "./report-shared.mjs";
import { EMAIL_SANS, EMAIL_DARK, brandHeaderRow, emailH1 } from "./email-brand.mjs";
import { emailButton } from "./email-button.mjs";

const DARK = EMAIL_DARK;
const SITE = "https://boldlinemedia.com"; // last-resort fallback so a button link is never empty
// Where the review request points. The reviews section on the marketing site, which is
// collect-then-approve: nothing appears publicly until Bryson approves it.
const REVIEW_URL = `${SITE}#reviews`;
// One look for every BoldLine email (./email-brand.mjs). The serif headings were retired 2026-10-07.
const SANS = EMAIL_SANS;

// The footer every website email carries, and every email to a website-only client: the default one
// says "Google & Meta ads, managed for you", which is not what they bought.
const WEB_FOOTER = "BoldLine Media. Websites built and looked after for you.";
const money = (n) => "$" + Number(n || 0).toLocaleString();
const firstName = (name) => { const f = String(name || "").trim().split(/\s+/)[0]; return f || "there"; };

// ── 🔴 WHAT THIS CLIENT'S ADVERTISING ACTUALLY PRODUCES ──────────────────────
//
// Bryson, 2026-09-17: *"can we make sure that the branded emails match what would be needed
// for constantine ... ex. the lead milestone doesnt work or make sense because he isnt
// getting leads its e-commerce"*.
//
// An earlier note here argued these templates could go on saying "leads" because they meant
// interest in general rather than the unit on an invoice. That was wrong twice over:
//
//   1. A store client's visitors never become leads AT ALL. They land on the page, click
//      through to the shop and buy. Nothing is ever handed to the client as an enquiry, so
//      "the leads start coming in" describes something that will never happen to them, and
//      "see your leads" points at a screen that will always be empty.
//   2. The milestone's safeguard had already expired. That note relied on the email being
//      unable to fire for a shop client because it counts rows in `leadsLog` and a shop
//      client has none. The sales recorder built the day before writes recorded sales as
//      rows in `leadsLog`. So the celebration can now fire for a store client, and would
//      have congratulated Air Suds on "40 leads delivered" for 40 orders.
//
// `resultKind` is `billingResultKind`, the same one field the agreement, the invoice, the
// portal and the OS billing card read, so all five say the same word.
//
// 🔴 A THIRD KIND: A WEBSITE-ONLY CLIENT (Bryson, 2026-10-06: "make sure the website only clients get
// the automated emails just like ad clients do and make sure they are tailored to the website
// clients"). Their enquiries come from their own website's form, so they land in `leadsLog` like
// anyone's, and the milestone would have told them "BoldLine has now delivered 10 leads ... your
// campaigns keep running" about campaigns they do not have. `buildClientCtx` sets `resultKind:
// "enquiry"` for them, and every sentence below is written for a business with a website and no ads.
const emailWords = (c) => String((c || {}).resultKind || "") === "enquiry"
  ? {
      many: "enquiries",
      arrive: "the enquiries start coming in",
      track: "See your enquiries",
      seeAll: "See Your Enquiries",
      coming: "keep the enquiries coming",
      running: "your website has been out there working for you",
      reviewOpen: (biz) => `${biz}'s new website has been live for a little while now, so I wanted to ask a favour while it's fresh.`,
      milestoneHead: (n) => `${n} enquiries from your website`,
      milestoneLine: (n, biz) => `quick moment to celebrate: the new website has now brought ${b(n + " enquiries")} to ${b(biz)}. Every one is a real person who found you online and got in touch.`,
      milestoneSee: "You can see every one of them, and how many people visit the site, anytime in your portal:",
    }
  : String((c || {}).resultKind || "") === "sale"
  ? {
      many: "sales",
      arrive: "the orders start coming in",
      track: "Track sales",
      seeAll: "See Your Sales",
      coming: "keep the sales coming",
      running: "the sales are coming through",
      reviewOpen: (biz) => `${biz} has been running with us for a little while now and the sales are coming through, so I wanted to ask a favour while it's fresh.`,
      milestoneHead: (n) => `${n} sales from your ads`,
      milestoneLine: (n, biz) => `quick moment to celebrate: your campaigns have now brought ${b(n + " sales")} to ${b(biz)}. Every one is a real customer who found you through an ad and bought.`,
      milestoneSee: "We're just getting warmed up. Your campaigns keep running and optimizing. You can see every sale we've recorded anytime in your portal:",
    }
  : {
      many: "leads",
      arrive: "the leads start coming in",
      track: "Track leads",
      seeAll: "See Your Leads",
      coming: "keep the leads coming",
      running: "the leads are coming through",
      reviewOpen: (biz) => `${biz} has been running with us for a little while now and the leads are coming through, so I wanted to ask a favour while it's fresh.`,
      milestoneHead: (n) => `${n} leads delivered`,
      milestoneLine: (n, biz) => `quick moment to celebrate: BoldLine has now delivered ${b(n + " leads")} to ${b(biz)}. Every one is a real potential customer who raised their hand for you.`,
      milestoneSee: "We're just getting warmed up. Your campaigns keep running and optimizing. You can see every lead anytime in your portal:",
    };

// ── content helpers (inline-styled fragments) ──────────────────────────────
const h1   = emailH1;
const p    = (t) => `<p style="margin:0 0 15px;font-family:${SANS};font-size:15px;line-height:1.65;color:${DARK.body}">${t}</p>`;
const small= (t) => `<p style="margin:0 0 12px;font-family:${SANS};font-size:12.5px;line-height:1.6;color:${DARK.muted}">${t}</p>`;
const b    = (t) => `<strong style="color:${DARK.head};font-weight:700">${t}</strong>`;
const gold = (t) => `<span style="color:${GOLD};font-weight:700">${t}</span>`;
const rule = () => `<div style="height:1px;background:rgba(255,255,255,.07);margin:20px 0"></div>`;

// A picture of the gold button where there is one, so Gmail's dark mode cannot dull it (./email-button.mjs).
const button = (label, url) => emailButton(label, url);

// a bordered "receipt" / detail box (label → value rows)
const detailBox = (rows) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${DARK.chip};border:1px solid rgba(255,255,255,.07);border-radius:12px;margin:6px 0 18px">
  ${rows.map((r, i) => `<tr>
    <td style="padding:12px 16px;font-family:${SANS};font-size:13px;color:${DARK.muted};${i?"border-top:1px solid rgba(255,255,255,.05)":""}">${escapeHTML(r[0])}</td>
    <td align="right" style="padding:12px 16px;font-family:${SANS};font-size:13px;font-weight:700;color:${r[2]||DARK.head};${i?"border-top:1px solid rgba(255,255,255,.05)":""}">${escapeHTML(r[1])}</td>
  </tr>`).join("")}
</table>`;

const steps = (items) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 16px">
  ${items.map((s, i) => `<tr>
    <td valign="top" width="30" style="padding:6px 0"><div style="width:22px;height:22px;border-radius:50%;background:${GOLD};color:#15110A;font-family:${SANS};font-size:12px;font-weight:800;text-align:center;line-height:22px">${i + 1}</div></td>
    <td style="padding:6px 0 6px 10px;font-family:${SANS};font-size:14px;line-height:1.55;color:${DARK.body}">${s}</td>
  </tr>`).join("")}
</table>`;

const signoff = () => `<p style="margin:22px 0 0;font-family:${SANS};font-size:15px;line-height:1.6;color:${DARK.body}">Talk soon,<br>${b("Bryson, BoldLine Media")}</p>`;

// ── the shell ──────────────────────────────────────────────────────────────
export function emailShell({ preheader, bodyHtml, footerNote }) {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark only"><meta name="supported-color-schemes" content="dark"></head>
<body style="margin:0;padding:0;background:${DARK.bg};-webkit-text-size-adjust:100%">
${preheader ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${DARK.bg}">${escapeHTML(preheader)}</div>` : ""}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${DARK.bg};padding:28px 12px">
  <tr><td align="center">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%">
      ${brandHeaderRow()}
      <tr><td style="background:${DARK.card};border:1px solid ${DARK.cardBorder};border-top:3px solid ${GOLD};border-radius:16px;padding:30px 28px">${bodyHtml}</td></tr>
      <tr><td align="center" style="padding:18px 10px 0">
        <div style="font-family:${SANS};font-size:11px;line-height:1.65;color:${DARK.faint}">${footerNote || "BoldLine Media. Google &amp; Meta ads, managed for you."}<br>Questions? Just reply to this email.</div>
      </td></tr>
    </table>
  </td></tr>
</table>
</body></html>`;
}

// ── templates ───────────────────────────────────────────────────────────────
// Each returns {subject, preheader, bodyHtml}. ctx is all optional w/ fallbacks.
const T = {
  welcome: (c) => { const W = emailWords(c); return {
    subject: `Welcome to BoldLine Media, ${c.businessName || "welcome aboard"}`,
    preheader: "Your account is set up. Here's your client portal and what happens next.",
    bodyHtml:
      h1(`Welcome aboard, ${escapeHTML(firstName(c.contactName))}.`) +
      p(`We're thrilled to have ${b(escapeHTML(c.businessName || "your business"))} on board. BoldLine plans, builds, and runs your ${escapeHTML(c.packageName ? c.packageName + " " : "")}ad campaigns and the landing pages behind them, so you can focus on running your business while we bring you the ${W.many}.`) +
      p(`Everything lives in your ${gold("client portal")}. ${W.track}, see performance, upload photos, and message us anytime:`) +
      button("Open Your Client Portal", c.portalUrl || SITE) +
      rule() +
      p(b("What happens next:")) +
      steps([
        "Open your portal and add a few details about your business.",
        "Grant us access to your ad account (we'll send simple steps).",
        "We build your campaign and landing page, and email you a copy of each when it goes live.",
        `Your ads go live and ${W.arrive}.`,
      ]) +
      signoff(),
  }; },

  onboarding_access: (c) => ({
    subject: `Quick next step for ${c.businessName || "your campaign"}: ad account access`,
    preheader: "One quick step so we can start building. Grant BoldLine manager access.",
    bodyHtml:
      h1("One quick step to get started") +
      p(`Hi ${escapeHTML(firstName(c.contactName))}, to start building your campaigns we need ${b("manager access")} to your ad account.`) +
      p(`Important: ${gold("your ad account always stays yours.")} You own it and you pay the ad spend directly to Google/Meta. We never touch your billing. We only need manager-level access to build, optimize, and report.`) +
      p(b("Here's how to grant access:")) +
      steps([
        "Open your client portal and go to the <b>Connect Your Ad Accounts</b> section.",
        "Follow the short walkthrough for Google and/or Meta.",
        "That's it. We'll take it from there and confirm once we're in.",
      ]) +
      button("Connect Your Ad Accounts", c.portalUrl || SITE) +
      small("Not sure about a step? Just reply. Happy to hop on a quick call and do it together.") +
      signoff(),
  }),

  contract_signed: (c) => ({
    subject: `You're all set, your BoldLine agreement is signed`,
    preheader: "Your agreement is signed and on file. Here's what's next.",
    bodyHtml:
      h1("You're all set") +
      p(`Thanks ${escapeHTML(firstName(c.contactName))}, your BoldLine Media agreement is ${b("signed and on file.")} A copy is always available in your portal.`) +
      p("Next up, we'll get your billing and ad account connected, then start building. When your ads and landing page go live, we'll email you a copy so you always know what's running. We never spend more than your monthly ad budget without your OK.") +
      button("View in Your Portal", c.portalUrl || SITE) +
      signoff(),
  }),

  // 🔴 A PROMISE THE AGREEMENT MAKES, NOW KEPT. From terms v5 clause 2.1 reads: "Agency will
  // confirm the Start Date to Client in writing once it occurs." That was written on 2026-09-17
  // and for a day nothing did it, which is worse than not having promised.
  //
  // 🔴 IT CONFIRMS, IT DOES NOT ASK FOR A SIGNATURE. Bryson's first instinct was an email the
  // client signs so the date can change without a new DocuSign envelope. Under v5 there is
  // nothing to change: the agreement already says the term starts when the ads do, so asking
  // for a signature would imply the date had not been settled and would quietly undercut the
  // clause that makes a slipped launch free. It is also the admin the whole change exists to
  // delete. So this states the dates as settled fact and asks for nothing.
  //
  // Sent ONLY when the OS actually moved the dates, which means a client on the estimate. A
  // client with an agreed exact date, or on older terms, never receives it, because for them
  // the date genuinely did not change and telling them it did would be wrong.
  start_confirmed: (c) => ({
    subject: `Your ads are live, and your dates are confirmed`,
    preheader: `Your campaigns started running, so your term now has its real dates.`,
    bodyHtml:
      h1("Your ads are live") +
      p(`Hi ${escapeHTML(firstName(c.contactName))}, your campaigns for ${b(escapeHTML(c.businessName || "your account"))} started running on ${b(escapeHTML(c.startDate || ""))}.`) +
      p("Your agreement says your term starts the day the ads go live, so that day is now confirmed. Here are your dates:") +
      // 🔴 THE END DATE IS PRINTED ONLY WHEN IT WAS DERIVED FROM THE START WE JUST CONFIRMED.
      // Falling back to the date stored on the record would mean printing the OLD ESTIMATE next
      // to the new real start, two dates that do not belong together, in the one message whose
      // job is to state the term accurately. When it is missing, say the length instead, which
      // is true without being specific.
      detailBox(
        c.endDate
          ? [["Start date", escapeHTML(c.startDate || "")], ["End date", escapeHTML(c.endDate || "")]]
          : [["Start date", escapeHTML(c.startDate || "")],
             ["Term", `${Math.max(1, Math.round(Number(c.termMonths) || 3))} months from that date`]],
      ) +
      p(`${b("There is nothing to sign.")} Your agreement already works this way, so no paperwork changes and nothing needs re-doing. This message is your written confirmation of the dates.`) +
      button("See What's Running", c.portalUrl || SITE) +
      small("The first couple of weeks are mostly the platforms learning who your buyers are, so early numbers move around a lot. That settles down.") +
      signoff(),
  }),

  invoice: (c) => {
    // 🔴 THE WORD ON AN INVOICE HAS TO MATCH THE AGREEMENT IT BILLS UNDER. A client billed per
    // Qualified Sale was being invoiced for "Qualified leads", which is a line item naming
    // something their contract never mentions. `resultKind` rides in on the context the caller
    // builds from the client record (Bryson, 2026-09-17: *"make sure everything has the correct
    // terminology"*). Absent, it is a lead, which is every existing client.
    const sale = String(c.resultKind || "") === "sale";
    const unitMany = sale ? "Qualified sales" : "Qualified leads";
    const unitLower = sale ? "qualified sales" : "qualified leads";
    const setup = Number(c.setup || 0);
    const monthly = Number(c.monthly || 0);
    // The Complete plan fee (KB complete-plan). NOT a minimum: lead fees are added to it in full, never measured
    // against it, exactly as the agreement says.
    const planFee = Number(c.planMonthly || 0);
    const leadCount = Math.max(0, Math.floor(Number(c.leadCount || 0)));
    const leadRate = Number(c.leadRate || 0);
    const leadTotal = c.leadTotal != null ? Number(c.leadTotal) : leadCount * leadRate;
    // 🔴 THE INVOICE MUST OBEY THE AGREEMENT IT BILLS UNDER. Section 4.1 of every managed
    // contract reads "THE TWO ARE NEVER CHARGED TOGETHER": the fee for a month is the
    // GREATER of the monthly minimum or the performance fee, never their sum. This template
    // was adding them, so a client on a $700 minimum who produced $900 of qualified leads
    // was invoiced $1,600 of fees instead of $900 — an overcharge of exactly the minimum,
    // on a document contradicting the contract they signed. Found 2026-08-26.
    const leads = leadCount > 0 ? leadTotal : 0;
    const usingLeads = leads >= monthly;          // ties go to the lead line, which itemises
    const feeThisMonth = Math.max(monthly, leads);
    const rows = [];
    if (setup > 0) rows.push(["One-time setup", money(setup)]);
    if (planFee > 0) rows.push(["Complete plan, this month", money(planFee)]);
    if (usingLeads && leads > 0) {
      rows.push([`${unitMany} (${leadCount} × ${money(leadRate)})`, money(leads)]);
      // Said out loud, because a client who knows they have a minimum will look for it and
      // wonder where it went.
      if (monthly > 0) rows.push([`Your ${money(monthly)} monthly minimum is included in the above, not added`, ""]);
    } else if (monthly > 0) {
      rows.push([`Monthly minimum${c.packageName ? ", " + c.packageName : ""}`, money(monthly)]);
      // 🔴 THE SAME WORD AS THE LINE ABOVE IT. This one was left hardcoded when the invoice
      // learned the client's own vocabulary, so a store client's invoice named "Qualified
      // sales" in the billed line and "qualified leads" in the line explaining why they were
      // not charged twice — one invoice, two names, for one thing their agreement calls a sale.
      if (leads > 0) rows.push([`${leadCount} ${leadCount === 1 ? unitLower.replace(/s$/, "") : unitLower} at ${money(leadRate)} counted toward the minimum, not added`, ""]);
    }
    const total = setup + planFee + feeThisMonth;
    rows.push(["Amount due", money(total), GOLD]);
    // A results-only client in a month with no qualified leads owes nothing, and their
    // agreement says so in those words. An "invoice for $0" is a confusing thing to receive
    // and invites a reply asking what it is.
    if (total <= 0) {
      return {
        subject: `Nothing due this month for ${c.businessName || "your account"}`,
        preheader: `No ${unitLower} this period, so there is nothing to pay.`,
        bodyHtml:
          h1("Nothing to pay this month") +
          p(`Hi ${escapeHTML(firstName(c.contactName))}, no invoice this time. The campaigns did not produce any ${unitLower} this period, and you only pay for results, so there is nothing owed.`) +
          button("See What's Running", c.portalUrl || SITE) +
          small("Your ad spend is billed separately by Google and Meta directly to you, and is unaffected by this.") +
          signoff(),
      };
    }
    return {
      subject: `Invoice from BoldLine Media, ${money(total)} due`,
      preheader: `Your invoice for ${c.businessName || "your account"}. Pay securely online.`,
      bodyHtml:
        h1("Your invoice") +
        p(`Hi ${escapeHTML(firstName(c.contactName))}, here's your invoice for ${b(escapeHTML(c.businessName || "your account"))}. You can pay securely online in a few taps:`) +
        detailBox(rows) +
        button("Pay Securely Online", c.payUrl || c.portalUrl || SITE) +
        small("On the secure Stripe page you can pay by card or bank, or scan the QR code to pay from your phone. A receipt is emailed automatically once payment clears. This invoice covers BoldLine fees only. Your ad spend is billed separately by Google/Meta directly to you.") +
        signoff(),
    };
  },

  receipt: (c) => {
    const amount = c.amount != null ? Number(c.amount) : Number(c.monthly || 0);
    // Itemize from the paid Stripe invoice's line items when we have them
    // (management fee + qualified leads + any interest); else just the total.
    const lines = Array.isArray(c.lines) ? c.lines.filter((l) => l && l.description) : [];
    const rows = [];
    if (lines.length) {
      lines.forEach((l) => rows.push([l.description, money(Number(l.amount) || 0)]));
      rows.push(["Total paid", money(amount), "#22D3A0"]);
    } else {
      rows.push(["Amount paid", money(amount), "#22D3A0"]);
      if (c.packageName) rows.push(["Plan", c.packageName]);
    }
    if (c.date) rows.push(["Date", c.date]);
    return {
      subject: `Payment received, thank you`,
      preheader: `We received your payment of ${money(amount)}. Thank you!`,
      bodyHtml:
        h1("Payment received, thank you") +
        p(`Thanks ${escapeHTML(firstName(c.contactName))}! We've received your payment of ${b(money(amount))} for ${b(escapeHTML(c.businessName || "your account"))}. Here's your itemized receipt:`) +
        detailBox(rows) +
        (c.invoiceUrl
          ? button("View / Download Invoice", c.invoiceUrl) +
            small("Your full invoice, with a downloadable PDF, is on the secure Stripe page. It covers BoldLine fees only. Your ad spend is billed separately by Google/Meta directly to you.")
          : button("Open Your Portal", c.portalUrl || SITE)) +
        p("Nothing else needed on your end. We're hard at work on your campaigns. You can see everything anytime in your portal.") +
        signoff(),
    };
  },

  past_due: (c) => ({
    subject: `Action needed: a payment didn't go through`,
    preheader: "Your latest payment didn't process. A quick update fixes it.",
    bodyHtml:
      h1("A quick heads-up on your payment") +
      p(`Hi ${escapeHTML(firstName(c.contactName))}, your most recent payment${Number(c.amount) > 0 ? ` of ${b(money(c.amount))}` : ""} didn't go through. It's usually just an expired card or a bank hold, and it takes a minute to fix.`) +
      button("Update Payment Method", c.payUrl || c.portalUrl || SITE) +
      // 🔴 Under terms v6 the pause after three days is in their contract, so the first email
      // they get about a failed payment says so in plain words. Finding out from a dead ad is
      // the version that loses a client. Older agreements have no pause clause, so they keep
      // the old reassurance, which is still true for them.
      (Number(c.pauseAfter) > 0
        ? small(`If it's still unpaid ${Number(c.pauseAfter)} days after it was due, your ads and landing page pause until it's sorted${c.lateFee === 0 ? "" : ` and a ${money(c.lateFee || 150)} late fee is added`}. Nothing gets deleted, and everything switches back on once it's paid. If you think this is a mistake, reply and we'll sort it out.`)
        : small("Your campaigns keep running for now. We just wanted to catch this early so nothing gets interrupted. If you think this is a mistake, reply and we'll sort it out.")) +
      signoff(),
  }),

  renewal: (c) => { const W = emailWords(c); return {
    subject: `Your BoldLine plan renews soon, let's keep the momentum`,
    preheader: "Your term is coming up for renewal. Here's how to keep going.",
    bodyHtml:
      h1("Let's keep the momentum going") +
      p(`Hi ${escapeHTML(firstName(c.contactName))}, your current term with BoldLine is ${b("coming up for renewal" + (c.termEnd ? " on " + escapeHTML(c.termEnd) : "") + ".")}`) +
      p(`We've loved working with ${b(escapeHTML(c.businessName || "you"))}, and we'd love to ${W.coming}. Renewing is effortless. Nothing changes on your end, your campaigns just keep running without a gap.`) +
      button("Review Your Plan", c.portalUrl || SITE) +
      p("Want to talk results, adjust your plan, or scale up? Just reply and we'll set up a quick call.") +
      signoff(),
  }; },

  // 🔴 ONE TEMPLATE, TWO TONES. `reminderDays` turns this from the first ask into a
  // reminder, because sending the identical "something's ready" email for the third time
  // on day 14 reads like a broken robot, and a client who is already hesitating reads a
  // broken robot as a reason to keep not answering.
  approval_request: (c) => {
    const days = Number(c.reminderDays) || 0;
    const item = b(escapeHTML(c.approvalTitle || "an item"));
    return {
    subject: days
      ? `Still waiting on you${c.approvalTitle ? ": " + c.approvalTitle : ""}`
      : `Your review is needed${c.approvalTitle ? ": " + c.approvalTitle : ""}`,
    preheader: days
      ? "A quick reminder, this is still sitting in your portal waiting for you."
      : "Something's ready for your review and approval in your portal.",
    bodyHtml:
      (days ? h1("Just a reminder") : h1("Something's ready for your review")) +
      (days
        ? p(`Hi ${escapeHTML(firstName(c.contactName))}, ${item} has been waiting for your approval for ${escapeHTML(String(days))} day${days === 1 ? "" : "s"}. Nothing has started yet, and nothing will until you give us the go ahead.`)
        : p(`Hi ${escapeHTML(firstName(c.contactName))}, ${item} is ready and needs your approval before we move forward.`)) +
      p("Open your portal to take a look and either approve it or request changes. It only takes a minute:") +
      button("Review & Approve", c.portalUrl || SITE) +
      (days
        ? small("If something is holding you up, or you want anything changed first, just reply to this email and tell us. We would rather adjust it than leave it sitting.")
        : small("You'll find it under the “Needs Your Review” section of your portal. Nothing moves forward until you approve, so take your time.")) +
      signoff(),
    };
  },

  // 🔴 A COPY, NOT A QUESTION (terms v10, Bryson 2026-12-13, KB live-copies). Ads and landing pages go live
  // without the client's approval; this tells them what went live and gives them one easy way to ask for a
  // change. It never asks them to approve anything and never says "review", because there is nothing to sign
  // off. The edit link opens their portal on the right "Request an edit" choice (#edit-landing / #edit-ads).
  live_copy: (c) => {
    const ads = String(c.what || "") === "ads";
    const meta = /meta|facebook|instagram/i.test(String(c.platform || ""));
    const where = ads ? (meta ? "Facebook and Instagram" : "Google") : "";
    const hi = `Hi ${escapeHTML(firstName(c.contactName))},`;
    const portal = c.portalUrl || "";
    const editUrl = portal ? portal + (ads ? "#edit-ads" : "#edit-landing") : "";
    const clip = (t, n) => { const v = String(t || "").replace(/\s+/g, " ").trim(); return v.length > n ? v.slice(0, n - 1).trimEnd() + "..." : v; };
    const quote = (lines) => `<div style="background:${DARK.chip};border:1px solid rgba(255,255,255,.07);border-radius:12px;padding:14px 16px;margin:4px 0 16px">${lines}</div>`;
    const line = (t, strong) => `<div style="font-family:${SANS};font-size:${strong ? 14.5 : 13.5}px;line-height:1.55;color:${strong ? DARK.head : DARK.body};${strong ? "font-weight:700;" : ""}margin:0 0 4px">${escapeHTML(t)}</div>`;
    let adsHtml = "";
    const a = c.ads || null;
    if (ads && a) {
      if (Array.isArray(a.groups) && a.groups.length) {
        adsHtml = a.groups.slice(0, 3).map((g) => quote(
          (g.name ? `<div style="font-family:${SANS};font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:${DARK.muted};margin:0 0 6px">${escapeHTML(clip(g.name, 60))}</div>` : "")
          + line((g.headlines || []).slice(0, 3).map((h) => clip(h, 40)).filter(Boolean).join(" | "), true)
          + (g.description ? line(clip(g.description, 120)) : ""))).join("");
      } else if (a.headline || a.primaryText) {
        adsHtml = quote((a.primaryText ? line(clip(a.primaryText, 300)) : "") + (a.headline ? line(clip(a.headline, 60), true) : "") + (a.description ? line(clip(a.description, 90)) : ""));
      }
    }
    const daily = Number(c.dailyBudget) || 0;
    const url = /^https:\/\//.test(String(c.url || "")) ? c.url : "";
    return {
      subject: ads ? `Your new ${where} ads are live` : "Your new landing page is live",
      preheader: ads ? `Here's a copy of what's now running for ${c.businessName || "your business"}.` : "Here's a link to the page your ads now send people to.",
      bodyHtml:
        h1(ads ? "Your new ads are live" : "Your new landing page is live") +
        (ads
          ? p(`${hi} your new ${escapeHTML(where)} ads for ${b(escapeHTML(c.businessName || "your business"))} just went live. Here's a copy of what people will see, so you know exactly what's out there.`)
          : p(`${hi} the new landing page for ${b(escapeHTML(c.businessName || "your business"))} is live. This is the page people land on when they tap one of your ads.`)) +
        adsHtml +
        (ads && daily ? small(`It's set to spend about ${escapeHTML(money(daily))} a day, inside the monthly budget in your agreement.`) : "") +
        (ads ? (portal ? button("See Your Results", portal) : "") : (url ? button("See the Page", url) : (portal ? button("Open Your Portal", portal) : ""))) +
        p(`There's nothing you need to do. If something's off, like a price that changed or a service you've stopped offering, ${editUrl ? `<a href="${escapeHTML(editUrl)}" style="color:${GOLD};font-weight:700">tell us here</a>` : "just reply to this email"} and we'll fix it within two business days.`) +
        signoff(),
    };
  },

  thank_you: (c) => ({
    subject: `Thank you from BoldLine Media`,
    preheader: "It's been a pleasure. Here's your final wrap-up and a standing invitation.",
    bodyHtml:
      h1("Thank you, it's been a pleasure") +
      p(`Hi ${escapeHTML(firstName(c.contactName))}, we wanted to say a genuine thank you for trusting BoldLine Media with ${b(escapeHTML(c.businessName || "your business"))}. It's been a pleasure running your campaigns.`) +
      p(`A couple of things as we wrap up: ${gold("your ad account stays entirely yours")}. Everything we built lives in your account, and your final performance report is in your portal. Nothing goes away.`) +
      button("View Your Final Report", c.portalUrl || SITE) +
      p("If you ever want to pick things back up or need a hand down the road, our door is always open. Just reply to this email. Wishing you huge success ahead.") +
      signoff(),
  }),

  // Auto-nudge for a signed client who hasn't finished their intake yet.
  onboarding_nudge: (c) => { const W = emailWords(c); return {
    subject: `Quick step to launch ${c.businessName || "your campaigns"}`,
    preheader: "One short form stands between you and live campaigns. About 5 minutes.",
    bodyHtml:
      h1("Let's get your campaigns live") +
      p(`Hi ${escapeHTML(firstName(c.contactName))}, we're ready to start building for ${b(escapeHTML(c.businessName || "your business"))}, and there's just one quick step on your side: finishing your onboarding details in the portal.`) +
      p("It takes about five minutes and tells us exactly who to target and what makes you the obvious choice:") +
      button("Finish Your Onboarding", c.portalUrl || SITE) +
      small(`The sooner this is done, the sooner your ads go live and ${W.arrive}. Stuck on anything? Just reply. We're happy to walk you through it.`) +
      signoff(),
  }; },

  // Auto-celebration when a client crosses a results milestone (10/25/50/100…).
  //
  // 🔴 IT COUNTS WHATEVER THE CLIENT IS ACTUALLY GETTING. The count comes from `leadsLog`,
  // which now holds recorded sales for a store client as well as delivered leads for a
  // lead-gen one, so this fires for both and must name the right thing for both. Congratulating
  // an e-commerce client on "40 leads delivered" for 40 orders would be the OS telling them we
  // are not paying attention to their business.
  lead_milestone: (c) => {
    const W = emailWords(c);
    const n = Number(c.milestone || c.leadCount || 0);
    const biz = escapeHTML(c.businessName || "your business");
    return {
      subject: `${n} ${W.many} and counting for ${c.businessName || "your business"}`,
      preheader: `You've reached ${n} ${W.many} with BoldLine. Here's to the next milestone.`,
      bodyHtml:
        h1(W.milestoneHead(n)) +
        p(`Hi ${escapeHTML(firstName(c.contactName))}, ${W.milestoneLine(n, biz)}`) +
        p(W.milestoneSee) +
        button(W.seeAll, c.portalUrl || SITE) +
        small("Thanks for trusting us with your growth. Here's to the next milestone."),
    };
  },

  // 🔴 THE ONE EMAIL THAT ASKS FOR SOMETHING BACK. Added 2026-09-07.
  //
  // Found in a sweep Bryson asked for: the whole review system existed, the form on the
  // site, his approval step, the display, even the live Google review link, and NOTHING
  // ANYWHERE EVER ASKED ANYONE FOR A REVIEW. A review wall nobody is invited to fill in
  // stays empty forever, and no social proof is BoldLine's biggest sales weakness while it
  // has one client.
  //
  // Deliberately short, and it asks ONCE. The ask is sized to what a busy owner will
  // actually do: two sentences, not a form. Both routes are offered because they do
  // different jobs, the site one becomes a testimonial he controls, the Google one is a
  // public star rating that helps the business get found.
  //
  // 🔴 2026-11-06: the main button is BoldLine's own Google "write a review" page when the profile is connected
  // (`reviewGoogleUrl`, lib/review-ask.mjs), with the website form as the other choice. The old line said a Google
  // review "helps you get found too", which was wrong (it helps BoldLine), and gave no Google link at all.
  // `reviewWhy: "owned"` (a website bought outright) never says the site is live: they host it, we can't know.
  review_request: (c) => { const W = emailWords(c); const google = /^https:\/\/search\.google\.com\//.test(String(c.reviewGoogleUrl || "")) ? c.reviewGoogleUrl : "";
    const biz = b(escapeHTML(c.businessName || "your business"));
    const open = c.reviewWhy === "owned" ? `${biz}'s new website has been yours for about a month now, so I wanted to ask a favour while it's fresh.` : W.reviewOpen(biz);
    return {
    subject: `Quick favour, ${c.businessName || "one moment"}?`,
    preheader: "Two minutes, and it genuinely helps us more than you'd think.",
    bodyHtml:
      h1("Would you mind saying how it's going?") +
      p(`Hi ${escapeHTML(firstName(c.contactName))}, ${open}`) +
      p("Would you write a couple of lines about how it's gone? Honest is better than glowing. It takes about two minutes and it helps the next business owner decide whether this is worth a try.") +
      (google
        ? button("Leave a Google Review", google) +
          small(`Rather not use Google? You can <a href="${REVIEW_URL}" style="color:inherit;text-decoration:underline">write it on our website</a> instead. And if anything is not going the way you hoped, reply to this instead and tell me. I would much rather fix it than be reviewed on it.`)
        : button("Leave a Review", REVIEW_URL) +
          small("You can leave one on Google instead if you prefer. And if anything is not going the way you hoped, reply to this instead and tell me. I would much rather fix it than be reviewed on it.")) +
      signoff(),
  }; },

  // ── 🔴 THE WEBSITE EMAILS (Bryson, 2026-10-06) ─────────────────────────────────────────
  // "make sure the website only clients get the automated emails just like ad clients do and make
  // sure they are tailored to the website clients". Each one is the website twin of an ads email:
  // signing, paying, seeing it before it's live, going live, a payment that bounced, a blog article
  // they can still change, and a monthly look at how the site is doing. None of them mention ads,
  // campaigns or leads, because a website-only client has none of those. Every one carries the
  // website footer. KB `website-builder`.
  website_welcome: (c) => {
    const half = c.plan === "half";
    const care = Number(c.care) > 0;
    return {
      footerNote: WEB_FOOTER,
      subject: `Your website agreement is signed, here's what happens next`,
      preheader: "Thanks for signing. Here's how the build goes from here.",
      bodyHtml:
        h1(`Welcome aboard, ${escapeHTML(firstName(c.contactName))}`) +
        p(`Thanks for signing. The website agreement for ${b(escapeHTML(c.businessName || "your business"))} is on file and we're ready to start.`) +
        (c.payUrl && Number(c.amount) > 0
          ? p(`To get started, we just need the ${half ? "first half of the build" : "build payment"}, ${b(money(c.amount))}. Stripe has emailed you the invoice too. You can pay by card or bank transfer:`) + button("Pay the Invoice", c.payUrl)
          : "") +
        p("Here's how it goes from here:") +
        (c.own ? steps([
          "You pay the invoice.",
          "The moment it's paid, your website files are ready in your client portal. You type your web address, download them, and follow a five minute guide to put your site online.",
          "Want something changed first? Ask in your portal. You can download a fresh copy any time.",
        ]) + p(`Rather not deal with hosting at all? You can switch to our monthly plan any time and we'll look after everything.`) : steps([
          "You pay the first invoice. We start building the moment it lands.",
          "We send you a private link to your new site. Nobody else can see it yet, and you can ask for changes.",
          half ? "When you're happy with it, you pay the second half and we put it live." : "When you're happy with it, we put it live.",
          ...(care ? [c.hosting ? "From launch day, our hosting keeps it online and secure. Any change you'd like, we quote first." : "From launch day, your care plan keeps it online, secure and up to date."] : []),
        ])) +
        // 🔴 We look after their web address too, so the one thing we need from them is said up front.
        (c.own ? "" : p(`One small thing from you: if the business already has a web address, we'll ask for access to the account it's registered with, so we can put your new site on it and look after it from then on. It stays in your name. No address yet? We'll help you pick one and buy it in your name.`)) +
        p(`Your ${gold("client portal")} has a Website tab where you can follow along, ask for a change, and see how many people visit once it's live.`) +
        button("Open Your Portal", c.portalUrl) +
        signoff(),
    };
  },

  website_payment: (c) => {
    const amount = Number(c.amount || 0);
    const lines = Array.isArray(c.lines) ? c.lines.filter((l) => l && l.description) : [];
    const rows = lines.length
      ? [...lines.map((l) => [l.description, money(Number(l.amount) || 0)]), ["Total paid", money(amount), "#22D3A0"]]
      : [["Amount paid", money(amount), "#22D3A0"]];
    if (c.date) rows.push(["Date", c.date]);
    const biz = b(escapeHTML(c.businessName || "your business"));
    const first = escapeHTML(firstName(c.contactName));
    // Bought outright and now paid in full: the files are theirs to download, right now (KB demo-sites).
    const ownDone = c.own && (c.stage === "full" || c.stage === "final");
    const head = ownDone
      ? { subject: "Paid in full, your website is ready to download", pre: "Thanks! Your website files are waiting in your portal.", h: "Your website is ready",
          body: p(`Thanks ${first}. We've received your payment of ${b(money(amount))}, so the website for ${biz} is paid in full and it's yours.`)
            + p("Open your client portal, type the web address you'll use, and download your website files. There's a simple five minute guide right there to put it online. You can download again any time.") }
      : c.stage === "final"
      ? { subject: "Paid in full, your website goes live next", pre: "Thanks, the build is paid off.", h: "Paid in full, thank you",
          body: p(`Thanks ${first}. We've received your final payment of ${b(money(amount))}, so the build for ${biz} is paid off.`) + p("We'll put your site live and email you the moment it's up.") }
      : c.stage === "care"
      ? { subject: `Payment received for your website ${c.hosting ? "hosting" : "care plan"}`, pre: `We received your payment of ${money(amount)}. Thank you!`, h: "Payment received, thank you",
          body: p(`Thanks ${first}. We've received this month's payment of ${b(money(amount))} for ${biz}'s website. Here's your receipt:`) }
      : { subject: "Payment received, we're starting your website", pre: "Thanks! Building starts now.", h: "Payment received. We're on it.",
          body: p(`Thanks ${first}. We've received your payment of ${b(money(amount))} for ${biz}'s new website, and building starts now.`) + p("Next you'll get a private link to look it over. Nothing goes public until you've seen it and you're happy with it.") };
    return {
      footerNote: WEB_FOOTER,
      subject: head.subject,
      preheader: head.pre,
      bodyHtml:
        h1(head.h) + head.body + detailBox(rows) +
        (c.stage === "care" ? p(c.hosting ? "That covers hosting, security updates and keeping the site online. Want something changed? Ask in your portal and we'll quote it first." : "That covers hosting, security updates, keeping the site online and a couple of small changes each month. Want something updated? Ask in your portal.") : "") +
        (ownDone ? button("Get Your Website Files", c.portalUrl) + (c.invoiceUrl ? small(`Your receipt is on the <a href="${escapeHTML(c.invoiceUrl)}" style="color:inherit">secure Stripe page</a>.`) : "")
          : c.invoiceUrl ? button("View Your Invoice", c.invoiceUrl) + small("Your full invoice, with a downloadable PDF, is on the secure Stripe page.") : button("Open Your Portal", c.portalUrl)) +
        signoff(),
    };
  },

  website_review: (c) => ({
    footerNote: WEB_FOOTER,
    subject: `Your new website is ready for you to look at`,
    preheader: "It's private for now. Have a look and tell us what you think.",
    bodyHtml:
      h1("Your website is ready to look at") +
      p(`Hi ${escapeHTML(firstName(c.contactName))}, the first version of ${b(escapeHTML(c.businessName || "your business"))}'s new website is done. It's private for now, so only people with this link can see it.`) +
      button("See Your Website", c.previewUrl || c.portalUrl) +
      p("Have a look on your phone and on a computer. If a word or a photo is off, tell us in your portal or just reply to this email and we'll fix it.") +
      (c.payUrl && Number(c.amount) > 0
        ? p(`When you're happy with it, the last step is the second half of the build, ${b(money(c.amount))}. Once that's in, we put it live.`) + button("Pay the Second Half", c.payUrl)
        : p("When you're happy with it, tell us and we'll put it live.")) +
      signoff(),
  }),

  website_live: (c) => ({
    footerNote: WEB_FOOTER,
    subject: `${c.businessName || "Your business"} is live`,
    preheader: "Your new website is up and anyone can find it now.",
    bodyHtml:
      h1("You're live") +
      p(`Hi ${escapeHTML(firstName(c.contactName))}, ${b(escapeHTML(c.businessName || "your business"))}'s new website is up, and anyone can find it now.`) +
      button("Visit Your Website", c.siteUrl || c.portalUrl) +
      p("Two things worth doing this week:") +
      steps([
        "Put the link everywhere people already find you: your social profiles and your email signature.",
        "Add it to your Google Business Profile, so people who search for you land on it.",
      ]) +
      (Number(c.care) > 0 ? p(`Your monthly plan starts today at ${b(money(c.care) + " a month")}. It keeps the site online, secure and up to date${c.blog ? ", writes your blog articles" : ""} and covers a couple of small changes each month.`) : "") +
      (c.blog ? p("Your first blog article is on its way. We'll email you each time one is written, two days before it goes out, so you can read it first.") : "") +
      p(`In your ${gold("client portal")} you can see how many people visit, where they came from, and ask for a change whenever you need one.`) +
      button("Open Your Portal", c.portalUrl) +
      signoff(),
  }),

  website_past_due: (c) => {
    const care = c.stage === "care";
    return {
      footerNote: WEB_FOOTER,
      subject: `Action needed: your website payment didn't go through`,
      preheader: "Your latest payment didn't process. A quick update fixes it.",
      bodyHtml:
        h1("A quick heads-up on your payment") +
        p(`Hi ${escapeHTML(firstName(c.contactName))}, your ${care ? "monthly website payment" : "website payment"}${Number(c.amount) > 0 ? ` of ${b(money(c.amount))}` : ""} didn't go through. It's usually just an expired card or a bank hold, and it takes a minute to fix.`) +
        button("Update Payment", c.payUrl || c.portalUrl) +
        (care
          ? small("Your site stays up for now. If it's still unpaid 15 days after it was due, your agreement lets us take the site offline until it's sorted. Nothing gets deleted, and it comes straight back once it's paid. If you think this is a mistake, just reply.")
          : small("We'll carry on as soon as it's through. If you think this is a mistake, just reply and we'll sort it out.")) +
        signoff(),
    };
  },

  blog_scheduled: (c) => ({
    footerNote: WEB_FOOTER,
    subject: `Your next blog article goes out ${c.goesOut || "soon"}`,
    preheader: "Have a read first. Change anything you like, or hold it back.",
    bodyHtml:
      h1("Your next blog article is ready") +
      p(`Hi ${escapeHTML(firstName(c.contactName))}, we've written a new article for ${b(escapeHTML(c.businessName || "your business"))}'s blog.`) +
      detailBox([["Title", c.postTitle || "Your new article"], ["Goes out", c.goesOut || "In two days"]]) +
      p("Have a read in your portal. You can change anything in it, or hold it back if it isn't right. If you're happy with it, there's nothing to do. It goes out on its own.") +
      button("Read the Article", c.portalUrl) +
      signoff(),
  }),

  website_monthly: (c) => {
    const n = (k) => Number(c[k] || 0);
    const rows = [["Visitors", n("visitors").toLocaleString()], ["Pages viewed", n("views").toLocaleString()], ["Enquiries from the site", String(n("enquiries")), n("enquiries") ? "#22D3A0" : undefined]];
    if (c.topSource) rows.push(["Most visitors came from", c.topSource]);
    if (c.articles != null && c.blog) rows.push(["New blog articles", String(n("articles"))]);
    return {
      footerNote: WEB_FOOTER,
      subject: `How your website did in ${c.month || "the last month"}`,
      preheader: `${n("visitors").toLocaleString()} visitors and ${n("enquiries")} ${n("enquiries") === 1 ? "enquiry" : "enquiries"} last month.`,
      bodyHtml:
        h1(`Your website in ${escapeHTML(c.month || "the last month")}`) +
        p(`Hi ${escapeHTML(firstName(c.contactName))}, here's a quick look at how ${b(escapeHTML(c.businessName || "your business"))}'s website did last month.`) +
        detailBox(rows) +
        (n("enquiries") > 0
          ? p(`That's ${b(n("enquiries") + (n("enquiries") === 1 ? " person" : " people"))} who found you online and got in touch.`)
          : p("No enquiries through the site this month. That's normal early on, while search engines get to know a new site.")) +
        (c.websiteOnly ? small("Want more people finding it? Reply and ask about Google Ads. We can send people searching for what you do straight to it.") : "") +
        button("See the Details", c.portalUrl) +
        signoff(),
    };
  },
};

// public catalog for the OS UI
//
// 🔴 `auto` IS THE TRIGGER, IN HIS WORDS, OR null IF HE HAS TO SEND IT HIMSELF.
// Bryson, 2026-08-30: *"set in the emails tab which ones are automatic (but I can still
// view or send manually) and the ones I have to send myself"*. He had just sent one by
// hand that sends itself, so the list looked like ten jobs when eight of them are nobody's.
// Every one of these is still previewable and still sendable by hand; `auto` only says
// whether it ALSO goes out on its own.
//
// A test pins each value against the real senders, so this cannot drift into a label that
// says "automatic" about something no job sends. That check is the whole point: a wrong
// label here is worse than no label, because he would stop watching for it.
export const EMAIL_TYPES = [
  { id: "welcome", label: "Welcome + Portal", icon: "\u{1F44B}", auto: "when they sign", desc: "Sent right after they sign \u2014 warm welcome + portal login + what's next." },
  { id: "onboarding_access", label: "Ad Account Access", icon: "\u{1F511}", auto: "a day after the welcome", desc: "Asks the client to grant BoldLine manager access to their ad account." },
  { id: "contract_signed", label: "Contract Signed", icon: "\u2705", auto: "the moment they sign", desc: "Confirmation that their agreement is signed and on file." },
  { id: "start_confirmed", label: "Start Date Confirmed", icon: "\u{1F680}", auto: "when their ads first start spending", desc: "Confirms the real start and end dates once the campaigns go live. Their agreement promises this in writing. It asks for no signature, because on an estimated start date nothing changes when the launch moves." },
  // 🔴 THE DESCRIPTION HAD TO MATCH WHAT THE INVOICE ACTUALLY BILLS. It said "setup +
  // monthly", which is the OLD model and the exact addition the contract forbids: section 4.1
  // reads "THE TWO ARE NEVER CHARGED TOGETHER". The template itself was fixed on 2026-08-26
  // after it invoiced a client the minimum AND the lead fees; this line was left describing
  // the bug. Bryson caught it 2026-09-04: *"it would be setup + qualified leads"*.
  { id: "invoice", label: "Invoice", icon: "\u{1F9FE}", auto: null, desc: "Branded invoice with a secure Pay-online button (setup, the Complete plan fee if they have one, and the qualified leads / sales; a client on older terms sees their minimum or their leads, whichever is higher)." },
  { id: "receipt", label: "Payment Receipt", icon: "\u{1F4B3}", auto: "when a payment goes through", desc: "Thank-you + confirmation after a successful payment." },
  { id: "past_due", label: "Payment Past-Due", icon: "\u23F0", auto: "when a payment fails", desc: "Polite heads-up that a payment didn't process, with an update link." },
  { id: "renewal", label: "Renewal Reminder", icon: "\u{1F504}", auto: "30 days before the term ends", desc: "Nudge before the term ends \u2014 keep the campaigns running." },
  { id: "thank_you", label: "Thank-You / Offboarding", icon: "\u{1F64F}", auto: null, desc: "Gracious wrap-up when a contract ends and isn't renewed." },
  { id: "onboarding_nudge", label: "Onboarding Nudge", icon: "\u23F3", auto: "day 2 and day 5, until intake is done", desc: "Auto-nudges a new client to finish their intake so campaigns can launch (day 2 + 5)." },
  // 🔴 NOT "LEAD MILESTONE" ANY MORE. It celebrates recorded sales for a store client and
  // delivered leads for a lead-gen one, and a tab that calls it a lead milestone is a tab
  // that would stop him looking for it on the one client it matters most for.
  { id: "lead_milestone", label: "Results Milestone", icon: "\u{1F389}", auto: "when they hit 10, 25, 50, 100 leads or sales", desc: "Auto-celebrates a client hitting a milestone (10 / 25 / 50 / 100\u2026). Says leads or sales to match how that client is billed." },
  // The website emails (2026-10-06). Same rule: `auto` is checked against the real senders.
  { id: "website_welcome", label: "Website: Welcome", icon: "\u{1F310}", auto: "when they sign the website agreement", desc: "Thanks them for signing, links the first invoice, and walks through build, preview and launch." },
  { id: "website_payment", label: "Website: Payment Received", icon: "\u{1F4B3}", auto: "when a website payment goes through", desc: "Receipt for the build payments and the monthly care plan, worded for where the build is." },
  { id: "website_review", label: "Website: Ready to Review", icon: "\u{1F440}", auto: "with the second-half invoice, or when you press Send preview", desc: "Sends the private preview link so they can look before it goes live, with the balance to pay if there is one." },
  { id: "website_live", label: "Website: It's Live", icon: "\u{1F680}", auto: "when you put the site live", desc: "Tells them the site is up, with the link and two easy things to do this week." },
  { id: "website_past_due", label: "Website: Payment Failed", icon: "\u23F0", auto: "when a website payment fails", desc: "Polite heads-up with an update link. For the care plan it explains the 15-day rule in their agreement." },
  { id: "blog_scheduled", label: "Website: Blog Article Ready", icon: "\u270D\uFE0F", auto: "each time an article is written", desc: "Tells them a new article is written and when it goes out, so they can read, edit or hold it in their portal." },
  { id: "website_monthly", label: "Website: Monthly Summary", icon: "\u{1F4C8}", auto: "on the 1st of each month, once the site is live", desc: "Visitors, enquiries, where people came from and new articles, for last month." },
  { id: "review_request", label: "Review Request", icon: "\u2B50", auto: "once, a month after ads go live (with a few leads in), a website goes live, or a website is bought outright", desc: "Asks the client for a short review of BoldLine, on Google (your profile's review page) or on the website. Sends once per client, ever." },
];

// ── 🔴 WHAT A HAND-SENT EMAIL HAS TO RECORD ──────────────────────────────────
//
// Several of these emails also send themselves: stripe-webhook fires `welcome` on
// checkout and `receipt` / `past_due` on invoice events, billing-watch fires `renewal`,
// client-nurture fires `onboarding_access` and the intake nudges. Every one of those
// writes a flag onto `client.emailAuto` so it can never fire twice.
//
// Sending the SAME email by hand from the Emails tab used to write nothing but a comm-log
// line, which broke two things at once:
//   1. **The client gets it twice.** Bryson sent the welcome by hand the morning his first
//      client signed. The Stripe webhook would have sent a second one the moment that
//      client paid, because nothing recorded the first.
//   2. **The onboarding sequence never starts.** client-nurture gates the ad-account
//      request and the day 2 / day 5 intake nudges on `welcome`, and measures the delay
//      from `welcomeAt`. A manual welcome left both unset, so the sequence stayed silent.
//
// So: a hand-sent email counts as sent. The flag means "this has gone out", not "a robot
// sent it".
//
// 🔴 THE THREE THAT ARE DELIBERATELY ABSENT. `receipt` and `past_due` dedupe on a specific
// Stripe invoice id, and `onboarding_nudge` on which step of the sequence it was. A manual
// send genuinely does not know any of those, so guessing a value would be worse than
// recording nothing: it would suppress a real future send for a different invoice. They
// are left out on purpose, not by oversight.
export const EMAIL_AUTO_FLAGS = {
  welcome: (client, iso) => ({ welcome: true, welcomeAt: iso }),
  onboarding_access: () => ({ access: true }),
  // Keyed to the term it belongs to, exactly as billing-watch does it, so next term's
  // reminder still goes out.
  renewal: (client) => (client && client.contractEnd ? { renewalForEnd: client.contractEnd } : null),
  // The website ones the watchers check before sending: a hand-sent welcome or "you're live" counts too.
  website_welcome: () => ({ websiteWelcome: true }),
  website_live: () => ({ websiteLive: true }),
};

// The patch to merge into `client.emailAuto` after sending `type` by hand, or null when
// this type records nothing.
export function emailAutoPatch(type, client, iso = new Date().toISOString()) {
  const fn = EMAIL_AUTO_FLAGS[type];
  if (!fn) return null;
  const patch = fn(client || {}, iso);
  return patch && Object.keys(patch).length ? patch : null;
}

// Whether this email is ALREADY recorded as sent on the client. Used to decide whether
// offering "mark as already sent" would mean anything: a button that silently changes
// nothing is worse than no button, because it is pressed and believed.
export function emailAutoRecorded(type, client) {
  const patch = emailAutoPatch(type, client, "x");
  if (!patch) return false;
  const ea = (client || {}).emailAuto || {};
  // `welcomeAt` is a timestamp, so only the boolean-ish keys decide "already recorded".
  // Comparing the timestamp would make this always false and the button never disappear.
  return Object.keys(patch).filter((k) => !/At$/.test(k)).every((k) => ea[k] === patch[k]);
}

// ── 🔴 THE WEEKLY AND MONTHLY REPORT, IN THE SAME DESIGN AS EVERYTHING ELSE ──────
// Bryson, 2026-10-07: the report was a white and grey email with its own heading, so the email a
// client gets EVERY WEEK looked like it came from a different company than their welcome and
// invoices. Its heading also carried an em dash, against the standing rule. It now uses the shell
// above, opens with the same numbers the portal shows, and links to the portal.
//
// The numbers are counted, never estimated: leads from the client's own log (our form and call
// line, so complete), ad spend and clicks from the ad account sync. Spend is labelled as the
// client's, paid to the platform, because BoldLine never holds ad money.
const DAY = 864e5;
export function reportStats(client, { period = "weekly", now = Date.now() } = {}) {
  const sale = String((client && client.billingResultKind) || "") === "sale";
  const Nouns = sale ? "Sales" : "Leads", noun = sale ? "sale" : "lead";
  const log = (Array.isArray(client && client.leadsLog) ? client.leadsLog : []).filter((l) => l && l.receivedAt && !Number.isNaN(new Date(l.receivedAt).getTime()));
  const within = (days) => log.filter((l) => now - new Date(l.receivedAt).getTime() < days * DAY);
  const win = period === "monthly" ? 30 : 7;
  const inWin = within(win), in30 = within(30);
  const perf = client && client.adPerf && client.adPerf.totals ? client.adPerf.totals : null;
  const spend = perf ? Number(perf.spend30d) || 0 : 0;
  const tiles = [
    [period === "monthly" ? `${Nouns}, last 30 days` : `${Nouns} this week`, String(inWin.length), true],
    [sale ? "Counted" : "Qualified", String(inWin.filter((l) => l.qualified).length), false],
  ];
  if (perf) {
    tiles.push(["Ad spend, 30 days", "$" + Math.round(spend).toLocaleString("en-US"), false]);
    const cpl = spend > 0 && in30.length ? spend / in30.length : null;
    tiles.push([`Cost per ${noun}, 30 days`, cpl == null ? "Not yet" : "$" + (cpl >= 100 ? Math.round(cpl).toLocaleString("en-US") : cpl.toFixed(2)), false]);
  }
  return { tiles, paidTo: perf ? "Ad spend is paid by you straight to the ad platform. It is never part of our invoice." : "" };
}

const statTiles = (tiles) => {
  const cell = ([label, value, hi]) => `<td width="50%" valign="top" style="padding:5px">
      <div style="background:${DARK.chip};border:1px solid rgba(255,255,255,.07);border-radius:12px;padding:14px 16px">
        <div style="font-family:${SANS};font-size:10.5px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:${DARK.muted}">${label}</div>
        <div style="margin-top:8px;font-family:${SANS};font-size:28px;font-weight:700;letter-spacing:-.03em;line-height:1;color:${hi ? GOLD : DARK.head}">${value}</div>
      </div></td>`;
  const rows = [];
  for (let i = 0; i < tiles.length; i += 2) rows.push(`<tr>${cell(tiles[i])}${tiles[i + 1] ? cell(tiles[i + 1]) : '<td width="50%"></td>'}</tr>`);
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:2px 0 14px">${rows.join("")}</table>`;
};

// The report's own words (bold headings, "- " bullets, paragraphs), in the dark design.
const reportBody = (text) => {
  const inl = (t) => escapeHTML(t).replace(/\*\*(.+?)\*\*/g, `<strong style="color:${DARK.head}">$1</strong>`);
  const out = []; let list = null, first = true;
  const flush = () => { if (list && list.length) out.push(`<ul style="margin:0 0 16px;padding-left:20px;font-family:${SANS};font-size:15px;line-height:1.6;color:${DARK.body}">${list.map((x) => `<li style="margin-bottom:6px">${inl(x)}</li>`).join("")}</ul>`); list = null; };
  for (const raw of String(text || "").replace(/\r\n/g, "\n").split("\n")) {
    const line = raw.trim();
    if (!line) { flush(); continue; }
    const h = line.match(/^\*\*(.+?)\*\*:?$/);
    if (h) { flush(); out.push(`<div style="margin:${first ? "4px" : "22px"} 0 8px;font-family:${SANS};font-size:11px;font-weight:700;letter-spacing:.09em;text-transform:uppercase;color:${GOLD}">${escapeHTML(h[1])}</div>`); first = false; continue; }
    const li = line.match(/^[-*]\s+(.*)$/);
    if (li) { (list = list || []).push(li[1]); first = false; continue; }
    flush(); out.push(p(inl(line))); first = false;
  }
  flush();
  return out.join("");
};

export function renderReportEmail({ period = "weekly", text = "", client = {}, portalUrl = "", now = Date.now() } = {}) {
  const biz = client.name || "your business";
  const kind = period === "monthly" ? "monthly" : "weekly";
  const { tiles, paidTo } = reportStats(client, { period: kind, now });
  const when = new Date(now).toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "America/Phoenix" });
  const bodyHtml =
    h1(`Your ${kind} report`) +
    small(`${escapeHTML(biz)} &middot; ${escapeHTML(when)}`) +
    p(`Hi ${escapeHTML(firstName(client.contactName))}, here is where things stand.`) +
    statTiles(tiles) +
    (paidTo ? small(paidTo) : "") +
    rule() +
    reportBody(text) +
    (portalUrl ? button("Open Your Portal", portalUrl) : "") +
    signoff();
  return {
    subject: `Your ${kind} report for ${biz}`,
    html: emailShell({ preheader: `Your ${kind} numbers for ${biz}, and what we changed.`, bodyHtml }),
  };
}

// ── 🔴 THE INSTANT REPLY TO SOMEONE WHO FILLED IN THE CONTACT FORM ───────────────
// Bryson, 2026-10-07 ("add both of those things"): BoldLine sells instant lead follow-up, and
// its own contact form answered nobody. This goes out within a minute of the form (lead-arrival).
// Written the way he talks: no dashes, no promise of a time he might miss ("today" is wrong at
// 11pm), and an easy way to skip the wait. Replies reach bryson@ (sendEmail's reply_to).
// `recommended` is set when it came from the pricing quiz ("drop your email and we'll follow up
// with a plan"), so the reply names the starting point they were shown.
export function renderEnquiryAck({ name = "", bookUrl = "", recommended = "" } = {}) {
  const first = String(name || "").trim() ? firstName(name) : "";
  const rec = String(recommended || "").trim().slice(0, 120);
  const bodyHtml = (rec
    ? h1("Here's your starting point.") +
      p(`Based on your answers, we'd start you with the ${b(escapeHTML(rec))}. It's a starting point, not a quote. We confirm the right fit together.`) +
      p("I'll follow up within one business day with a plan for your business. Usually it's a lot sooner than that.")
    : h1(first ? `Got your message, ${escapeHTML(first)}.` : "Got your message.") +
      p("Thanks for reaching out to BoldLine Media. I read every message myself, and I'll get back to you within one business day. Usually it's a lot sooner than that.")) +
    p("If you'd rather not wait, grab a time on my calendar and we'll talk it through. It's free, and there's no pressure to sign anything.") +
    (bookUrl ? button("Pick a Time", bookUrl) : "") +
    small("Or just reply to this email. It comes straight to me.") +
    signoff();
  return {
    subject: rec ? "Your starting point with BoldLine Media" : first ? `Got your message, ${first}` : "Got your message",
    html: emailShell({ preheader: "I'll get back to you within one business day. Or pick a time that suits you.", bodyHtml }),
  };
}

export function renderClientEmail(type, ctx = {}) {
  const tpl = T[type];
  if (!tpl) throw new Error(`Unknown email type: ${type}`);
  const { subject, preheader, bodyHtml, footerNote } = tpl(ctx);
  return { subject, html: emailShell({ preheader, bodyHtml, footerNote: footerNote || (ctx.resultKind === "enquiry" ? WEB_FOOTER : undefined) }) };
}
