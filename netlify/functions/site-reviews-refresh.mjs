// Every morning (8:51am Phoenix, after the review-reply bot at 8:41): for each website set to show the MOST RECENT
// reviews, read their newest Google reviews and keep them on the record (cl.googleReviews), so the website's Reviews
// section moves on by itself as new ones come in (Bryson, 2026-12-17). Reads Google, writes only that one key, publishes
// nothing anywhere else. KB website-reviews-mode.
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "../lib/supabase-url.mjs";
import { loadAllClients } from "../lib/report-shared.mjs";
import { withFailureAlert } from "../lib/alerts-shared.mjs";
import { gbpReady, loadConn, accessToken, listReviews } from "../lib/gbp.mjs";
import { googleListing } from "../lib/online-facts.mjs";
import { refreshRecent } from "../lib/recent-reviews.mjs";

export const wantsRecent = (cl) => !!(cl && cl.website && cl.website.reviewMode === "recent" && !cl.internal);

// Where the reviews come from: their linked Google profile when the OS has a Google connection, else the public listing.
export async function recentDeps(db) {
  let tok = null;
  try { if (gbpReady() && (await loadConn(db))) tok = await accessToken(db); } catch (e) { tok = null; }
  return {
    profile: tok ? async (cl) => (await listReviews(tok, cl.gbp, 50)).reviews : null,
    listing: async (cl) => { const g = await googleListing(cl); return g.ok ? g.dated : null; },
  };
}

// Refresh one client and save it: a fresh read of the row, only googleReviews changes, so nothing he saved is undone.
export async function refreshAndSave(db, id, cl, deps, now = Date.now()) {
  const r = await refreshRecent(cl, deps, now);
  if (!r.googleReviews || r.why) return r;
  const { data: f } = await db.from("clients").select("data").eq("id", id).maybeSingle();
  const d0 = (f && f.data) || cl;
  await db.from("clients").update({ data: { ...d0, googleReviews: r.googleReviews }, updated_at: new Date(now).toISOString() }).eq("id", id);
  return r;
}

const handler = async () => {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return new Response("not configured", { status: 200 });
  const db = createClient(SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
  const rows = (await loadAllClients(db, "site-reviews-refresh")).filter((r) => wantsRecent(r.data));
  if (!rows.length) return new Response("site-reviews-refresh: no website shows the most recent reviews", { status: 200 });
  const deps = await recentDeps(db);
  const out = [];
  for (const r of rows) {
    try { const x = await refreshAndSave(db, r.id, r.data, deps); out.push(`${r.data.name}: ${x.why || `${x.found} review(s)${x.changed ? ", updated" : ""}`}`); }
    catch (e) { out.push(`${r.data.name}: ${e.message}`); }
  }
  const line = `site-reviews-refresh: ${out.join(" | ")}`; console.log(line);
  return new Response(line, { status: 200 });
};
export default withFailureAlert("site-reviews-refresh", handler);
