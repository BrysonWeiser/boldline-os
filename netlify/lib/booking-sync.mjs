// ── Connecting a business's website booking to its OWN booking dashboard (Bryson, 2026-12-22) ──
// "when i do build a way to book i can connect it to my other systems and dashboards/internal booking systems for my
// other businesses (for example for covet detailing i already have a booking system built and a dashboard ... i just
// need to build a booking system for the webiste where leads and random people go to so they can book through the
// website and then i need to be able to connect that website booking system to my dashboard booking system)".
//
// Two directions, one private key per business (`cl.bookingSync.secret`, made in the OS, pasted into the dashboard):
//
//   OUT  every website booking and every cancellation is POSTed to the dashboard's address (`cl.bookingSync.url`).
//   IN   the dashboard POSTs its own jobs to /booking-sync?token=<leadToken>, so the website never offers a time the
//        business is already booked through the dashboard, and it can cancel a website booking from its side.
//
// Both directions are signed the same way, so the dashboard writes ONE check:
//   X-BoldLine-Timestamp: <unix seconds>
//   X-BoldLine-Signature: sha256=<hex HMAC-SHA256(secret, `${timestamp}.${raw body}`)>
// and anything more than five minutes off is refused, so a captured request can't be replayed later.
//
// 🔴 STORE FIRST, SEND SECOND. The booking is saved in the OS before anything is sent; a dashboard that is down never
// costs a booking, and the failure is written on the booking so the OS can show it and send it again.
// 🔴 The detailing business's code lives in its OWN repository and its own Claude sessions (KB github-two-businesses).
// Nothing here reaches into it: this is a published contract its side implements (the "Copy setup steps for your
// dashboard" button on the OS booking card, `bsInstructions` in index.html, hands it to that session).

export const SYNC_TIMEOUT_MS = 6000;
export const SYNC_MAX_SKEW_S = 300;
export const MAX_EXTERNAL_BUSY = 500;
export const SYNC_EVENTS = ["booking.created", "booking.cancelled", "booking.test"];

const str = (v, n) => String(v == null ? "" : v).replace(/\s+/g, " ").trim().slice(0, n);

// Only a full https address: a booking carries a customer's name, phone and address.
export function syncTarget(cl) {
  const s = (cl && cl.bookingSync) || {};
  if (s.on === false) return null;
  const raw = String(s.url || "").trim();
  if (!raw) return null;
  let u;
  try { u = new URL(raw); } catch (e) { return null; }
  if (u.protocol !== "https:") return null;
  const secret = String(s.secret || "");
  if (secret.length < 24) return null;
  return { url: u.toString(), secret };
}
// Inbound needs only the key: a dashboard can send its jobs before (or without) taking website bookings.
export const syncSecretOf = (cl) => { const k = String(((cl && cl.bookingSync) || {}).secret || ""); return k.length >= 24 ? k : ""; };

export async function hmacHex(message, secret) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(String(secret)), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(message));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
export async function signSync(bodyText, secret, nowMs = Date.now()) {
  const ts = String(Math.floor(nowMs / 1000));
  return { "X-BoldLine-Timestamp": ts, "X-BoldLine-Signature": `sha256=${await hmacHex(`${ts}.${bodyText}`, secret)}` };
}
const sameHex = (a, b) => {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
};
// The check the dashboard's requests must pass. Returns a reason, or "" when it is genuine.
export async function verifySync(headers, bodyText, secret, nowMs = Date.now()) {
  if (!secret) return "This business has no connection key yet. Make one in the OS first.";
  const get = (k) => (headers && typeof headers.get === "function" ? headers.get(k) : (headers || {})[k] || (headers || {})[k.toLowerCase()]) || "";
  const ts = String(get("x-boldline-timestamp")).trim();
  const sig = String(get("x-boldline-signature")).trim().replace(/^sha256=/i, "");
  if (!/^\d{9,11}$/.test(ts) || !sig) return "Missing signature.";
  if (Math.abs(Math.floor(nowMs / 1000) - Number(ts)) > SYNC_MAX_SKEW_S) return "The timestamp is more than five minutes off.";
  return sameHex(sig.toLowerCase(), await hmacHex(`${ts}.${bodyText}`, secret)) ? "" : "The signature does not match. Check the connection key.";
}

// What the dashboard receives. Flat and stable: it maps these once and never thinks about them again.
export function syncPayload(cl, booking, event, nowMs = Date.now()) {
  const b = booking || {};
  const tz = str(((cl && cl.booking) || {}).tz, 60) || "America/Phoenix";
  const dep = b.deposit || null;
  return {
    event, source: "boldline-website", sentAt: new Date(nowMs).toISOString(),
    business: str(cl && cl.name, 120),
    booking: {
      id: str(b.id, 80), status: event === "booking.cancelled" ? "cancelled" : str(b.status, 20) || "booked",
      packageId: str(b.packageId, 40), packageName: str(b.packageName, 80), price: str(b.price, 30),
      addons: (Array.isArray(b.addons) ? b.addons : []).map((a) => ({ id: str(a && a.id, 40), name: str(a && a.name, 80), price: str(a && a.price, 30), minutes: Number(a && a.minutes) || 0 })),
      // The car, the VIP plan and the answers to the business's own questions (Bryson, 2026-12-29, for the Covet
      // dashboard). Each is left out when the booking has none; "price" is the total.
      ...(b.vehicle ? { vehicle: { size: str(b.vehicle.size, 60), year: str(b.vehicle.year, 12), make: str(b.vehicle.make, 40), model: str(b.vehicle.model, 40), color: str(b.vehicle.color, 30) } } : {}),
      ...(b.vip ? { vip: str(b.vip, 20) } : {}),
      ...(Array.isArray(b.details) && b.details.length ? { details: b.details.map((x) => ({ label: str(x && x.label, 100), value: str(x && x.value, 500) })) } : {}),
      minutes: Number(b.minutes) || 0, start: str(b.start, 40), end: str(b.end, 40), timezone: tz,
      name: str(b.name, 120), phone: str(b.phone, 40), email: str(b.email, 160), address: str(b.address, 240), notes: str(b.notes, 800),
      deposit: dep ? { amount: str(dep.amount, 20), kind: str(dep.kind, 10) || "deposit", paid: !!dep.paid, link: str(dep.link, 500) } : null,
      createdAt: str(b.createdAt, 40),
      ...(event === "booking.cancelled" ? { cancelledAt: str(b.cancelledAt, 40) || new Date(nowMs).toISOString() } : {}),
    },
  };
}

