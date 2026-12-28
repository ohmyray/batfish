// @ts-nocheck
'use strict';

import got from 'got';
import fs from 'fs';
import pify from 'pify';
import path from 'path';
import tempy from 'tempy';
import compileStylesheets from '../src/node/compile-stylesheets';

vi.mock('got', () => {
  return { default: vi.fn() };
});

describe('compileStylesheets', () => {
  let tmp;
  let cacheDir;
  let batfishConfig;

  beforeEach(() => {
    tmp = tempy.directory();
    cacheDir = tempy.directory();
    process.env.BATFISH_CACHE_DIR = cacheDir;
    compileStylesheets._clearUrlCache();
    // This url() reference should be transformed into an absolute URL.
    const mockUrlCss = `
      @font-face {
        font-family: 'mock-style';
        src: url('assets/mock-style.woff') format('woff2');
      }
      .mock-style { color: brown; }
    `;
    got.mockImplementation((arg) => {
      if (arg === 'https://www.mapbox.com/mock-style.css') {
        return Promise.resolve({
          body: mockUrlCss
        });
      }
      return Promise.reject(new Error('Unexpected URL.'));
    });

    batfishConfig = {
      outputDirectory: tmp,
      publicAssetsPath: 'assets',
      // Test URLs, globs, and absolute filenames.
      stylesheets: [
        'https://www.mapbox.com/mock-style.css',
        path.join(__dirname, './fixtures/stylesheets/*.css'),
        [
          path.join(__dirname, './fixtures/stylesheets/inner/*.css'),
          '!**/d.css'
        ],
        path.join(__dirname, './fixtures/stylesheets/inner/innermost/e.css')
      ],
      siteBasePath: '/mock/base/path'
    };
  });

  afterEach(() => {
    delete process.env.BATFISH_CACHE_DIR;
    fs.rmSync(tmp, { recursive: true, force: true });
    fs.rmSync(cacheDir, { recursive: true, force: true });
  });

  test('writes expected CSS file', () => {
    return compileStylesheets(batfishConfig)
      .then((cssFilePath) => pify(fs.readFile)(cssFilePath, 'utf8'))
      .then((css) => {
        expect(css).toMatchSnapshot();
      });
  });

  test('creates a source map', () => {
    return compileStylesheets(batfishConfig).then((cssFilePath) => {
      expect(fs.existsSync(cssFilePath + '.map')).toBe(true);
    });
  });

  test('copies url-referenced assets', () => {
    return compileStylesheets(batfishConfig).then(() => {
      expect(fs.readdirSync(tmp)).toEqual([
        // Hashes of these woff2 files are based on the text content, so
        // should stay constant between tests.
        'a_994d9585.woff2',
        'batfish-styles.css',
        'batfish-styles.css.map',
        'c_675d172a.woff2',
        'e_24153b0b.woff2'
      ]);
    });
  });

  test('minimizes in production', () => {
    return compileStylesheets(
      Object.assign({}, batfishConfig, {
        production: true
      })
    )
      .then((cssFilePath) => {
        // [a-f0-9]{32} matches md5 hash.
        expect(path.basename(cssFilePath)).toMatch(
          /batfish-styles-[a-f0-9]{32}\.css$/
        );
        return pify(fs.readFile)(cssFilePath, 'utf8');
      })
      .then((css) => {
        expect(css).toMatchSnapshot();
      });
  });

  test('reuses a fresh remote stylesheet from the disk cache', async () => {
    const url = 'https://www.mapbox.com/disk-fresh.css';
    got.mockClear();
    got.mockImplementation((requestUrl) => {
      if (requestUrl === url) {
        return Promise.resolve({
          body: '.cached { color: red; }',
          headers: {
            etag: '"v1"',
            'cache-control': 'max-age=3600'
          }
        });
      }
      return Promise.reject(new Error('Unexpected URL.'));
    });
    const config = Object.assign({}, batfishConfig, { stylesheets: [url] });
    const firstDir = tempy.directory();
    const secondDir = tempy.directory();
    await compileStylesheets(config, firstDir);
    expect(got).toHaveBeenCalledTimes(1);
    compileStylesheets._clearUrlCache();
    await compileStylesheets(config, secondDir);
    expect(got).toHaveBeenCalledTimes(1);
    const css = fs.readFileSync(
      path.join(secondDir, 'batfish-styles.css'),
      'utf8'
    );
    expect(css).toContain('.cached { color: red; }');
    fs.rmSync(firstDir, { recursive: true, force: true });
    fs.rmSync(secondDir, { recursive: true, force: true });
  });

  test('revalidates a stale remote stylesheet with its ETag', async () => {
    const url = 'https://www.mapbox.com/disk-stale.css';
    got.mockClear();
    let calls = 0;
    got.mockImplementation((requestUrl, options) => {
      if (requestUrl !== url) {
        return Promise.reject(new Error('Unexpected URL.'));
      }
      calls += 1;
      if (calls === 1) {
        return Promise.resolve({
          body: '.stale { color: red; }',
          headers: {
            etag: '"abc"',
            'cache-control': 'max-age=0'
          }
        });
      }
      expect(options.headers['if-none-match']).toBe('"abc"');
      return Promise.resolve({ statusCode: 304 });
    });
    const config = Object.assign({}, batfishConfig, { stylesheets: [url] });
    const firstDir = tempy.directory();
    const secondDir = tempy.directory();
    await compileStylesheets(config, firstDir);
    compileStylesheets._clearUrlCache();
    await compileStylesheets(config, secondDir);
    expect(got).toHaveBeenCalledTimes(2);
    const css = fs.readFileSync(
      path.join(secondDir, 'batfish-styles.css'),
      'utf8'
    );
    expect(css).toContain('.stale { color: red; }');
    fs.rmSync(firstDir, { recursive: true, force: true });
    fs.rmSync(secondDir, { recursive: true, force: true });
  });

  test('reuses cached local stylesheets and invalidates changed files', async () => {
    const watchDir = tempy.directory();
    const outputDir = tempy.directory();
    const cssFile = path.join(watchDir, 'site.css');
    fs.writeFileSync(cssFile, '.a { color: red; }');
    const cache = new Map();
    const config = Object.assign({}, batfishConfig, {
      stylesheets: [cssFile]
    });
    const readSpy = vi.spyOn(fs, 'readFile');
    const normalizedCssFile = path.normalize(cssFile);
    const sourceReads = () =>
      readSpy.mock.calls.filter(
        (call) => path.normalize(call[0]) === normalizedCssFile
      ).length;

    try {
      await compileStylesheets(config, outputDir, cache);
      expect(sourceReads()).toBe(1);
      readSpy.mockClear();

      await compileStylesheets(config, outputDir, cache);
      expect(sourceReads()).toBe(0);

      fs.writeFileSync(cssFile, '.a { color: blue; }');
      const future = new Date(Date.now() + 5000);
      fs.utimesSync(cssFile, future, future);
      await compileStylesheets(config, outputDir, cache);
      const css = fs.readFileSync(
        path.join(outputDir, 'batfish-styles.css'),
        'utf8'
      );
      expect(css).toContain('color: blue');
    } finally {
      readSpy.mockRestore();
      fs.rmSync(watchDir, { recursive: true, force: true });
      fs.rmSync(outputDir, { recursive: true, force: true });
    }
  });
});
