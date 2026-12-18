// Owner-only website editor tools that must NOT ship with the client websites (sites/functions/website.mjs reuses
// site.mjs, and everything site.mjs imports goes out with every client's site). So the AI writer and the Google reviews
// refresh live here, reached only from the OS.
//
//   POST { action:"write", clientId, spot, current, max, paragraphs?, person? }   "Write it for me" (KB site-write).
//        Read only: returns the words; the OS puts them in the draft and nothing changes until he presses Save.
//   POST { action:"recent-reviews", clientId }   "Check Google now" (KB website-reviews-mode). Writes only googleReviews.
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "../lib/supabase-url.mjs";
import { writeSpot } from "../lib/site-write.mjs";
import { recentDeps, refreshAndSave } from "./site-reviews-refresh.mjs";

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

async function owner(req, supabase) {
  const h = req.headers.get("authorization") || "";
  const jwt = h.startsWith("Bearer ") ? h.slice(7) : "";
  if (!jwt) return false;
  const { data, error } = await supabase.auth.getUser(jwt);
  return !error && !!(data && data.user);
}

export default async (req) => {
  if (req.method !== "POST") return json({ ok: false, error: "POST only" }, 405);
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return json({ ok: false, error: "Missing SUPABASE_SERVICE_ROLE_KEY" }, 500);
  const supabase = createClient(SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
  if (!(await owner(req, supabase))) return json({ ok: false, error: "Not authenticated" }, 401);
  let body;
  try { body = JSON.parse((await req.text()) || "{}"); } catch { return json({ ok: false, error: "Invalid JSON" }, 400); }
  const id = String(body.clientId || "");
  const { data: row, error } = await supabase.from("clients").select("data").eq("id", id).maybeSingle();
  if (error || !row || !row.data) return json({ ok: false, error: "Client not found" }, 404);
  if (body.action === "write") {
    // Reviews are the customers' own words: never written by the AI.
    if (/review/i.test(String(body.spot || ""))) return json({ ok: false, error: "Reviews are your customers' own words, so they're never written by the AI." }, 400);
    try { return json({ ok: true, text: await writeSpot(row.data, body) }); }
    catch (e) { return json({ ok: false, error: e.message || "The writer didn't answer just now. Try again." }, 502); }
  }
  if (body.action === "recent-reviews") {
    const r = await refreshAndSave(supabase, id, row.data, await recentDeps(supabase));
    if (r.why) return json({ ok: false, error: `${r.why} The website keeps the reviews you picked until it can.` }, 502);
    return json({ ok: true, googleReviews: r.googleReviews });
  }
  return json({ ok: false, error: "Unknown action" }, 400);
};
