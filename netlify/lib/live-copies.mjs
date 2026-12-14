// Copies, not approvals (KB live-copies). Shared by the portal and the alert watcher; index.html keeps a mirror
// (liveCopies / isMoneyAsk / askRetired) that verify-live-copies runs side by side with this one.
//
// Every client except the house account and anyone marked `keepApprovals` gets a COPY of new ads and landing pages
// instead of being asked to approve them. Only money still needs their yes: a `budget` ask, or a campaign ask that
// carries `monthly` (the bigger monthly amount it would take them to).
//
// 🔴 A "look at your new ads / page" ask sent BEFORE the change is RETIRED, not deleted: it stays on the record as
// history, but the portal does not show it, nobody chases it, and it does not hold a launch. Bryson, 2026-12-14:
// "the emails that nudge me and the clients that the client hasn't approved the landing page or ads etc doesn't go
// out because there is nothing for them to approve".
export const liveCopiesOf = (cl) => !!cl && !cl.internal && !cl.keepApprovals;
export const isMoneyAsk = (a) => !!a && (a.kind === "budget" || Number(a.monthly) > 0);
export const askRetired = (cl, a) => liveCopiesOf(cl) && !!a && (a.kind === "landing_page" || a.kind === "campaign") && !isMoneyAsk(a);
export const openAsks = (cl) => (Array.isArray(cl && cl.approvals) ? cl.approvals : []).filter((a) => a && !askRetired(cl, a));
