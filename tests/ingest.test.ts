import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';

/**
 * `tools/ingest-manual.sh` on a small PDF written here (plain PDF syntax, Helvetica text), so the
 * page split, the heading / rule / topic indexes and the renders are checked without a real manual
 * (which is never committed). Skipped where poppler-utils isn't installed.
 */

const has = (tool: string) => {
  try {
    execFileSync('sh', ['-c', `command -v ${tool}`], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
};
const poppler = has('pdftotext') && has('pdftoppm') && has('pdfinfo');

/** A PDF of `n` text pages that looks enough like a game manual for the indexes to find things. */
function manualPdf(n: number): Buffer {
  const objs: Buffer[] = [];
  const add = (b: Buffer | string) => objs.push(Buffer.isBuffer(b) ? b : Buffer.from(b, 'latin1'));
  const font = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const streams: number[] = [];
  for (let p = 1; p <= n; p++) {
    const lines = [
      `${Math.floor(p / 10)}.${p % 10} GAME ELEMENT ${p}`,
      p % 5 === 0
        ? `G${200 + p} *Stay out.* A ROBOT may not contact an opponent in the opponent's zone. Violation: MINOR FOUL.`
        : 'Game pieces are staged on the field; each scored piece is worth points.',
      p % 6 === 0
        ? `Figure ${Math.floor(p / 10)}-${p % 10}: Field drawing, dimensions in inches`
        : 'The AUTO period is 15 seconds; TELEOP 135 seconds; the endgame is the last 20 seconds.',
    ];
    const text = lines.map((l) => `(${l.replace(/[()\\]/g, '')}) Tj T*`).join(' ');
    const data = deflateSync(Buffer.from(`BT /F1 11 Tf 50 750 Td 14 TL ${text} ET`, 'latin1'));
    streams.push(
      add(
        Buffer.concat([
          Buffer.from(`<< /Length ${data.length} /Filter /FlateDecode >>\nstream\n`, 'latin1'),
          data,
          Buffer.from('\nendstream', 'latin1'),
        ]),
      ),
    );
  }
  const pagesId = objs.length + n + 1;
  const kids = streams.map((s) =>
    add(
      `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 ${font} 0 R >> >> /Contents ${s} 0 R >>`,
    ),
  );
  add(`<< /Type /Pages /Kids [${kids.map((k) => `${k} 0 R`).join(' ')}] /Count ${kids.length} >>`);
  const cat = add(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`);
  const parts: Buffer[] = [Buffer.from('%PDF-1.4\n', 'latin1')];
  const offsets: number[] = [];
  let at = parts[0]!.length;
  objs.forEach((o, i) => {
    offsets.push(at);
    const b = Buffer.concat([
      Buffer.from(`${i + 1} 0 obj\n`, 'latin1'),
      o,
      Buffer.from('\nendobj\n', 'latin1'),
    ]);
    parts.push(b);
    at += b.length;
  });
  const xref =
    `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` +
    offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('') +
    `trailer\n<< /Size ${objs.length + 1} /Root ${cat} 0 R >>\nstartxref\n${at}\n%%EOF\n`;
  parts.push(Buffer.from(xref, 'latin1'));
  return Buffer.concat(parts);
}

describe.skipIf(!poppler)('ingest-manual.sh', () => {
  it('splits the text per page and indexes headings, rules, topics and figure pages', () => {
    // The script writes work/<id>/ under the current directory: run it in a temp copy of the layout.
    const root = mkdtempSync(join(tmpdir(), 'outliersim-ingest-'));
    const pdf = join(root, 'manual.pdf');
    writeFileSync(pdf, manualPdf(30));
    const script = join(process.cwd(), 'tools/ingest-manual.sh');
    execFileSync(script, [pdf, 'test-game'], { cwd: root, stdio: 'pipe', timeout: 120_000 });
    const out = join(root, 'work/test-game/manual');
    expect(readdirSync(join(out, 'pages')).length).toBe(30);
    expect(readFileSync(join(out, 'pages/p007.txt'), 'utf8')).toContain('GAME ELEMENT 7');
    expect(readFileSync(join(out, 'headings.txt'), 'utf8')).toMatch(/^p012 {2}1\.2 GAME ELEMENT 12$/m);
    expect(readFileSync(join(out, 'rules.md'), 'utf8')).toMatch(/^- p010: G210 \*Stay out\.\*/m);
    const index = readFileSync(join(out, 'index.md'), 'utf8');
    expect(index).toMatch(/## Match timing\n\n`[^`]+`\n\n- p0\d\d \(\d+ hits\)/);
    expect(index).toContain('## Fouls & penalties');
    expect(readFileSync(join(out, 'meta.txt'), 'utf8')).toMatch(/^sha256: [0-9a-f]{64}$/m);
    // Figure pages (6, 12, 18, 24, 30) rendered at high resolution; every page as a thumbnail.
    expect(readdirSync(join(out, 'hi')).sort()).toEqual([
      'p006.png',
      'p012.png',
      'p018.png',
      'p024.png',
      'p030.png',
    ]);
    expect(readdirSync(join(out, 'thumbs')).length).toBe(30);
    expect(existsSync(join(out, 'manual.txt'))).toBe(true);
  });
});
