import type { BatfishConfig } from '@israyyo/batfish-types';

import fs from 'fs';
import os from 'os';
import path from 'path';
import nonPageFiles from '../../../packages/core/src/build/output/non-page-files';

function createFixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'batfish-non-pages-'));
  const srcDir = path.join(root, 'pages');
  const outDir = path.join(root, 'output');
  fs.mkdirSync(path.join(srcDir, 'nested'), { recursive: true });
  fs.writeFileSync(path.join(srcDir, 'image.png'), 'png');
  fs.writeFileSync(path.join(srcDir, 'notes.txt'), 'notes');
  fs.writeFileSync(path.join(srcDir, 'nested', 'asset.svg'), 'svg');
  fs.writeFileSync(path.join(srcDir, 'home.js'), 'js');
  fs.writeFileSync(path.join(srcDir, 'horse.md'), 'md');
  fs.writeFileSync(path.join(srcDir, 'component.jsx'), 'jsx');
  fs.writeFileSync(path.join(srcDir, 'script.ts'), 'ts');
  fs.writeFileSync(path.join(srcDir, 'page.tsx'), 'tsx');
  fs.writeFileSync(path.join(srcDir, 'counter.vue'), '<template />');
  fs.writeFileSync(path.join(srcDir, 'ignored.xyz'), 'xyz');
  fs.writeFileSync(path.join(srcDir, 'Thumbs.db'), 'junk');
  return { root, srcDir, outDir };
}

describe('nonPageFiles.copy', () => {
  let fixture: ReturnType<typeof createFixture>;
  beforeEach(() => {
    fixture = createFixture();
  });
  afterEach(() => {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  });

  test('copies files that are not page source files', async () => {
    const copied = await nonPageFiles.copy(fixture as unknown as BatfishConfig);
    expect(copied.sort()).toEqual([
      'counter.vue',
      'ignored.xyz',
      'image.png',
      'nested/asset.svg',
      'notes.txt'
    ]);
    expect(
      fs.readFileSync(path.join(fixture.outDir, 'image.png'), 'utf8')
    ).toBe('png');
    expect(
      fs.readFileSync(path.join(fixture.outDir, 'notes.txt'), 'utf8')
    ).toBe('notes');
    expect(
      fs.readFileSync(path.join(fixture.outDir, 'nested', 'asset.svg'), 'utf8')
    ).toBe('svg');
    expect(fs.existsSync(path.join(fixture.outDir, 'home.js'))).toBe(false);
    expect(fs.existsSync(path.join(fixture.outDir, 'horse.md'))).toBe(false);
    expect(fs.existsSync(path.join(fixture.outDir, 'component.jsx'))).toBe(
      false
    );
    expect(fs.existsSync(path.join(fixture.outDir, 'script.ts'))).toBe(false);
    expect(fs.existsSync(path.join(fixture.outDir, 'page.tsx'))).toBe(false);
    expect(fs.existsSync(path.join(fixture.outDir, 'Thumbs.db'))).toBe(false);
  });

  test('does not copy Vue source files when Vue islands are enabled', async () => {
    const copied = await nonPageFiles.copy({
      ...fixture,
      framework: 'react',
      vue: { islands: true }
    } as unknown as BatfishConfig);
    expect(copied).not.toContain('counter.vue');
    expect(fs.existsSync(path.join(fixture.outDir, 'counter.vue'))).toBe(false);
  });

  test('does not copy Vue source files in Vue framework mode', async () => {
    const copied = await nonPageFiles.copy({
      ...fixture,
      framework: 'vue'
    } as unknown as BatfishConfig);
    expect(copied).not.toContain('counter.vue');
    expect(fs.existsSync(path.join(fixture.outDir, 'counter.vue'))).toBe(false);
  });

  test('copies files designated by pages.copy option', async () => {
    const copied = await nonPageFiles.copy({
      ...fixture,
      pages: { copy: ['**/home.js', '**/horse.md', '**/page.tsx'] }
    } as unknown as BatfishConfig);
    expect(fs.readFileSync(path.join(fixture.outDir, 'home.js'), 'utf8')).toBe(
      'js'
    );
    expect(fs.readFileSync(path.join(fixture.outDir, 'horse.md'), 'utf8')).toBe(
      'md'
    );
    expect(fs.readFileSync(path.join(fixture.outDir, 'page.tsx'), 'utf8')).toBe(
      'tsx'
    );
    expect(copied.sort()).toEqual([
      'counter.vue',
      'home.js',
      'horse.md',
      'ignored.xyz',
      'image.png',
      'nested/asset.svg',
      'notes.txt',
      'page.tsx'
    ]);
  });

  test('ignores files designated by pages.ignore option', async () => {
    await nonPageFiles.copy({
      ...fixture,
      pages: { ignore: ['**/*.txt', '*.xyz'] }
    } as unknown as BatfishConfig);
    expect(fs.existsSync(path.join(fixture.outDir, 'notes.txt'))).toBe(false);
    expect(fs.existsSync(path.join(fixture.outDir, 'ignored.xyz'))).toBe(false);
    expect(fs.existsSync(path.join(fixture.outDir, 'image.png'))).toBe(true);
  });

  test('ignores copied page files designated by pages.ignore option', async () => {
    await nonPageFiles.copy({
      ...fixture,
      pages: {
        copy: ['**/home.js', '**/horse.md'],
        ignore: ['**/*.js', '*.xyz']
      }
    } as unknown as BatfishConfig);
    expect(fs.existsSync(path.join(fixture.outDir, 'home.js'))).toBe(false);
    expect(fs.readFileSync(path.join(fixture.outDir, 'horse.md'), 'utf8')).toBe(
      'md'
    );
    expect(fs.existsSync(path.join(fixture.outDir, 'ignored.xyz'))).toBe(false);
  });
});
