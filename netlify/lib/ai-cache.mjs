// 🔴 WHAT A BOT HAS ALREADY READ IS REREAD FROM THE CACHE (Bryson, 2026-12-31: "Cut the AI costs").
//
// For the bots that search the web this is the biggest saving there is. A search runs as a loop on the API's side, and
// every step of that loop reads everything so far again (the instructions, the ask, every result found), all of it billed
// as fresh input. Once a request turns caching on, the API keeps a copy after each search, so the next step rereads
// those results at a tenth of the price or less. The top-level point lands at the end of whatever is sent, so a request
// resumed after pause_turn rereads all of it too, and the instructions get a point of their own, so batches sent one
// after another (Lead Scout checks businesses a few at a time) share them. Five minutes: each step follows the last
// within seconds. Two points of our own; the API allows four.
//
// A request the API turns down over the cache is sent again without it, at once. Caching saves money; it must never be
// the reason a bot stops working.
export const CACHE_5M = { type: "ephemeral" };

export function withCache(req) {
  const out = { ...req, cache_control: CACHE_5M };
  if (typeof req.system === "string" && req.system.trim()) out.system = [{ type: "text", text: req.system, cache_control: CACHE_5M }];
  return out;
}

export const cacheRefused = (e) => !!(e && e.status === 400 && /cache/i.test(String((e && e.message) || "")));

// send(request) makes the call and returns the finished message (for a stream: stream(r).finalMessage()).
export async function sendCached(send, req, label = "ai") {
  try { return await send(withCache(req)); }
  catch (e) {
    if (!cacheRefused(e)) throw e;
    console.error(`${label}: sent again without caching:`, String(e.message || "").slice(0, 300));
    return send(req);
  }
}
