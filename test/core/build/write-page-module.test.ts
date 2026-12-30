import type { BatfishConfig, BatfishPageData } from '@israyyo/batfish-types';

import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';
import mkdirp from 'mkdirp';
import tempy from 'tempy';
import writePageModule from '../../../packages/core/src/build/pages/write-page-module';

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
    tmp = tempy.directory();
    batfishConfig.temporaryDirectory = tmp;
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

  test('non-home with front matter', () => {
    return createAndReadPageModule(
      {
        temporaryDirectory: '/tmp'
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
