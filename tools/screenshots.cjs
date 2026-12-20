/**
 * The skill's visual check in one command: screenshots of a game from the overhead, sideline, chase
 * and driver cameras at a few points of a bot-vs-bot match, to put next to the manual's drawings and
 * the reveal video. Runs on the last production build (`npm run build` first).
 *
 *   node tools/screenshots.cjs --game <id> [--times 1,20,80,140] [--out test-results/shots] [--seed N]
 *
 * Writes <out>/<id>/t<seconds>-<camera>.png and <out>/<id>/driver-start.png (the student's first
 * view in play mode), then lists them. `--seed` plays the same bot match every time (the win
 * probability's replay) and each time is hit on the exact physics step (the match is held just
 * before it and stepped up to it), so two sets of shots differ only where the rendering does: the
 * overhead and driver shots pixel for pixel; the sideline and chase cameras ease by wall-clock
 * time, so they sit a little differently each run.
 */
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');

const argOf = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : fallback;
};
const PORT = 4181;
const BASE = `http://localhost:${PORT}`;
const CAMERAS = ['overhead', 'sideline', 'chase', 'driver'];

(async () => {
  const id = argOf('game');
  if (!id) {
    console.error(
      'usage: node tools/screenshots.cjs --game <id> [--times 1,20,80,140] [--out dir] [--seed N]',
    );
    process.exit(2);
  }
  const times = argOf('times', '1,20,80,140').split(',').map(Number);
  const seed = argOf('seed', null);
  const out = path.join(argOf('out', path.join('test-results', 'shots')), id);
  if (!fs.existsSync(path.join('dist', 'index.html'))) {
    console.error('No dist/ build: run `npm run build` first.');
    process.exit(2);
  }
  fs.mkdirSync(out, { recursive: true });
  const { preview } = await import('vite');
  const server = await preview({ preview: { port: PORT, strictPort: true }, logLevel: 'error' });
  const browser = await chromium.launch({
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  const written = [];
  const started = (p) =>
    p.waitForFunction(
      () => {
        const phase = document.querySelector('.clock .phase')?.textContent;
        return !!phase && phase !== 'pre-match';
      },
      null,
      { timeout: 60_000 },
    );
  const shot = async (p, name) => {
    // Two frames, so the new camera mode has rendered.
    await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    const file = path.join(out, name);
    await p.screenshot({ path: file });
    written.push(file);
  };
  try {
    // The student's first view: play mode, before driving.
    const play = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    await play.goto(`${BASE}/?dev=1&game=${encodeURIComponent(id)}`);
    await play.waitForSelector('button.primary');
    await play.click('button.primary');
    await started(play);
    await shot(play, 'driver-start.png');
    await play.close();

    // Six bots, the game's first lineup preset for blue, at 4x; pause at each time for the cameras.
    const w = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    w.on('pageerror', (e) => console.error('page error:', String(e)));
    await w.goto(`${BASE}/?dev=1&watch=1&game=${encodeURIComponent(id)}`);
    await w.waitForSelector('button.primary');
    const presets = await w.$$eval('select[aria-label="blue alliance preset"] option', (os) =>
      os.map((o) => o.value),
    );
    const preset = presets.find((v) => v !== 'random' && v !== 'custom');
    if (preset) {
      await w.selectOption('select[aria-label="blue alliance preset"]', preset);
      await w.waitForSelector('button.primary');
    }
    if (seed !== null) await w.evaluate((n) => globalThis.outlierSim.start(n), Number(seed));
    else await w.click('button.primary');
    await started(w);
    await w.keyboard.press('BracketRight');
    await w.keyboard.press('BracketRight');
    for (const t of times) {
      // Hold the match (without the pause overlay, which blurs the view) a little before the time,
      // then step it to the exact physics step, so a seeded match shows the same frame every run.
      // (2 s early: at 4x, one slow frame of the headless browser can be a second of match time.)
      await w.waitForFunction((at) => globalThis.outlierSim.session?.match.time >= at - 2, t, {
        timeout: 120_000,
      });
      const at = await w.evaluate((at) => {
        const s = globalThis.outlierSim.session;
        s.state = 'paused';
        while (s.match.time < at && !s.match.isOver) s.match.step();
        return s.match.time;
      }, t);
      console.log(`t${t}: match time ${at.toFixed(3)} s`);
      for (const cam of CAMERAS) {
        await w.evaluate((mode) => {
          const s = globalThis.outlierSim.session;
          s.rig.mode = mode;
          s.hud.setCamera(mode);
        }, cam);
        await shot(w, `t${t}-${cam}.png`);
      }
      await w.evaluate(() => (globalThis.outlierSim.session.state = 'running'));
    }
    await w.close();
  } finally {
    await browser.close();
    await new Promise((r) => server.httpServer.close(r));
  }
  console.log(`${written.length} screenshots of ${id}:`);
  for (const f of written) console.log(`  ${f}`);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
