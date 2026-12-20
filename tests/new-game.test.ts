import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { importName, scaffold } from '../tools/new-game.ts';

/** The scaffolder fills the template in, registers the game first and lays out work/<id>/. */
describe('new-game scaffolder', () => {
  const root = () => {
    const r = mkdtempSync(join(tmpdir(), 'outliersim-new-game-'));
    mkdirSync(join(r, 'src/games/_template'), { recursive: true });
    mkdirSync(join(r, '.claude/skills/frc-game-from-manual'), { recursive: true });
    for (const f of ['definition.ts', 'SOURCES.md'])
      writeFileSync(join(r, 'src/games/_template', f), readFileSync(`src/games/_template/${f}`, 'utf8'));
    writeFileSync(join(r, 'src/games/index.ts'), readFileSync('src/games/index.ts', 'utf8'));
    writeFileSync(
      join(r, '.claude/skills/frc-game-from-manual/extraction-checklist.md'),
      readFileSync('.claude/skills/frc-game-from-manual/extraction-checklist.md', 'utf8'),
    );
    writeFileSync(join(r, '.gitignore'), 'work/\n');
    return r;
  };

  it('names the import after the id', () => {
    expect(importName('2027-rebuilt')).toBe('rebuilt2027');
    expect(importName('2012-rebound-rumble')).toBe('reboundRumble2012');
  });

  it('fills the template in, registers the game first and writes the checklist', () => {
    const r = root();
    const written = scaffold(r, '2027-test-game', 'Test Game');
    expect(written.map((f) => f.replace(`${r}/`, ''))).toEqual([
      'src/games/2027-test-game/SOURCES.md',
      'src/games/2027-test-game/definition.ts',
      'src/games/index.ts',
      'work/2027-test-game/checklist.md',
    ]);
    const def = readFileSync(join(r, 'src/games/2027-test-game/definition.ts'), 'utf8');
    expect(def).toContain("id: '2027-test-game'");
    expect(def).toContain('year: 2027,');
    expect(def).toContain("name: 'Test Game'");
    expect(def).not.toMatch(/<year>|<slug>|<Game Name>/);
    const sources = readFileSync(join(r, 'src/games/2027-test-game/SOURCES.md'), 'utf8');
    expect(sources.startsWith('# Sources: 2027 TEST GAME')).toBe(true);
    const index = readFileSync(join(r, 'src/games/index.ts'), 'utf8');
    expect(index).toContain("import { definition as testGame2027 } from './2027-test-game/definition.ts';");
    expect(index.indexOf('{ definition: testGame2027 }')).toBeLessThan(
      index.indexOf('{ definition: reefscape2025'),
    );
    expect(readFileSync(join(r, 'work/2027-test-game/checklist.md'), 'utf8')).toContain(
      '# Extraction checklist: 2027 Test Game',
    );
  });

  it('refuses a bad id, a missing name and an existing folder', () => {
    const r = root();
    expect(() => scaffold(r, 'Rebuilt-2027', 'x')).toThrow(/<year>-<slug>/);
    expect(() => scaffold(r, '2027-rebuilt', ' ')).toThrow(/name/);
    scaffold(r, '2027-rebuilt', 'Rebuilt');
    expect(() => scaffold(r, '2027-rebuilt', 'Rebuilt')).toThrow(/already exists/);
  });
});