// Obviously fake to a human reading it on the other end, and marked as a test so the dashboard can skip saving it.
export const testBooking = (nowMs = Date.now()) => ({
  id: `boldline-test-${nowMs}`, status: "booked", packageId: "test", packageName: "Connection test", price: "", minutes: 60,
  start: new Date(nowMs + 864e5).toISOString(), end: new Date(nowMs + 864e5 + 36e5).toISOString(),
  name: "BoldLine Test Booking", phone: "+15555550100", email: "test@boldlinemedia.com", address: "", notes: "A connection test from BoldLine OS. Nothing to do.",
  deposit: null, createdAt: new Date(nowMs).toISOString(),
});

const retryable = (status) => !status || status === 408 || status === 429 || (status >= 500 && status < 600);

// Sends one event. NEVER throws: the customer already has their booking. Returns what happened, to write on the booking.
export async function sendBookingEvent(cl, booking, event, { fetchImpl = fetch, nowMs = Date.now() } = {}) {
  const target = syncTarget(cl);
  if (!target) return null;
  const bodyText = JSON.stringify(syncPayload(cl, booking, event, nowMs));
  let last = { ok: false };
  for (let attempt = 1; attempt <= 2; attempt++) {
    let status = 0, error = "";
    try {
      const headers = { "content-type": "application/json", "X-BoldLine-Event": event, ...(await signSync(bodyText, target.secret, nowMs)) };
      const res = await fetchImpl(target.url, { method: "POST", headers, body: bodyText, signal: AbortSignal.timeout(SYNC_TIMEOUT_MS) });
      status = res.status;
      if (res.ok) return { ok: true, status, attempts: attempt, at: new Date().toISOString() };
      error = status === 401 || status === 403 ? "Your dashboard refused the key (it doesn't match)." : `Your dashboard answered ${status}.`;
    } catch (e) {
      error = e && e.name === "TimeoutError" ? "Your dashboard took too long to answer." : "Could not reach your dashboard.";
    }
    last = { ok: false, status: status || undefined, attempts: attempt, error, at: new Date().toISOString() };
    if (!retryable(status)) break;
  }
  return last;
}

// ── IN: what the dashboard sends ─────────────────────────────────────────────
//   { "action": "replace", "busy": [{ "id": "job_1", "start": ISO, "end": ISO, "note": "..." }, ...] }   every upcoming job
//   { "action": "add",     "busy": [ ... ] }                                                            add or update by id
//   { "action": "remove",  "ids": ["job_1"] }                                                           drop those jobs
//   { "action": "cancel",  "ids": ["<website booking id>"] }                                            cancel a website booking
// Past jobs are dropped (they block nothing). A job whose id is one of the website's own bookings is ignored, so a
// dashboard that echoes website bookings back as its own jobs never holds the time twice or after a cancel.
const cleanBusy = (list, ownIds, nowMs) => (Array.isArray(list) ? list : [])
  .map((x) => ({ id: str(x && x.id, 80), start: str(x && x.start, 40), end: str(x && x.end, 40), note: str(x && x.note, 120) }))
  .filter((x) => x.id && !ownIds.has(x.id) && Date.parse(x.start) && Date.parse(x.end) > Date.parse(x.start) && Date.parse(x.end) > nowMs
    && Date.parse(x.end) - Date.parse(x.start) <= 14 * 864e5);

export function applySync(cl, msg, nowMs = Date.now()) {
  const m = msg || {};
  const action = String(m.action || "");
  const bookings = Array.isArray(cl && cl.bookings) ? cl.bookings : [];
  const ownIds = new Set(bookings.map((b) => b && b.id).filter(Boolean));
  const current = cleanBusy(cl && cl.externalBusy, ownIds, nowMs);
  const ids = new Set((Array.isArray(m.ids) ? m.ids : []).map((x) => str(x, 80)).filter(Boolean));
  if (action === "replace") return { externalBusy: cleanBusy(m.busy, ownIds, nowMs).slice(0, MAX_EXTERNAL_BUSY), cancelled: [] };
  if (action === "add") {
    const add = cleanBusy(m.busy, ownIds, nowMs), addIds = new Set(add.map((x) => x.id));
    return { externalBusy: [...current.filter((x) => !addIds.has(x.id)), ...add].slice(0, MAX_EXTERNAL_BUSY), cancelled: [] };
  }
  if (action === "remove") return { externalBusy: current.filter((x) => !ids.has(x.id)), cancelled: [] };
  if (action === "cancel") return { externalBusy: current, cancelled: bookings.filter((b) => b && ids.has(b.id) && b.status !== "cancelled").map((b) => b.id) };
  return { error: "Unknown action. Use replace, add, remove or cancel." };
}
