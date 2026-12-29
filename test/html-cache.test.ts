'use strict';

import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  computeHtmlCacheKey,
  restoreHtmlCache,
  saveHtmlCache
} from '../packages/core/src/build/html-cache';

describe('incremental HTML cache', () => {
  let root: string;
  let outputDirectory: string;
  let temporaryDirectory: string;

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'batfish-html-cache-'));
    outputDirectory = path.join(root, 'output');
    temporaryDirectory = path.join(root, 'tmp');
    fs.mkdirSync(path.join(outputDirectory, 'guide'), { recursive: true });
    fs.mkdirSync(temporaryDirectory, { recursive: true });
    fs.writeFileSync(path.join(outputDirectory, 'index.html'), 'index');
    fs.writeFileSync(
      path.join(outputDirectory, 'guide', 'index.html'),
      'guide'
    );
  });

  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  function createConfig(extra: Record<string, any> = {}): any {
    return {
      outputDirectory,
      temporaryDirectory,
      siteBasePath: '/base/',
      publicAssetsPath: 'assets',
      production: true,
      spa: false,
      staticHtmlInlineDeferCss: false,
      inlineJs: [],
      ...extra
    };
  }

  test('changes the key when build inputs change', () => {
    const config = createConfig();
    const cssPath = path.join(root, 'styles.css');
    fs.writeFileSync(cssPath, '.a { color: red; }');
    const first = computeHtmlCacheKey(config, {
      clientHash: 'client-1',
      staticHash: 'static-1',
      assets: { app: { js: 'app.js' } },
      cssFilename: cssPath
    });
    expect(
      computeHtmlCacheKey(config, {
        clientHash: 'client-2',
        staticHash: 'static-1',
        assets: { app: { js: 'app.js' } },
        cssFilename: cssPath
      })
    ).not.toBe(first);
    expect(
      computeHtmlCacheKey(config, {
        clientHash: 'client-1',
        staticHash: 'static-1',
        assets: { app: { js: 'other.js' } },
        cssFilename: cssPath
      })
    ).not.toBe(first);

    fs.writeFileSync(cssPath, '.a { color: blue; }');
    expect(
      computeHtmlCacheKey(config, {
        clientHash: 'client-1',
        staticHash: 'static-1',
        assets: { app: { js: 'app.js' } },
        cssFilename: cssPath
      })
    ).not.toBe(first);
  });

  test('is stable when asset manifest keys are emitted in a different order', () => {
    const config = createConfig();
    const first = computeHtmlCacheKey(config, {
      clientHash: 'client',
      staticHash: 'static',
      assets: {
        app: { js: 'app.js', css: 'app.css' },
        vendor: { js: 'vendor.js' },
        '': { js: ['shared.js', 'lazy.js'] }
      }
    });
    const reordered = computeHtmlCacheKey(config, {
      clientHash: 'client',
      staticHash: 'static',
      assets: {
        '': { js: ['shared.js', 'lazy.js'] },
        vendor: { js: 'vendor.js' },
        app: { css: 'app.css', js: 'app.js' }
      }
    });
    expect(reordered).toBe(first);
  });

  test('restores cached HTML after the output directory is cleaned', async () => {
    const config = createConfig();
    const key = computeHtmlCacheKey(config, { clientHash: 'c1' });
    await saveHtmlCache(config, key);

    fs.rmSync(outputDirectory, { recursive: true, force: true });
    fs.mkdirSync(outputDirectory, { recursive: true });

    expect(await restoreHtmlCache(config, key)).toBe(true);
    expect(
      fs.readFileSync(path.join(outputDirectory, 'index.html'), 'utf8')
    ).toBe('index');
    expect(
      fs.readFileSync(path.join(outputDirectory, 'guide', 'index.html'), 'utf8')
    ).toBe('guide');
    expect(await restoreHtmlCache(config, 'unknown-key')).toBe(false);
  });
});
