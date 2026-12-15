// Copies, not approvals (KB live-copies). Shared by the portal and the alert watcher; index.html keeps a mirror
// (liveCopies / isMoneyAsk / askRetired) that verify-live-copies runs side by side with this one.
//
// Every client except the house account gets a COPY of new ads and landing pages instead of being asked to approve
// them, UNLESS that client wants to see them first. Bryson, 2026-12-14: "make a quick toggle button for sending the
// landing page for approval and one for sending the ads for approval if the client wants it because Brendon wants to
// see the landing pages before they go live". So two switches on the record:
//   approveLanding: true  -> landing pages wait for the client's OK (the old flow, for pages only)
//   approveAds: true      -> new ads wait for the client's OK (the old flow, for ads only)
//   keepApprovals: true   -> both (the older single switch, still honoured)
// Money needs their yes whatever the switches say: a `budget` ask, or a campaign ask that carries `monthly`.
//
// 🔴 A look-at-it ask for something now on copies is RETIRED, not deleted: kept on the record as history, but the
// portal does not show it, nobody chases it, and it does not hold a launch.
export const copiesFor = (cl, what) => {
  if (!cl || cl.internal || cl.keepApprovals) return false;
  if (what === "landing") return !cl.approveLanding;
  if (what === "ads") return !cl.approveAds;
  return true; // the budget rule: applies to every client on copies at all
};
export const liveCopiesOf = (cl) => copiesFor(cl);
export const isMoneyAsk = (a) => !!a && (a.kind === "budget" || Number(a.monthly) > 0);
export const askRetired = (cl, a) => !!a && !isMoneyAsk(a)
  && ((a.kind === "landing_page" && copiesFor(cl, "landing")) || (a.kind === "campaign" && copiesFor(cl, "ads")));
export const openAsks = (cl) => (Array.isArray(cl && cl.approvals) ? cl.approvals : []).filter((a) => a && !askRetired(cl, a));
// The Review tab's one-line explanation, in the client's words, for whichever switches are on.
export const reviewLine = (cl) => {
  const page = copiesFor(cl, "landing"), ads = copiesFor(cl, "ads");
  if (!copiesFor(cl)) return "Approve what we've prepared, or ask for changes. Nothing goes live without your OK.";
  if (page && ads) return "Anything that changes what you spend waits here for your OK. Your new ads and landing pages we just send you a copy of when they go live.";
  if (!page && !ads) return "Your new ads and landing pages wait here for your OK before they go live, and so does anything that changes what you spend.";
  return page
    ? "Your new ads wait here for your OK before they go live, and so does anything that changes what you spend. Your new landing pages we just send you a copy of."
    : "Your new landing pages wait here for your OK before they go live, and so does anything that changes what you spend. Your new ads we just send you a copy of.";
};
export const reviewEmpty = (cl) => copiesFor(cl, "landing") && copiesFor(cl, "ads")
  ? "If we ever want to spend more than your agreement says, it'll show up here for you to approve first."
  : "When we have something for you, like your new landing page, it'll show up here for you to approve.";
