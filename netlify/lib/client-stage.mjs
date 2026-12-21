// A client's campaign stage, worked out from what has actually happened.
//
// Bryson, 2026-12-20 (portal screenshot, Springbok at "Onboarding 1/8"): "wouldnt they be at a higher stage than this?"
// then "Make stages automatic". The stage was a field he set by hand in Edit, and nothing ever moved it, so a client whose
// ads were running could still read "Onboarding" in their own portal.
//
// 🔴 FACTS, NEVER A TIMER (same rule as the bot pipeline, KB pipeline-auto-advance). Each stage is earned by something the
// record can show: intake filled in, research run, a page or campaign built, something waiting on approval, ads switched on,
// ads that have spent for 30 days. A clock that walks the stage forward would tell a client "Optimizing" while nothing
// happened, which is worse than an honest "Onboarding".
// 🔴 ONLY FORWARD, AND HIS PICK STILL COUNTS. The stage shown is the later of what he picked and what the facts show, so a
// later stage he chose by hand (Scaling is a business call the record can't see) stays, and the facts can never drag a
// client backwards. "Paused" picked by hand always wins. KB client-stage-auto.
//
// Copied verbatim into index.html between the mirror markers (the OS can't import modules); verify-client-stage pins it.

// CLIENT-STAGE-MIRROR-START
const STAGE_ORDER = ["onboarding", "research", "building", "review", "active", "optimizing", "scaling"];
const STAGE_RUN_DAYS = 30;   // ads that have spent for this long are being optimised, not just launched
function autoStage(cl, now) {
  cl = cl || {};
  const t = now ? new Date(now).getTime() : Date.now();
  const perf = cl.adPerf || {}, tot = perf.totals || {}, g = perf.google || {}, m = perf.meta || {};
  const live = Number(tot.liveCampaigns != null ? tot.liveCampaigns : (Number(g.live || 0) + Number(m.live || 0))) > 0;
  const built = Number(g.campaigns || 0) + Number(m.campaigns || 0) > 0 || live;
  const spend = Number(tot.spend30d || 0) > 0;
  // When we first saw a campaign spending: a floor on how long the ads have run (campaign-runtime.mjs).
  const since = Object.values(perf.runtime || {}).map((e) => (e && e.since ? new Date(e.since).getTime() : NaN)).filter((x) => isFinite(x));
  const days = since.length ? Math.floor((t - Math.min(...since)) / 864e5) : 0;
  const w = cl.website || {}, wc = w.content || {};
  const siteWords = Array.isArray(wc.services) && wc.services.some((x) => x && x.name);
  const siteOnly = !built && !(cl.landingPage && cl.landingPage.headline) && (siteWords || !!w.published);
  const asks = (Array.isArray(cl.approvals) ? cl.approvals : []).filter((a) => a && a.status === "pending" && ["landing_page", "campaign", "website"].includes(a.kind));
  const mr = cl.marketResearch || {}, bv = cl.brandVoice || {};
  const r = (id, why) => ({ id, why });
  if (live && spend && days >= STAGE_RUN_DAYS) return r("optimizing", `Ads have been running for ${days} days`);
  if (live) return r("active", spend ? "Ads are live and spending" : "Ads are switched on");
  if (siteOnly && w.published) return r("active", "Their website is live");
  if (asks.length) return r("review", asks.some((a) => a.kind === "campaign") ? "Ads are waiting on approval" : asks.some((a) => a.kind === "website") ? "Their website is waiting on approval" : "The landing page is waiting on approval");
  if (built) return r("review", "Ads are built and ready to switch on");
  if (siteWords) return r("building", "Their website is written");
  if (cl.landingPage && cl.landingPage.headline) return r("building", "The landing page is drafted");
  if (cl.intakeComplete || mr.status === "running" || mr.status === "done" || (bv.competitors && bv.differentiator)) return r("research", cl.intakeComplete ? "Intake is complete" : "Competitor research has started");
  return r("onboarding", "Getting their details in");
}
// The stage to show: "Paused" picked by hand wins; otherwise the later of his pick and the facts.
function stageOf(cl, now) {
  const set = String((cl && cl.stage) || "onboarding");
  if (set === "paused") return "paused";
  const a = autoStage(cl, now).id, i = STAGE_ORDER.indexOf(set);
  return i > STAGE_ORDER.indexOf(a) ? set : a;
}
// CLIENT-STAGE-MIRROR-END
export { STAGE_ORDER, STAGE_RUN_DAYS, autoStage, stageOf };
