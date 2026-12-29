'use strict';
import type { BatfishConfig } from '@israyyo/batfish-types';

import fs from 'fs';
import os from 'os';
import path from 'path';
import nonPageFiles from '../packages/core/src/build/non-page-files';

function createFixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'batfish-non-pages-'));
  const pagesDirectory = path.join(root, 'pages');
  const outputDirectory = path.join(root, 'output');
  fs.mkdirSync(path.join(pagesDirectory, 'nested'), { recursive: true });
  fs.writeFileSync(path.join(pagesDirectory, 'image.png'), 'png');
  fs.writeFileSync(path.join(pagesDirectory, 'notes.txt'), 'notes');
  fs.writeFileSync(path.join(pagesDirectory, 'nested', 'asset.svg'), 'svg');
  fs.writeFileSync(path.join(pagesDirectory, 'home.js'), 'js');
  fs.writeFileSync(path.join(pagesDirectory, 'horse.md'), 'md');
  fs.writeFileSync(path.join(pagesDirectory, 'component.jsx'), 'jsx');
  fs.writeFileSync(path.join(pagesDirectory, 'script.ts'), 'ts');
  fs.writeFileSync(path.join(pagesDirectory, 'page.tsx'), 'tsx');
  fs.writeFileSync(path.join(pagesDirectory, 'ignored.xyz'), 'xyz');
  fs.writeFileSync(path.join(pagesDirectory, 'Thumbs.db'), 'junk');
  return { root, pagesDirectory, outputDirectory };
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
    await nonPageFiles.copy(fixture as unknown as BatfishConfig);
    expect(
      fs.readFileSync(path.join(fixture.outputDirectory, 'image.png'), 'utf8')
    ).toBe('png');
    expect(
      fs.readFileSync(path.join(fixture.outputDirectory, 'notes.txt'), 'utf8')
    ).toBe('notes');
    expect(
      fs.readFileSync(
        path.join(fixture.outputDirectory, 'nested', 'asset.svg'),
        'utf8'
      )
    ).toBe('svg');
    expect(fs.existsSync(path.join(fixture.outputDirectory, 'home.js'))).toBe(
      false
    );
    expect(fs.existsSync(path.join(fixture.outputDirectory, 'horse.md'))).toBe(
      false
    );
    expect(
      fs.existsSync(path.join(fixture.outputDirectory, 'component.jsx'))
    ).toBe(false);
    expect(fs.existsSync(path.join(fixture.outputDirectory, 'script.ts'))).toBe(
      false
    );
    expect(fs.existsSync(path.join(fixture.outputDirectory, 'page.tsx'))).toBe(
      false
    );
    expect(fs.existsSync(path.join(fixture.outputDirectory, 'Thumbs.db'))).toBe(
      false
    );
  });

  test('copies files designated by unprocessedPageFiles option', async () => {
    await nonPageFiles.copy({
      ...fixture,
      unprocessedPageFiles: ['**/home.js', '**/horse.md', '**/page.tsx']
    } as unknown as BatfishConfig);
    expect(
      fs.readFileSync(path.join(fixture.outputDirectory, 'home.js'), 'utf8')
    ).toBe('js');
    expect(
      fs.readFileSync(path.join(fixture.outputDirectory, 'horse.md'), 'utf8')
    ).toBe('md');
    expect(
      fs.readFileSync(path.join(fixture.outputDirectory, 'page.tsx'), 'utf8')
    ).toBe('tsx');
  });

  test('ignores files designated by ignoreWithinPagesDirectory option', async () => {
    await nonPageFiles.copy({
      ...fixture,
      ignoreWithinPagesDirectory: ['**/*.txt', '*.xyz']
    } as unknown as BatfishConfig);
    expect(fs.existsSync(path.join(fixture.outputDirectory, 'notes.txt'))).toBe(
      false
    );
    expect(
      fs.existsSync(path.join(fixture.outputDirectory, 'ignored.xyz'))
    ).toBe(false);
    expect(fs.existsSync(path.join(fixture.outputDirectory, 'image.png'))).toBe(
      true
    );
  });

  test('ignores unprocessedPageFiles files designated by ignoreWithinPagesDirectory option', async () => {
    await nonPageFiles.copy({
      ...fixture,
      unprocessedPageFiles: ['**/home.js', '**/horse.md'],
      ignoreWithinPagesDirectory: ['**/*.js', '*.xyz']
    } as unknown as BatfishConfig);
    expect(fs.existsSync(path.join(fixture.outputDirectory, 'home.js'))).toBe(
      false
    );
    expect(
      fs.readFileSync(path.join(fixture.outputDirectory, 'horse.md'), 'utf8')
    ).toBe('md');
    expect(
      fs.existsSync(path.join(fixture.outputDirectory, 'ignored.xyz'))
    ).toBe(false);
  });
});
