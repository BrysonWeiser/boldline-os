---
name: website-videos
topic: Website
task: upload videos for a website, choose which videos (and photos) show, and place each one anywhere on the home page
keywords: [website videos, video section, upload video, talking to the camera, intro video, work clips, show hide videos, move video, Videos tab, seVideoSpot, seVideoTall, photoOff]
status: verified
summary: 2026-12-29. Bryson - "a place to upload videos for the website ... videos of a detail ... and also a video of me talking to the camera ... move them wherever i want on the website and to show or not show different photos or videos even if they are in the assets tab". Edit the website now has a Videos tab - Upload videos (into Assets, 50 MB each), every Assets video listed with a preview, "Show it: our work" / "Show it: me talking to the camera", heading box, Hide (keeps its spot), Move it (Sections tab). Each shown video is its own Video section; talking goes after the story, work clips above the closing call to action; phone videos detected tall. Nothing in Assets reaches the site until shown. Photos already had Hide / Show in the Photos tab.
verified: 2026-12-29
---

- Code (index.html): `SE_VIDEO_KINDS`, `seVideoTall(url)` (reads videoWidth/Height, 12s cap, wide if unreadable),
  `seVideoSpot(lay,kind)`, the `open==="videos"` tab in SiteEditorCard (state `vBusy`). Shown = a `video` block in
  `website.blocks` + its `b:<id>` key in `layout.home`; Hide sets `hidden:true` on that key (Show unhides in place).
  Uploads go through `bkUpload(client,f,"video")` and update the local mediaLibrary.
- Gate: uploading and Show it need `custom` (owned business or Signature client), same as adding sections. Tab hidden in
  pitch mode.
- Renderer: uploaded files now get `#t=0.1` so iPhones paint the first frame (videoEmbed in site-render).
- Videos are on the HOME page (sections only live there). HEVC .mov from some iPhones won't play in Chrome/Android;
  "Most Compatible" camera setting or an .mp4 avoids it.
- Test: tests/verify-website-videos.mjs (32, incl. 4 designs x 4 widths). Drove the real OS tab at 390 and 1400.
