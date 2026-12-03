// A LIBRARY OF LANDING PAGE SECTIONS, MIXED PER BUSINESS (Bryson, 2026-12-01: "what if we have a collection of a bunch
// of different landing page styles that are automatically mixed and matched that way no landing is ever really the same
// and is high quality"; before that, "the landing pages we are making need to look better right now they don't live up
// to the standard we have for our ads and the websites"). KB landing-mix.
//
// The page already varied its layout, background, fonts, corners and section order, but every option was the same boxy
// template. This adds better versions of each section (a proof band under the hero, photo-led benefits, a mosaic or
// strip gallery, a timeline of steps) plus three overall looks, and picks one of each per business:
//   - from a seed of the page's slug (and `landingPage.mixSeed`, which the OS "Shuffle the look" button changes), so a
//     page keeps its look between visits and two businesses almost never share one;
//   - ONLY from versions that suit what the business actually has. No photos means no photo designs, no reviews means
//     no quote, a phone-only page never gets the form in its hero.
//
// Switched on per page with `landingPage.mix` (true) until Bryson approves it; the classic page is unchanged without it.

const FNV = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };

export const MIX_SLOTS = {
  hero: ["overlay", "split", "centered", "capture"],
  proof: ["quote", "band", "none"],
  benefits: ["photorows", "bento", "statement", "numbered"],
  gallery: ["grid", "mosaic", "strip"],
  steps: ["timeline", "bignum", "cards"],
  look: ["crisp", "soft", "bold"],
};

export const mixOn = (cl) => !!(cl && cl.landingPage && cl.landingPage.mix === true);

// 🔴 THE LIVE PAGE ONLY CHANGES WHEN BRYSON SAYS SO. A published page renders its current settings, so trying the new
// design or shuffling it would change a client's real page the moment he tapped. The OS preview (and the approval link)
// show `mix` / `mixSeed`; the live page shows `mixLive` / `liveMixSeed`, set only by "Put this design live".
export const liveLanding = (cl) => {
  const lp = (cl && cl.landingPage) || {};
  return { ...cl, landingPage: { ...lp, mix: lp.mixLive === true, mixSeed: lp.mixLive === true ? String(lp.liveMixSeed || "") : lp.mixSeed } };
};

