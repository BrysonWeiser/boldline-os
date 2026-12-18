// Every morning (9:01am Phoenix, 16:01 UTC): every LIVE client website is rendered and read back, and if anything that
// should show isn't there (a service, a review, a story paragraph, a person, the phone number) Bryson gets one alert
// naming the site and what's missing (Bryson, 2026-12-17: "make a safety check to make sure it always is especially for
// sites that are made live"). Reads only; changes nothing. The same check runs before "Put it live" (website-deal).
// KB site-everything-shown.
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "../lib/supabase-url.mjs";
import { loadAllClients } from "../lib/report-shared.mjs";
import { withFailureAlert, dispatchAlert } from "../lib/alerts-shared.mjs";
import { siteMissing } from "../lib/site-render.mjs";

export function sweep(rows) {
  const bad = [];
  for (const r of rows) {
    const cl = r.data || {};
    if (!cl.website || !cl.website.published || !cl.website.content || cl.internal) continue;
    let miss; try { miss = siteMissing(cl, { theme: cl.website.theme }); } catch (e) { miss = [`It couldn't be checked (${e.message}).`]; }
    if (miss.length) bad.push({ name: cl.name || "A client", miss });
  }
  return bad;
}

const handler = async () => {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return new Response("not configured", { status: 200 });
  const db = createClient(SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
  const bad = sweep(await loadAllClients(db, "site-health"));
  if (bad.length) await dispatchAlert({ severity: "amber", title: `Something is missing from ${bad.length === 1 ? `${bad[0].name}'s live website` : `${bad.length} live websites`}`,
    body: `${bad.map((b) => `${b.name}:\n${b.miss.map((m) => `- ${m}`).join("\n")}`).join("\n\n")}\n\nOpen the client's Website tab in the OS to see it. Send Claude this message and it gets fixed.` });
  const line = `site-health: ${bad.length ? bad.map((b) => `${b.name} (${b.miss.length})`).join(", ") : "every live site complete"}`;
  console.log(line); return new Response(line, { status: 200 });
};
export default withFailureAlert("site-health", handler);
