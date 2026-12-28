import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// tools/ingest-video.sh needs ffmpeg (and ImageMagick's montage for the contact sheets). The
// test skips where ffmpeg is missing (CI's e2e runner has it, the check job may not).
function has(tool: string): boolean {
  try {
    execFileSync('which', [tool], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}
const ffmpeg = has('ffmpeg');
const montage = has('montage');

/** A 20 s synthetic clip: a test pattern that switches to a flat color at 12 s (one scene change). */
function makeVideo(path: string): void {
  execFileSync(
    'ffmpeg',
    [
      '-v',
      'error',
      '-y',
      '-f',
      'lavfi',
      '-i',
      'testsrc2=size=320x180:rate=10:duration=12',
      '-f',
      'lavfi',
      '-i',
      'color=c=blue:size=320x180:rate=10:duration=8',
      '-filter_complex',
      '[0:v][1:v]concat=n=2:v=1:a=0[v]',
      '-map',
      '[v]',
      '-pix_fmt',
      'yuv420p',
      path,
    ],
    { stdio: 'pipe', timeout: 60_000 },
  );
}

describe.skipIf(!ffmpeg)('ingest-video.sh', () => {
  it('writes interval frames by timestamp, scene changes with times, and contact sheets', () => {
    const root = mkdtempSync(join(tmpdir(), 'outliersim-ingest-video-'));
    const video = join(root, 'reveal.mp4');
    makeVideo(video);
    const script = join(process.cwd(), 'tools/ingest-video.sh');
    execFileSync(script, [video, 'test-game', '4'], { cwd: root, stdio: 'pipe', timeout: 120_000 });
    const out = join(root, 'work/test-game/video');
    // 20 s every 4 s: t0, t4, t8, t12, t16.
    expect(readdirSync(join(out, 'frames')).sort()).toEqual([
      't0000.jpg',
      't0004.jpg',
      't0008.jpg',
      't0012.jpg',
      't0016.jpg',
    ]);
    // The cut at 12 s is the one scene change (the test pattern's own motion is below the threshold).
    const index = readFileSync(join(out, 'scenes/index.tsv'), 'utf8').trim().split('\n');
    expect(index).toHaveLength(1);
    expect(index[0]).toMatch(/^s0001\.jpg\t12\.0$/);
    expect(existsSync(join(out, 'scenes/s0001.jpg'))).toBe(true);
    expect(existsSync(join(out, 'scenes/ffmpeg.log'))).toBe(false);
    if (montage) {
      expect(readdirSync(join(out, 'sheets'))).toEqual(['sheet01.jpg']);
    }
    expect(existsSync(join(out, 'captions.txt'))).toBe(false);
  });
});

/** A browser-window screenshot: a 16:9 frame (test pattern) letterboxed in a taller black window. */
function makeScreenshot(path: string): void {
  execFileSync(
    'ffmpeg',
    [
      '-v',
      'error',
      '-y',
      '-f',
      'lavfi',
      '-i',
      'testsrc2=size=320x180:rate=1:duration=1',
      '-vf',
      'pad=320:240:0:30:black',
      '-frames:v',
      '1',
      path,
    ],
    { stdio: 'pipe', timeout: 60_000 },
  );
}

describe.skipIf(!ffmpeg)('ingest-browser-frames.sh', () => {
  it('crops built-in-browser screenshots to the video, names them by second, copies the narration', () => {
    const root = mkdtempSync(join(tmpdir(), 'outliersim-ingest-browser-'));
    const shot = join(root, 'shot.jpg');
    makeScreenshot(shot);
    const transcript = join(root, 'transcript.txt');
    execFileSync('sh', ['-c', `printf '0:10 Welcome\\n' > '${transcript}'`]);
    const script = join(process.cwd(), 'tools/ingest-browser-frames.sh');
    execFileSync(
      script,
      [
        'test-game',
        '--captions',
        transcript,
        '--source',
        'https://example.test/v',
        `5=${shot}`,
        `40=${shot}`,
      ],
      { cwd: root, stdio: 'pipe', timeout: 120_000 },
    );
    const out = join(root, 'work/test-game/video');
    expect(readdirSync(join(out, 'frames')).sort()).toEqual(['t0005.jpg', 't0040.jpg']);
    const size = execFileSync('ffprobe', [
      '-v',
      'error',
      '-show_entries',
      'stream=width,height',
      '-of',
      'csv=p=0',
      join(out, 'frames/t0005.jpg'),
    ])
      .toString()
      .trim();
    expect(size).toBe('320,180');
    expect(readFileSync(join(out, 'captions.txt'), 'utf8')).toBe('0:10 Welcome\n');
    expect(readFileSync(join(out, 'source.txt'), 'utf8')).toMatch(/^source: https:\/\/example\.test\/v\n/);
    if (montage) {
      expect(readdirSync(join(out, 'sheets'))).toEqual(['sheet01.jpg']);
    }
  });
});
