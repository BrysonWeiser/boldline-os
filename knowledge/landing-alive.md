---
name: landing-alive
topic: Landing Pages
task: make the new-design landing pages feel alive and premium instead of empty - moving trade-matched backdrop, ambient brand glows, grain, services strip, cursor light on cards
keywords: [landing alive, empty, dead, premium, background accent, moving backdrop, webgl, backdropScript, mx-gl, glSceneFor, silk, chrome, water, topo, liquid, marquee, mx-marq, ambient glow, mx-amb, grain, noise, spotlight, MIX_SPOT_JS, sec-head glow]
status: verified
summary: 2026-12-02. Bryson - "For the landing pages they still feel kind of empty and dead and not very premium how can we fix this? Maybe something in the background as an accent". Added to the NEW design only (landingPage.mix, KB landing-mix) - (1) the website's trade-matched moving WebGL backdrop (site-render `backdropScript`, same scenes: silk for health/wellness, chrome for auto, water for pools/cleaning, contour lines for trades, liquid light otherwise) behind any hero that is not already a full photo, masked to glow from the side behind the photo so the headline stays readable (centred heroes fade from the top at lower strength); (2) two slow brand-colour glows drifting behind the page plus a fine film grain; (3) a slow scrolling strip of their website services under the hero when they have 3 or more; (4) a soft glow behind every section heading; (5) on a mouse, a light that follows the cursor across cards plus a small lift on hover; (6) tighter section spacing. All of it stops for reduce motion; the backdrop also stays off for Data Saver, low memory and slow frames (same guards as websites).
verified: 2026-12-02
---

## Notes

- Screenshots with motion on need the reveal animations forced visible, otherwise a full-page capture shows empty
  sections (the reveal script only runs as things scroll into view; not a bug).
- The backdrop was first drawn straight behind the headline and the chrome blobs made the words hard to read; the mask
  (`radial-gradient ... at 88% 30%`) fixed it. Keep it masked if scenes change.
- Classic design unchanged (sample pages on boldlinemedia only gained blank lines; rebuilt).
- Tests: `verify-landing-mix` section 4b (8 checks).
