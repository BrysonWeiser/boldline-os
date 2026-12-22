// The connection between a business's website booking and its OWN booking dashboard (../lib/booking-sync.mjs).
//
// From the business's dashboard (signed with the business's connection key, no login):
//   POST /booking-sync?token=<leadToken>   { action: "replace" | "add" | "remove" | "cancel", busy?: [...], ids?: [...] }
//
// From the OS (Bryson signed in):
//   POST /.netlify/functions/booking-sync  { op: "test", clientId }                         send a test booking
//   POST /.netlify/functions/booking-sync  { op: "send", clientId, bookingId, event? }      send (or send again) one booking;
//                                                                                           the OS writes the result itself
//
// 🔴 A TEST NEVER TOUCHES THE RECORD: there is no booking to stamp, so the answer goes straight back to the screen.
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "../lib/report-shared.mjs";
import { verifySync, applySync, syncSecretOf, syncTarget, sendBookingEvent, testBooking, SYNC_EVENTS } from "../lib/booking-sync.mjs";

const HEAD = { "content-type": "application/json", "cache-control": "no-store" };
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: HEAD });
const nowStamp = () => new Date().toISOString();

async function fromDashboard(db, req, token) {
  const bodyText = await req.text();
  if (bodyText.length > 200000) return json({ ok: false, error: "Too large." }, 413);
  const { data: row, error } = await db.from("clients").select("id, data").eq("data->>leadToken", token).maybeSingle();
  if (error) return json({ ok: false, error: "Try again in a moment." }, 500);
  if (!row) return json({ ok: false, error: "Unknown business." }, 404);
  const why = await verifySync(req.headers, bodyText, syncSecretOf(row.data));
  if (why) return json({ ok: false, error: why }, 401);
  let msg;
  try { msg = JSON.parse(bodyText || "{}"); } catch (e) { return json({ ok: false, error: "Invalid JSON." }, 400); }
  const out = applySync(row.data, msg);
  if (out.error) return json({ ok: false, error: out.error }, 400);
  const cancelled = new Set(out.cancelled);
  const at = nowStamp();
  const cur = row.data;
  const next = {
    ...cur,
    externalBusy: out.externalBusy,
    bookings: (cur.bookings || []).map((b) => (b && cancelled.has(b.id) ? { ...b, status: "cancelled", cancelledAt: at, cancelledBy: "dashboard" } : b)),
    bookingSync: { ...(cur.bookingSync || {}), inboundAt: at, inboundCount: out.externalBusy.length },
    ...(cancelled.size ? { commLog: [{ date: new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }), note: `Your booking dashboard cancelled ${cancelled.size} website booking${cancelled.size === 1 ? "" : "s"}.`, cat: "update", ts: Date.now() }, ...(cur.commLog || [])] } : {}),
  };
  const { error: upErr } = await db.from("clients").update({ data: next, updated_at: at }).eq("id", row.id);
  if (upErr) return json({ ok: false, error: "Could not save. Send it again." }, 500);
  return json({ ok: true, busy: out.externalBusy.length, cancelled: [...cancelled] });
}

async function fromOS(db, req) {
  const jwt = (req.headers.get("authorization") || "").replace(/^Bearer /, "");
  if (!jwt) return json({ ok: false, error: "Not signed in." }, 401);
  const { data: u, error: authErr } = await db.auth.getUser(jwt);
  if (authErr || !u || !u.user) return json({ ok: false, error: "Not signed in." }, 401);
  let body = {};
  try { body = await req.json(); } catch (e) { body = {}; }
  const { data: row, error } = await db.from("clients").select("id, data").eq("id", String(body.clientId || "")).maybeSingle();
  if (error || !row) return json({ ok: false, error: "No such business." }, 404);
  const cl = row.data || {};
  if (!syncTarget(cl)) return json({ ok: false, error: "Add your dashboard's address (starting https://) and make a connection key first." }, 400);

  if (body.op === "test") {
    const r = await sendBookingEvent(cl, testBooking(), "booking.test");
    return json({ ok: !!(r && r.ok), status: (r && r.status) || null, error: r && !r.ok ? r.error : "" });
  }
  if (body.op === "send") {
    const b = (cl.bookings || []).find((x) => x && x.id === String(body.bookingId || ""));
    if (!b) return json({ ok: false, error: "That booking is gone." }, 404);
    const event = SYNC_EVENTS.includes(body.event) ? body.event : b.status === "cancelled" ? "booking.cancelled" : "booking.created";
    const r = await sendBookingEvent(cl, b, event);
    // 🔴 NO WRITE HERE. The OS sends this right after saving a cancel, and a re-read could predate that save and undo
    // the cancel. The OS stamps the result onto the booking itself.
    return json({ ok: !!(r && r.ok), sync: r, error: r && !r.ok ? r.error : "" });
  }
  return json({ ok: false, error: "Unknown request." }, 400);
}

export default async (req) => {
  if (req.method !== "POST") return json({ ok: false, error: "Method not allowed" }, 405);
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return json({ ok: false, error: "Not configured." }, 500);
  const db = createClient(SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
  const token = String(new URL(req.url).searchParams.get("token") || "");
  if (token) return token.length > 80 ? json({ ok: false, error: "Unknown business." }, 404) : fromDashboard(db, req, token);
  return fromOS(db, req);
};
