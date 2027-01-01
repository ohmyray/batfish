import type { BatfishConfig, BatfishPageData } from '@israyyo/batfish-types';

import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';
import mkdirp from 'mkdirp';
import tempy from 'tempy';
import writePageModule from '../../../packages/core/src/build/pages/write-page-module';
import { normalizePath } from '../../../packages/core/src/shared/utils/normalize-path';

describe('writePageModule', () => {
  let tmp: string | null = null;
  const pageComponentPath = path.join(
    __dirname,
    '../../fixtures/write-page-module/page-component-module.js'
  );

  const createAndReadPageModule = async (
    batfishConfig: Partial<BatfishConfig>,
    pageData: Pick<BatfishPageData, 'path' | 'filePath'> & {
      frontMatter?: Record<string, any>;
    }
  ): Promise<any> => {
    // Expand Windows 8.3 short paths (for example RUNNER~1 in CI) so Vite
    // module loading sees the same canonical path as the filesystem.
    tmp = fs.realpathSync.native(tempy.directory());
    batfishConfig.cacheDir = tmp;
    await mkdirp(tmp);
    const filePath = await writePageModule(
      batfishConfig as BatfishConfig,
      pageData as BatfishPageData
    );
    const url = pathToFileURL(filePath);
    url.searchParams.set('t', `${Date.now()}-${Math.random()}`);
    return import(url.href);
  };

  afterEach(() => {
    if (tmp) {
      fs.rmSync(tmp, { recursive: true, force: true });
      tmp = null;
    }
  });

  test('home without any front matter', () => {
    return createAndReadPageModule(
      {},
      {
        path: '/',
        filePath: pageComponentPath
      }
    ).then((result) => {
      expect({ ...result }).toEqual({
        component: {
          // Export of page-component-module.js
          pageComponent: true
        },
        props: {}
      });
    });
  });

  test('rewrites a cached page module when the file was removed', async () => {
    tmp = fs.realpathSync.native(tempy.directory());
    const cache = new Map<string, string>();
    const config = { cacheDir: tmp } as BatfishConfig;
    const pageData = {
      path: '/404/',
      filePath: pageComponentPath
    } as BatfishPageData;

    const filePath = await writePageModule(config, pageData, cache);
    fs.rmSync(filePath);
    const rewritten = await writePageModule(config, pageData, cache);

    expect(rewritten).toBe(filePath);
    expect(fs.existsSync(filePath)).toBe(true);
  });

  test('keeps a stable import path and enables HMR acceptance in development', async () => {
    tmp = fs.realpathSync.native(tempy.directory());
    const config = { cacheDir: tmp } as BatfishConfig;
    const pageData = {
      path: '/watch/',
      filePath: pageComponentPath,
      frontMatter: {}
    } as BatfishPageData;
    const filePath = await writePageModule(config, pageData);
    const content = fs.readFileSync(filePath, 'utf8');
    expect(content).toContain(JSON.stringify(normalizePath(pageComponentPath)));
    expect(content).not.toContain('batfish-watch=');
    expect(content).toContain('import.meta.webpackHot.accept()');
    const url = pathToFileURL(filePath);
    url.searchParams.set('t', `${Date.now()}-${Math.random()}`);
    const result = await import(url.href);
    expect(result.component).toEqual({ pageComponent: true });
  });

  test('omits HMR acceptance from production page modules', async () => {
    tmp = fs.realpathSync.native(tempy.directory());
    const config = { cacheDir: tmp, production: true } as BatfishConfig;
    const pageData = {
      path: '/watch/',
      filePath: pageComponentPath,
      frontMatter: {}
    } as BatfishPageData;
    const filePath = await writePageModule(config, pageData);
    const content = fs.readFileSync(filePath, 'utf8');
    expect(content).not.toContain('webpackHot');
  });

  test('non-home with front matter', () => {
    return createAndReadPageModule(
      {
        cacheDir: '/tmp'
      },
      {
        path: '/foo',
        filePath: pageComponentPath,
        frontMatter: {
          title: 'Pigman'
        }
      }
    ).then((result) => {
      expect({ ...result }).toEqual({
        component: {
          // Export of page-component-module.js
          pageComponent: true
        },
        props: {
          frontMatter: {
            title: 'Pigman'
          }
        }
      });
    });
  });
});
