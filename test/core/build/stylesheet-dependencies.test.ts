import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  collectStylesheetDependencies,
  extractCssImportSpecifiers,
  resolveStylesheetImport
} from '../../../packages/core/src/build/css/stylesheet-dependencies';

describe('stylesheet dependencies', () => {
  let tempRoot: string | undefined;

  afterEach(() => {
    if (tempRoot) {
      fs.rmSync(tempRoot, { recursive: true, force: true });
      tempRoot = undefined;
    }
  });

  test('extracts import specifiers from quoted, url(), media, and layer rules', () => {
    const css = `
      @charset "utf-8";
      @import "./a.css";
      @import url('b.css') screen and (min-width: 20px);
      @import url( c.css );
      @IMPORT url("d.css?v=1#hash") layer(theme);
      /* @import "ignored-comment.css"; */
      .example { content: "@import 'ignored-string.css'"; }
      @media print { @import "inside-media.css"; }
    `;
    expect(extractCssImportSpecifiers(css)).toEqual([
      './a.css',
      'b.css',
      'c.css',
      'd.css?v=1#hash',
      'inside-media.css'
    ]);
  });

  test('decodes escaped characters inside imported paths', () => {
    expect(
      extractCssImportSpecifiers(
        '@import "space\\ file.css"; @import url(paren\\)name.css);'
      )
    ).toEqual(['space file.css', 'paren)name.css']);
  });

  test('resolves local import paths and skips URLs, root paths, and fragments', () => {
    const fromFile = path.join('styles', 'main.css');
    expect(
      resolveStylesheetImport(fromFile, './parts/theme.css?v=1#intro')
    ).toBe(path.resolve('styles', 'parts', 'theme.css'));
    expect(resolveStylesheetImport(fromFile, '../shared/my%20file.css')).toBe(
      path.resolve('shared', 'my file.css')
    );
    expect(
      resolveStylesheetImport(fromFile, 'https://example.com/a.css')
    ).toBeUndefined();
    expect(
      resolveStylesheetImport(fromFile, '//cdn.example.com/a.css')
    ).toBeUndefined();
    expect(resolveStylesheetImport(fromFile, '/root.css')).toBeUndefined();
    expect(resolveStylesheetImport(fromFile, '#fragment')).toBeUndefined();
    expect(
      resolveStylesheetImport(fromFile, 'data:text/css,body{}')
    ).toBeUndefined();
  });

  test('collects nested imports once, handles cycles, and keeps missing targets', () => {
    tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'batfish-css-deps-'));
    const rootFile = path.join(tempRoot, 'main.css');
    const first = path.join(tempRoot, 'a.css');
    const nested = path.join(tempRoot, 'nested.css');
    const missing = path.join(tempRoot, 'missing.css');
    fs.writeFileSync(
      rootFile,
      `@import "./a.css";\n@import "./missing.css";\n@import "https://example.com/remote.css";\n`
    );
    fs.writeFileSync(
      first,
      `@import url("./nested.css");\n@import "./main.css";\n`
    );
    fs.writeFileSync(nested, `@import "./a.css";\n`);

    const dependencies = collectStylesheetDependencies([rootFile]);
    expect(dependencies).toEqual(
      expect.arrayContaining([first, missing, nested, rootFile])
    );
    expect(dependencies).toHaveLength(4);
  });
});
