// Reveal-video frames and narration from a YouTube watch page, in the owner's built-in browser.
//
// YouTube's bot check refuses video downloads from the cloud container (tested 2026-12-28 with yt-dlp
// 2026.12.12), but the Claude desktop app's built-in browser on the owner's computer plays the
// video normally. A cloud session linked to that computer pastes this file into
// Claude_Browser__javascript_tool on the watch page (after any ad: skip it with the "Skip" button,
// or wait). It defines:
//
//   await osSetup()        mutes, pauses, asks for 1080p, overlays a full-window canvas, hides scrollbars
//   await osGrab(t)        seeks to t seconds and paints that frame on the canvas -> [time, w, h]
//   await osTranscript()   opens the transcript panel and returns "m:ss text" lines (narration)
//   osDone()               removes the overlay
//
// Then for each time: osGrab(t), take a Claude_Browser__computer screenshot at scale 1, and pass the
// saved screenshot files to tools/ingest-browser-frames.sh. The canvas holds the decoded frame only,
// so YouTube's captions, ads and page chrome never appear in it. Nothing is downloaded onto the
// owner's computer. Frames stay in the git-ignored work/ folder (IP hygiene, CLAUDE.md).
/* global document, window, setTimeout */
(() => {
  const player = () => document.querySelector('#movie_player');
  const video = () => document.querySelector('video');
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  let canvas = null;

  window.osSetup = async () => {
    const p = player();
    const v = video();
    if (p.classList.contains('ad-showing'))
      return 'an ad is playing: click Skip (or wait), then run osSetup() again';
    p.mute();
    p.pauseVideo();
    p.setPlaybackQualityRange?.('hd1080', 'hd1080');
    canvas = document.getElementById('os-canvas') || document.createElement('canvas');
    canvas.id = 'os-canvas';
    canvas.style.cssText =
      'position:fixed;left:0;top:0;width:100vw;height:100vh;object-fit:contain;z-index:2147483647;background:#000';
    document.body.appendChild(canvas);
    document.documentElement.style.overflow = 'hidden';
    await sleep(1000);
    return { duration: p.getDuration(), title: p.getVideoData?.().title, w: v.videoWidth, h: v.videoHeight };
  };

  window.osGrab = async (t) => {
    const p = player();
    const v = video();
    p.seekTo(t, true);
    p.pauseVideo();
    for (let i = 0; i < 40 && (v.seeking || v.readyState < 2 || Math.abs(v.currentTime - t) > 0.6); i++)
      await sleep(100);
    await sleep(400);
    canvas.width = v.videoWidth;
    canvas.height = v.videoHeight;
    canvas.getContext('2d').drawImage(v, 0, 0);
    return [Math.round(v.currentTime * 10) / 10, canvas.width, canvas.height];
  };

  window.osTranscript = async () => {
    const segs = () => [
      ...document.querySelectorAll('ytd-transcript-segment-renderer, transcript-segment-view-model'),
    ];
    if (!segs().length) {
      document.querySelector('#description-inline-expander #expand, tp-yt-paper-button#expand')?.click();
      await sleep(800);
      [...document.querySelectorAll('button')]
        .find((b) => /show transcript/i.test(b.innerText || b.ariaLabel || ''))
        ?.click();
      for (let i = 0; i < 50 && !segs().length; i++) await sleep(200);
    }
    // Each segment reads "0:13 13 seconds Welcome to ..."; keep the stamp and the words.
    return segs()
      .map((s) => s.innerText.replace(/\s+/g, ' ').trim())
      .map((s) => s.replace(/^(\d+:\d\d)\s+(?:\d+ (?:hours?|minutes?|seconds?),?\s*)+/, '$1 '))
      .join('\n');
  };

  window.osDone = () => {
    canvas?.remove();
    document.documentElement.style.overflow = '';
  };
  return 'loaded: osSetup, osGrab, osTranscript, osDone';
})();
