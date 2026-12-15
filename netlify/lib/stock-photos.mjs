// Stock photos for a website until the client sends their own. Kept on its own so the website server (site.mjs) can
// use it without pulling in the site writer (verify-sites-split, verify-demo-host). KB website-builder.
// Background photos until the client sends real ones. Pexels' own image host only.
export async function stockPhotos(niche, key = process.env.PEXELS_API_KEY, fetchImpl = fetch) {
  if (!key) return [];
  const q = `${String(niche || "small business").trim()} professional at work`;
  try {
    const r = await fetchImpl(`https://api.pexels.com/v1/search?query=${encodeURIComponent(q)}&per_page=24&orientation=landscape`, { headers: { Authorization: key } });
    if (!r.ok) return [];
    const d = await r.json();
    // Twelve different photos, not four, so no page has to show one twice (Bryson, 2026-12-14, KB website-builder).
    const seen = new Set();
    return (d.photos || []).filter((p) => p && p.src && /^https:\/\/images\.pexels\.com\//.test(p.src.large2x || ""))
      .filter((p) => { const k = String(p.id || p.src.large2x.split("?")[0]); if (seen.has(k)) return false; seen.add(k); return true; })
      .slice(0, 12).map((p) => ({ url: p.src.large2x, alt: String(p.alt || "").slice(0, 80), credit: String(p.photographer || "").slice(0, 60), source: "pexels" }));
  } catch { return []; }
}
