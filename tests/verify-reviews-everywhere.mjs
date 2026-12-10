// Every review he has shows on BOTH the website and the landing page (KB review-format).
// Bryson, 2026-12-09, Springbok's website Reviews page empty: "even when reviews are added there isnt any showing please
// fix that and make sure its fixed for real live websites as well". The landing page read `cl.reviews` (typed lines),
// the website read only `website.reviews`, so reviews typed for one never reached the other.
import { reviewsOf, parseReviewLine } from "../netlify/lib/review-format.mjs";
import { renderSite } from "../netlify/lib/site-render.mjs";
import { renderLandingPage } from "../netlify/functions/landing.mjs";
import { LANDING_DEMOS } from "../scripts/site-showcase-demo.mjs";
let pass = 0, fail = 0;
const ok = (n, c, why = "") => { if (c) pass++; else { fail++; console.log("  FAIL ", n, why ? `(${why})` : ""); } };

ok("typed line with a spaced hyphen", JSON.stringify(parseReviewLine("Fixed my back in two visits. - Susie K.")) === JSON.stringify({ text: "Fixed my back in two visits.", name: "Susie K." }), JSON.stringify(parseReviewLine("Fixed my back in two visits. - Susie K.")));
ok("a trailing clause is not a name", parseReviewLine("They came out same day - and the price was fair").name === "");
const cl = { reviews: "Best chiropractor in Gilbert. - Susie K.\nHe really listens — Mark T.", website: { reviews: [{ name: "Ana R.", text: "Kind and gentle care.", stars: 5 }, { name: "Susie K.", text: "Best chiropractor in Gilbert.", stars: 5 }] } };
const all = reviewsOf(cl);
ok("both lists, typed lines first", all.map((r) => r.name).join("|") === "Susie K.|Mark T.|Ana R.", all.map((r) => r.name).join("|"));
ok("the same review is never shown twice", all.filter((r) => /Gilbert/.test(r.text)).length === 1);
ok("no long dashes reach a page", all.every((r) => !/[—–]/.test(r.text + r.name)));

const d = LANDING_DEMOS.find((x) => x.slug === "car-detailing").demo;
for (const th of ["showcase", "cinematic", "editorial", "aurora"]) {
  // 🔴 The Springbok case: reviews only in the typed list, none on the website record.
  const h = renderSite({ ...d, reviews: cl.reviews, website: { ...d.website, theme: th, reviews: [] } }, "reviews", { base: "https://b.netlify.app/site/x", theme: th });
  ok(`${th}: typed reviews show on the website Reviews page`, h.includes("Best chiropractor in Gilbert") && h.includes("Mark T.") && !h.includes("love to hear about your experience"));
  const h2 = renderSite({ ...d, reviews: cl.reviews, website: { ...d.website, theme: th, reviews: cl.website.reviews } }, "reviews", { base: "https://b.netlify.app/site/x", theme: th });
  ok(`${th}: both lists show, nothing twice`, h2.includes("Kind and gentle care") && (h2.match(/Best chiropractor in Gilbert/g) || []).length === 1);
}
const lp = renderLandingPage({ ...d, reviews: "", website: { ...d.website, reviews: cl.website.reviews } });
ok("🔴 landing page shows the website's reviews too (Google, needs card)", lp.includes("Kind and gentle care") && lp.includes("Ana R."));
const none = renderSite({ ...d, reviews: "", website: { ...d.website, reviews: [] } }, "reviews", { base: "https://b.netlify.app/site/x" });
ok("no reviews anywhere: the friendly line, no empty cards", none.includes("love to hear about your experience") && !/class="card rev/.test(none));
const noName = renderSite({ ...d, reviews: "Great work on my truck.", website: { ...d.website, reviews: [] } }, "reviews", { base: "https://b.netlify.app/site/x" });
ok("a review typed without a name still shows, with no empty name line", noName.includes("Great work on my truck") && !/<figcaption[^>]*><\/figcaption>/.test(noName));

console.log(fail ? `\n✗ verify-reviews-everywhere: ${pass} passed, ${fail} FAILED` : `✓ verify-reviews-everywhere: ${pass} checks passed`);
process.exit(fail ? 1 : 0);