// facts: { photos, heroPhoto, overlaySuits, reviews, rating, form, phoneOnly, shop, galleryCount }
export function pickMix(cl, f = {}) {
  const lp = (cl && cl.landingPage) || {};
  const seed = FNV(`${cl && (cl.landingSlug || cl.id || cl.name) || "boldline"}|${lp.mixSeed || ""}`);
  // A small well-mixed random sequence from the seed (mulberry32), so nearby seeds give unrelated picks.
  let st = seed;
  const rand = () => { st = (st + 0x6D2B79F5) >>> 0; let t = st; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const pick = (list) => { const l = list.filter(Boolean); return l[Math.floor(rand() * l.length)]; };
  const photos = f.photos || 0, gal = f.galleryCount || 0;
  const hero = pick([...(f.heroPhoto ? (f.overlaySuits ? ["overlay", "overlay", "split"] : ["split"]) : ["centered"]),
    f.form && !f.phoneOnly && !f.shop && !f.booking ? "capture" : ""]);
  const proof = f.reviews >= 1 && f.rating ? pick(["quote", "band"]) : f.reviews >= 1 ? "quote" : f.rating ? "band" : "none";
  const benefits = pick(photos >= 2 ? ["photorows", "bento", "statement"] : photos >= 1 ? ["bento", "statement"] : ["statement", "numbered"]);
  const gallery = pick(gal >= 2 ? ["grid", "strip", gal === 3 || gal === 5 ? "mosaic" : "", gal === 3 || gal === 5 ? "mosaic" : ""] : ["grid"]);
  const steps = pick(MIX_SLOTS.steps);
  const look = pick(MIX_SLOTS.look);
  return { hero, proof, benefits, gallery, steps, look };
}

// A review cut at a sentence end so the big quote stays big, never mid-word.
export function quoteCut(q, max = 240) {
  const t = String(q || "").trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "), cut.lastIndexOf("? "));
  return end > 80 ? cut.slice(0, end + 1) : cut.replace(/\s+\S*$/, "") + "...";
}

// The styles for every mixed section. P is the page palette from landingTheme. No comments: this ships to the visitor.
export function mixCss(P) {
  return `
.mx-proof{padding:44px 0 8px}
.mx-quote{margin:0 auto;max-width:860px;text-align:center}
.mx-quote .stars{color:${P.brand};letter-spacing:.18em;font-size:18px;margin-bottom:14px}
.mx-quote blockquote{margin:0;font-size:clamp(22px,3.2vw,34px);line-height:1.32;font-weight:700;color:${P.headline};letter-spacing:-.01em}
.mx-quote figcaption{margin-top:16px;font-size:14px;font-weight:700;color:${P.muted};letter-spacing:.04em;text-transform:uppercase}
.mx-quote .mx-rate{margin-top:10px;font-size:13.5px;color:${P.muted}}
.mx-band{padding:36px 0}
.mx-bandg{display:grid;gap:14px;grid-template-columns:1fr}
.mx-score{display:flex;align-items:center;gap:16px;padding:22px 24px;border-radius:var(--r);background:${P.bandGrad};color:#fff}
.mx-score b{font-size:54px;line-height:1;font-weight:850;letter-spacing:-.03em}
.mx-score .stars{display:block;letter-spacing:.16em;font-size:16px}
.mx-score small{display:block;font-size:13px;opacity:.9;margin-top:4px}
.mx-snip{padding:20px 22px;border-radius:var(--r);background:${P.cardBg};border:1px solid ${P.cardBorder}}
.mx-snip p{font-size:15px;line-height:1.55;color:${P.text}}
.mx-snip span{display:block;margin-top:10px;font-size:12.5px;font-weight:800;color:${P.muted};text-transform:uppercase;letter-spacing:.05em}
.mx-rows{display:grid;gap:34px}
.mx-row{display:grid;gap:18px;align-items:center}
.mx-ph{overflow:hidden;border-radius:var(--r);background:${P.surface}}
.mx-ph img{display:block;width:100%;aspect-ratio:4/3;object-fit:cover}
.mx-bar{display:block;width:38px;height:3px;border-radius:3px;background:${P.brand};margin-bottom:14px}
.mx-tx h3{font-size:clamp(21px,2.6vw,30px);line-height:1.2;font-weight:800;color:${P.headline};letter-spacing:-.01em}
.mx-tx p{margin-top:10px;font-size:16px;line-height:1.6;color:${P.muted}}
.mx-bento{display:grid;gap:12px;grid-template-columns:1fr}
.mx-bc{position:relative;overflow:hidden;border-radius:var(--r);padding:24px;background:${P.cardBg};border:1px solid ${P.cardBorder}}
.mx-bc h3{font-size:19px;line-height:1.25;font-weight:800;color:${P.headline}}
.mx-bc p{margin-top:8px;font-size:15px;line-height:1.55;color:${P.muted}}
.mx-bc.mx-big{min-height:300px;display:flex;align-items:flex-end;border:0;padding:0;background:${P.band}}
.mx-bc.mx-big img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.mx-bc.mx-big .mx-ov{position:relative;z-index:1;width:100%;padding:26px;background:linear-gradient(transparent,rgba(0,0,0,.72))}
.mx-bc.mx-big h3{color:#fff;font-size:clamp(22px,2.6vw,30px)}
.mx-bc.mx-big p{color:rgba(255,255,255,.86)}
.mx-stmt{display:grid}
.mx-st{display:grid;grid-template-columns:auto 1fr;gap:18px;padding:24px 0;border-top:1px solid ${P.line}}
.mx-st:last-child{border-bottom:1px solid ${P.line}}
.mx-n{font-size:14px;font-weight:850;color:${P.brand};letter-spacing:.06em;padding-top:6px}
.mx-st h3{font-size:clamp(21px,2.8vw,32px);line-height:1.2;font-weight:800;color:${P.headline};letter-spacing:-.015em}
.mx-st p{margin-top:8px;font-size:16px;line-height:1.6;color:${P.muted}}
.gal.strip{display:flex!important;gap:12px;overflow-x:auto;scroll-snap-type:x mandatory;padding-bottom:8px;-webkit-overflow-scrolling:touch;scrollbar-width:thin}
.gal.strip>*{display:block!important;flex:0 0 78%;scroll-snap-align:start}
.gal.strip .gitem img{aspect-ratio:4/5}
.mix .revs:has(>.rev:only-child){grid-template-columns:minmax(0,600px);justify-content:center}
.mix .hero-ov .eyebrow{background:rgba(0,0,0,.5);color:#fff;border-color:rgba(255,255,255,.18);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}
.mx-hint{margin-top:10px;font-size:12.5px;color:${P.muted};text-align:center}
.mx-tl{position:relative;display:grid;gap:26px;padding-left:50px}
.mx-tl::before{content:"";position:absolute;left:17px;top:8px;bottom:8px;width:2px;background:${P.tint}}
.mx-ts{position:relative}
.mx-dot{position:absolute;left:-50px;top:-4px;width:36px;height:36px;border-radius:50%;background:${P.brand};color:${P.onBrand};display:flex;align-items:center;justify-content:center;font-weight:850;font-size:15px;box-shadow:0 0 0 6px ${P.bg}}
.mx-ts h3{font-size:19px;line-height:1.3;font-weight:800;color:${P.headline};padding-top:3px}
.mx-bn{display:grid;gap:22px}
.mx-num{display:block;font-size:76px;line-height:.9;font-weight:900;letter-spacing:-.04em;color:transparent;-webkit-text-stroke:2px ${P.brand};margin-bottom:10px}
.mx-bi h3{font-size:19px;line-height:1.3;font-weight:800;color:${P.headline}}
body.look-crisp{--r:6px}
body.look-crisp .sec-k{letter-spacing:.18em}
body.look-crisp .bcard,body.look-crisp .step,body.look-crisp .rev,body.look-crisp .mx-bc,body.look-crisp .mx-snip{box-shadow:none}
body.look-soft{--r:24px}
body.look-soft .bcard,body.look-soft .step,body.look-soft .rev,body.look-soft .mx-bc:not(.mx-big),body.look-soft .mx-snip,body.look-soft .faq{border-color:transparent;box-shadow:0 18px 44px rgba(15,23,42,${P.mode === "dark" ? ".38" : ".08"})}
body.look-bold .sec-t{font-size:clamp(30px,4.6vw,52px);letter-spacing:-.03em;font-weight:900}
body.look-bold .mx-tx h3,body.look-bold .mx-st h3{font-weight:900}
body.look-bold .sec.alt{background:linear-gradient(180deg,transparent 0,${P.tint} 110px,${P.tint} calc(100% - 110px),transparent 100%)}
.mx-alive{isolation:isolate}
.mx-gl{position:absolute;inset:0;width:100%;height:100%;z-index:-1;opacity:0;transition:opacity 1.8s ease}
.mx-gl.on{opacity:.8}
.mx-gl{-webkit-mask-image:radial-gradient(110% 95% at 88% 30%,#000 22%,transparent 68%);mask-image:radial-gradient(110% 95% at 88% 30%,#000 22%,transparent 68%)}
body.lay-centered .mx-gl{-webkit-mask-image:linear-gradient(180deg,#000,transparent 70%);mask-image:linear-gradient(180deg,#000,transparent 70%)}
body.lay-centered .mx-gl.on{opacity:.55}
.mx-fade{position:absolute;left:0;right:0;bottom:0;height:140px;z-index:-1;pointer-events:none;background:linear-gradient(180deg,transparent,${P.bg})}
.mx-marq{overflow:hidden;padding:14px 0;-webkit-mask-image:linear-gradient(90deg,transparent,#000 8%,#000 92%,transparent);mask-image:linear-gradient(90deg,transparent,#000 8%,#000 92%,transparent)}
.mx-mt{display:flex;width:max-content;animation:mxmarq 38s linear infinite}
.mx-mt span{display:inline-flex;align-items:center;gap:22px;padding-right:22px;font-size:clamp(15px,1.6vw,19px);font-weight:750;color:${P.headline};white-space:nowrap;letter-spacing:-.01em}
.mx-mt span::after{content:"";width:7px;height:7px;border-radius:50%;background:${P.brand};box-shadow:0 0 12px ${P.glowA}}
@keyframes mxmarq{to{transform:translateX(-50%)}}
.mx-amb{position:fixed;inset:0;z-index:-1;pointer-events:none;overflow:hidden}
.mx-amb i{position:absolute;width:62vmax;height:62vmax;border-radius:50%;background:radial-gradient(closest-side,${P.glowB},transparent);filter:blur(10px);opacity:.9}
.mx-amb i:first-child{left:-22vmax;top:18vh;animation:mxfloat 46s ease-in-out infinite alternate}
.mx-amb i:last-child{right:-26vmax;top:62vh;animation:mxfloat 58s ease-in-out infinite alternate-reverse}
@keyframes mxfloat{to{transform:translate3d(14vmax,-18vh,0) scale(1.15)}}
body.mix{background:${P.bg}}
body.mix::after{content:"";position:fixed;inset:0;z-index:2147483000;pointer-events:none;opacity:${P.mode === "dark" ? ".07" : ".045"};mix-blend-mode:overlay;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")}
.mix .sec{position:relative;padding:46px 0}
.mix .sec-head{position:relative}
.mix .sec-head::before{content:"";position:absolute;left:50%;top:50%;width:min(520px,90vw);height:240px;transform:translate(-50%,-50%);z-index:-1;pointer-events:none;background:radial-gradient(closest-side,${P.glowB},transparent)}
.mix .sec{isolation:isolate}
@media (hover:hover) and (pointer:fine){.mix .bcard,.mix .mx-bc:not(.mx-big),.mix .step,.mix .rev,.mix .mx-snip,.mix .faq{background-image:radial-gradient(260px circle at var(--mx,-300px) var(--my,-300px),${P.glowB},transparent 70%)}}
.mix .bcard,.mix .mx-bc:not(.mx-big),.mix .step,.mix .rev,.mix .mx-snip{transition:transform .35s ease,box-shadow .35s ease,border-color .35s ease}
.mix .bcard:hover,.mix .mx-bc:not(.mx-big):hover,.mix .step:hover,.mix .rev:hover,.mix .mx-snip:hover{transform:translateY(-3px);border-color:${P.tint};box-shadow:0 18px 40px rgba(0,0,0,${P.mode === "dark" ? ".35" : ".08"})}
@media(prefers-reduced-motion:reduce){.mx-mt,.mx-amb i{animation:none}.mx-gl{display:none}}
@media(min-width:720px){
.mx-bandg{grid-template-columns:1.1fr 1fr 1fr;align-items:stretch}.mx-bandg.n1{grid-template-columns:1fr 1fr}.mx-bandg.n0{grid-template-columns:1fr}
.mx-row{grid-template-columns:1.15fr 1fr;gap:48px}
.mx-row.flip .mx-ph{order:2}
.mx-bento{grid-template-columns:1.35fr 1fr}
.mx-bento .mx-big{grid-row:span var(--rows,2);min-height:420px}
.mx-st{grid-template-columns:90px 1fr;gap:28px}
.gal.strip>*{flex-basis:calc((100% - 36px) / 3.25)}
.mx-hint{display:none}
.gal.mos{grid-template-columns:2fr 1fr;grid-auto-rows:clamp(170px,17vw,250px)}
.gal.mos.g5{grid-template-columns:2fr 1fr 1fr}
.gal.mos>*,.gal.mos.g5>*,.gal.mos.g5>:last-child,.gal.mos.g5>:nth-child(4){grid-column:auto;display:block}
.gal.mos>:first-child{grid-row:span 2}
.gal.mos .gitem,.gal.mos .gitem img{height:100%}
.gal.mos .gitem img{aspect-ratio:auto;object-fit:cover}
.mx-tl{padding-left:0;padding-top:58px;grid-template-columns:repeat(var(--n,3),1fr);gap:28px}
.mx-tl::before{left:18px;right:18px;top:17px;bottom:auto;width:auto;height:2px}
.mx-dot{left:0;top:-58px}
.mx-bn{grid-template-columns:repeat(var(--n,3),1fr);gap:28px}
}
`;
}
