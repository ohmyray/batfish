import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  computeCssCacheKey,
  resolveCssBuildCacheDirectory,
  restoreCssCache,
  saveCssCache
} from '../../../packages/core/src/build/css/css-build-cache';

function createTempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'batfish-css-cache-'));
}

describe('css-build-cache', () => {
  let root: string;
  let stylesheetPath: string;
  let config: any;

  beforeEach(() => {
    root = createTempDir();
    stylesheetPath = path.join(root, 'style.css');
    fs.writeFileSync(stylesheetPath, '.a { color: red; }');
    config = {
      incremental: true,
      temporaryDirectory: path.join(root, 'tmp'),
      production: true,
      productionDevtool: undefined,
      siteBasePath: '/',
      publicAssetsPath: 'assets',
      browserslist: undefined,
      devBrowserslist: undefined,
      stylesheets: [stylesheetPath],
      postcss: { plugins: [{ postcssPlugin: 'autoprefixer' }] }
    };
  });

  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  test('resolves a cache directory only for eligible incremental configs', () => {
    const cacheDirectory = resolveCssBuildCacheDirectory(config);
    expect(cacheDirectory).toBeTypeOf('string');
    expect(cacheDirectory).toContain(path.join('css-cache', 'v2'));

    expect(
      resolveCssBuildCacheDirectory({ ...config, incremental: false })
    ).toBeUndefined();
    expect(resolveCssBuildCacheDirectory(config, new Map())).toBeUndefined();
    expect(
      resolveCssBuildCacheDirectory({ ...config, stylesheets: ['*.css'] })
    ).toBeUndefined();
    expect(
      resolveCssBuildCacheDirectory({
        ...config,
        postcss: { plugins: [] }
      })
    ).toBeUndefined();
  });

  test('rejects literal stylesheets with url() references', () => {
    fs.writeFileSync(stylesheetPath, '.a { background: url(./image.png); }');
    expect(resolveCssBuildCacheDirectory(config)).toBeUndefined();
  });

  test('computes stable keys that change with config or file content', () => {
    const firstKey = computeCssCacheKey(config, [stylesheetPath]);
    expect(computeCssCacheKey(config, [stylesheetPath])).toBe(firstKey);
    expect(
      computeCssCacheKey({ ...config, production: false }, [stylesheetPath])
    ).not.toBe(firstKey);

    fs.writeFileSync(stylesheetPath, '.a { color: blue; }');
    expect(computeCssCacheKey(config, [stylesheetPath])).not.toBe(firstKey);
  });

  test('restores cached CSS and source maps into the output directory', async () => {
    const cacheDirectory = createTempDir();
    const outputDirectory = createTempDir();
    fs.writeFileSync(
      path.join(cacheDirectory, 'batfish-styles-abc.css'),
      '.a{}'
    );
    fs.writeFileSync(
      path.join(cacheDirectory, 'batfish-styles-abc.css.map'),
      '{}'
    );

    const restored = await restoreCssCache(cacheDirectory, outputDirectory);

    expect(restored).toBe(path.join(outputDirectory, 'batfish-styles-abc.css'));
    expect(
      fs.readFileSync(
        path.join(outputDirectory, 'batfish-styles-abc.css'),
        'utf8'
      )
    ).toBe('.a{}');
    expect(
      fs.existsSync(path.join(outputDirectory, 'batfish-styles-abc.css.map'))
    ).toBe(true);
    expect(
      await restoreCssCache(path.join(root, 'missing'), outputDirectory)
    ).toBeUndefined();
  });

  test('saves CSS cache entries and keeps the two newest directories', async () => {
    const cacheRoot = path.join(root, 'css-cache', 'v2');
    const directories = ['key-1', 'key-2', 'key-3'].map((name) =>
      path.join(cacheRoot, name)
    );
    for (const directory of directories) {
      const sourceDirectory = createTempDir();
      fs.writeFileSync(
        path.join(sourceDirectory, 'batfish-styles.css'),
        '.a{}'
      );
      await saveCssCache(sourceDirectory, directory);
      fs.rmSync(sourceDirectory, { recursive: true, force: true });
      // Ensure deterministic modification-time ordering.
      await new Promise((resolve) => setTimeout(resolve, 15));
    }
    const remaining = fs
      .readdirSync(cacheRoot)
      .filter((name) => fs.statSync(path.join(cacheRoot, name)).isDirectory())
      .sort();
    expect(remaining).toEqual(['key-2', 'key-3']);
  });
});
