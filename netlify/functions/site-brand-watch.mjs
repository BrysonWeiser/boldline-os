// Every morning: read the colours, logo and fonts off each client's OWN current website, so their landing page (and any
// website preview) is in their colours without anyone pressing anything (Bryson, 2026-11-30: "The landing pages also
// need to take the colors from any existing websites or branding they have published"). KB landing-contact-ways.
//
// Before this, a client's own site was only read when BoldLine built a website or a demo for them, so an ads-only
// client with a perfectly good site got a landing page in a default colour. Now any client with a current site of
// their own (currentSiteOf: never social profiles, directories, BoldLine or our own hosted site once it's live) is read
// once, then again every 30 days. At most 8 a morning, so a slow site can't hold the job up. The result is saved as
// `siteBrand` (server-owned); anything set by hand (Brand kit, typed colour) still wins everywhere it is read.
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "../lib/supabase-url.mjs";
import { loadAllClients } from "../lib/report-shared.mjs";
import { withFailureAlert } from "../lib/alerts-shared.mjs";
import { brandFromSite, currentSiteOf } from "../lib/brand-scrape.mjs";
import { saveSiteBrand } from "./demo-site-background.mjs";

export const PER_RUN = 8, EVERY_DAYS = 30;

// Pure: which clients are due a read, oldest first. A read that found nothing is remembered too (`siteBrandTried`), so
// a site with no usable colours isn't fetched again every morning.
export function dueForRead(rows, now = Date.now()) {
  const stale = (iso) => !iso || now - Date.parse(iso) >= EVERY_DAYS * 864e5;
  return (rows || [])
    .filter((r) => r && r.data && !r.data.demo && currentSiteOf(r.data) && stale(r.data.siteBrand && r.data.siteBrand.at) && stale(r.data.siteBrandTried))
    .sort((a, b) => Date.parse((a.data.siteBrand && a.data.siteBrand.at) || 0) - Date.parse((b.data.siteBrand && b.data.siteBrand.at) || 0))
    .slice(0, PER_RUN);
}

export async function runSiteBrandWatch(db, rows, { read = brandFromSite, save = saveSiteBrand, now = new Date() } = {}) {
  const due = dueForRead(rows, now.getTime());
  let saved = 0, empty = 0;
  for (const r of due) {
    let brand = null;
    try { brand = await read(currentSiteOf(r.data)); } catch (e) { brand = null; }
    if (brand) { if (await save(db, r.id, brand)) saved++; continue; }
    empty++;
    // Remember the empty read on a fresh copy of the record, touching only this one key.
    try { const { data: f } = await db.from("clients").select("data").eq("id", r.id).maybeSingle();
      if (f && f.data) await db.from("clients").update({ data: { ...f.data, siteBrandTried: now.toISOString() }, updated_at: now.toISOString() }).eq("id", r.id); } catch (e) {}
  }
  return { checked: due.length, saved, empty };
}

const handler = async () => {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return new Response("not configured", { status: 200 });
  const db = createClient(SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
  const rows = await loadAllClients(db, "site-brand-watch");
  const res = await runSiteBrandWatch(db, rows);
  const line = `site-brand-watch: read ${res.checked}, saved ${res.saved}, nothing usable ${res.empty}`; console.log(line);
  return new Response(line, { status: 200 });
};
export default withFailureAlert("site-brand-watch", handler);
