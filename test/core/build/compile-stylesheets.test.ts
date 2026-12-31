import autoprefixer from 'autoprefixer';
import got from 'got';
import fs from 'fs';
import pify from 'pify';
import path from 'path';
import tempy from 'tempy';
import compileStylesheets from '../../../packages/core/src/build/css/compile-stylesheets';
import { asMock } from '../../test-util/mock';
const mockgot = asMock(got);
const mockfs = asMock(fs);

vi.mock('got', () => {
  return { default: vi.fn() };
});

describe('compileStylesheets', () => {
  let tmp: string;
  let cacheDir: string;
  let batfishConfig: any;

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
    mockgot.mockImplementation((arg: any) => {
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
        path.join(__dirname, '../../fixtures/stylesheets/*.css'),
        [
          path.join(__dirname, '../../fixtures/stylesheets/inner/*.css'),
          '!**/d.css'
        ],
        path.join(__dirname, '../../fixtures/stylesheets/inner/innermost/e.css')
      ],
      siteBasePath: '/mock/base/path',
      postcss: { plugins: [] }
    };
  });

  afterEach(() => {
    delete process.env.BATFISH_CACHE_DIR;
    mockfs.rmSync(tmp, { recursive: true, force: true });
    mockfs.rmSync(cacheDir, { recursive: true, force: true });
  });

  test('writes expected CSS file', () => {
    return compileStylesheets(batfishConfig)
      .then((cssFilePath) => pify(mockfs.readFile)(cssFilePath, 'utf8'))
      .then((css) => {
        expect(css).toMatchSnapshot();
      });
  });

  test('creates a source map', () => {
    return compileStylesheets(batfishConfig).then((cssFilePath: any) => {
      expect(mockfs.existsSync(cssFilePath + '.map')).toBe(true);
    });
  });

  test('copies url-referenced assets', () => {
    return compileStylesheets(batfishConfig).then(() => {
      expect(mockfs.readdirSync(tmp)).toEqual([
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
      .then((cssFilePath: any) => {
        // [a-f0-9]{32} matches md5 hash.
        expect(path.basename(cssFilePath)).toMatch(
          /batfish-styles-[a-f0-9]{32}\.css$/
        );
        return pify(mockfs.readFile)(cssFilePath, 'utf8');
      })
      .then((css) => {
        expect(css).toMatchSnapshot();
      });
  });

  test('omits source maps in production unless productionDevtool enables them', async () => {
    const outputDir = tempy.directory();
    const cssFilePath = await compileStylesheets(
      Object.assign({}, batfishConfig, { production: true }),
      outputDir
    );
    expect(mockfs.existsSync(`${cssFilePath}.map`)).toBe(false);
    expect(mockfs.readFileSync(cssFilePath, 'utf8')).not.toContain(
      'sourceMappingURL'
    );

    const mappedDir = tempy.directory();
    const mappedCssPath = await compileStylesheets(
      Object.assign({}, batfishConfig, {
        production: true,
        productionDevtool: 'source-map'
      }),
      mappedDir
    );
    expect(mockfs.existsSync(`${mappedCssPath}.map`)).toBe(true);
    expect(mockfs.readFileSync(mappedCssPath, 'utf8')).toContain(
      'sourceMappingURL'
    );
    mockfs.rmSync(outputDir, { recursive: true, force: true });
    mockfs.rmSync(mappedDir, { recursive: true, force: true });
  });

  test('reuses compiled CSS from the incremental cache when inputs are unchanged', async () => {
    const fixture = tempy.directory();
    const stylesheetPath = path.join(fixture, 'style.css');
    const temporaryDirectory = path.join(fixture, 'tmp');
    const outputDirectory = path.join(fixture, 'output');
    fs.mkdirSync(temporaryDirectory, { recursive: true });
    fs.writeFileSync(stylesheetPath, '.cache-test { color: red; }');
    const config = {
      ...batfishConfig,
      outputDirectory,
      temporaryDirectory,
      stylesheets: [stylesheetPath],
      production: true,
      incremental: true,
      postcss: {
        plugins: [
          autoprefixer({ overrideBrowserslist: ['> 5%', 'last 2 versions'] })
        ]
      }
    };

    const firstPath = await compileStylesheets(config);
    if (!firstPath) throw new Error('Expected compiled CSS path');
    const firstCss = fs.readFileSync(firstPath, 'utf8');
    const cacheRoot = path.join(temporaryDirectory, 'css-cache', 'v2');
    expect(fs.readdirSync(cacheRoot)).toHaveLength(1);

    fs.rmSync(outputDirectory, { recursive: true, force: true });
    fs.mkdirSync(outputDirectory, { recursive: true });
    const secondPath = await compileStylesheets(config);
    if (!secondPath) throw new Error('Expected cached CSS path');
    expect(secondPath).toBe(firstPath);
    expect(fs.readFileSync(secondPath, 'utf8')).toBe(firstCss);

    fs.writeFileSync(stylesheetPath, '.cache-test { color: blue; }');
    const thirdPath = await compileStylesheets(config);
    if (!thirdPath) throw new Error('Expected recompiled CSS path');
    expect(fs.readFileSync(thirdPath, 'utf8')).not.toBe(firstCss);
    fs.rmSync(fixture, { recursive: true, force: true });
  });

  test('reuses a fresh remote stylesheet from the disk cache', async () => {
    const url = 'https://www.mapbox.com/disk-fresh.css';
    mockgot.mockClear();
    mockgot.mockImplementation((requestUrl: any) => {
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
    expect(mockgot).toHaveBeenCalledTimes(1);
    compileStylesheets._clearUrlCache();
    await compileStylesheets(config, secondDir);
    expect(mockgot).toHaveBeenCalledTimes(1);
    const css = mockfs.readFileSync(
      path.join(secondDir, 'batfish-styles.css'),
      'utf8'
    );
    expect(css).toContain('.cached { color: red; }');
    mockfs.rmSync(firstDir, { recursive: true, force: true });
    mockfs.rmSync(secondDir, { recursive: true, force: true });
  });

  test('revalidates a stale remote stylesheet with its ETag', async () => {
    const url = 'https://www.mapbox.com/disk-stale.css';
    mockgot.mockClear();
    let calls = 0;
    mockgot.mockImplementation((requestUrl: any, options: any) => {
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
    expect(mockgot).toHaveBeenCalledTimes(2);
    const css = mockfs.readFileSync(
      path.join(secondDir, 'batfish-styles.css'),
      'utf8'
    );
    expect(css).toContain('.stale { color: red; }');
    mockfs.rmSync(firstDir, { recursive: true, force: true });
    mockfs.rmSync(secondDir, { recursive: true, force: true });
  });

  test('reuses cached local stylesheets and invalidates changed files', async () => {
    const watchDir = tempy.directory();
    const outputDir = tempy.directory();
    const cssFile = path.join(watchDir, 'site.css');
    mockfs.writeFileSync(cssFile, '.a { color: red; }');
    const cache = new Map();
    const config = Object.assign({}, batfishConfig, {
      stylesheets: [cssFile]
    });
    const readSpy = vi.spyOn(mockfs, 'readFile');
    const normalizedCssFile = path.normalize(cssFile);
    const sourceReads = () =>
      readSpy.mock.calls.filter(
        (call: any[]) => path.normalize(String(call[0])) === normalizedCssFile
      ).length;

    try {
      await compileStylesheets(config, outputDir, cache);
      expect(sourceReads()).toBe(1);
      readSpy.mockClear();

      await compileStylesheets(config, outputDir, cache);
      expect(sourceReads()).toBe(0);

      mockfs.writeFileSync(cssFile, '.a { color: blue; }');
      const future = new Date(Date.now() + 5000);
      mockfs.utimesSync(cssFile, future, future);
      await compileStylesheets(config, outputDir, cache);
      const css = mockfs.readFileSync(
        path.join(outputDir, 'batfish-styles.css'),
        'utf8'
      );
      expect(css).toContain('color: blue');
    } finally {
      readSpy.mockRestore();
      mockfs.rmSync(watchDir, { recursive: true, force: true });
      mockfs.rmSync(outputDir, { recursive: true, force: true });
    }
  });
});
