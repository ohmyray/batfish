import type { BatfishConfig } from '@israyyo/batfish-types';

import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';
import mkdirp from 'mkdirp';
import tempy from 'tempy';
import writeDataModules from '../../../packages/core/src/build/pages/write-data-modules';
import { normalizePath } from '../../../packages/core/src/shared/utils/normalize-path';

describe('writeDataModules', () => {
  let tmp: string | null = null;

  const createAndReadDataModules = (
    batfishConfig: Partial<BatfishConfig>,
    siteData?: any
  ): Promise<Map<string, any>> => {
    // Expand Windows 8.3 short paths (for example RUNNER~1 in CI) so Vite
    // module loading sees the same canonical path as the filesystem.
    const directory = fs.realpathSync.native(tempy.directory());
    tmp = directory;
    batfishConfig.cacheDir = directory;
    return mkdirp(directory)
      .then(() => writeDataModules(batfishConfig as BatfishConfig, siteData))
      .then(async (filePaths: string[]) => {
        const result = new Map<string, any>();
        for (const p of filePaths) {
          const url = pathToFileURL(p);
          url.searchParams.set('t', `${Date.now()}-${Math.random()}`);
          const imported = await import(url.href);
          result.set(
            normalizePath(path.relative(directory, p)),
            imported.default
          );
        }
        return result;
      });
  };

  afterEach(() => {
    if (tmp) {
      fs.rmSync(tmp, { recursive: true, force: true });
      tmp = null;
    }
  });

  test('no data selectors', () => {
    return createAndReadDataModules({}).then((result) => {
      expect(result.size).toBe(0);
    });
  });

  test('one data selector', () => {
    const siteData = {
      horseNames: ['jack', 'jill', 'biff']
    };
    return createAndReadDataModules(
      {
        data: {
          namesOfHorses: (siteData: any) => siteData.horseNames.sort()
        }
      },
      siteData
    ).then((result) => {
      expect(result.size).toBe(1);
      expect(result.get('data/names-of-horses.js')).toEqual([
        'biff',
        'jack',
        'jill'
      ]);
    });
  });

  test('three data selectors', () => {
    const siteData = {
      horseNames: ['jack', 'jill', 'biff'],
      pigNames: ['ed', 'ron']
    };
    return createAndReadDataModules(
      {
        data: {
          namesOfHorses: (siteData: any) => siteData.horseNames.sort(),
          notFromSiteData: () => ({ one: 1, two: 2 }),
          allNames: (siteData: any) =>
            siteData.horseNames.concat(siteData.pigNames).sort()
        }
      },
      siteData
    ).then((result) => {
      expect(result.size).toBe(3);
      expect(result.get('data/names-of-horses.js')).toEqual([
        'biff',
        'jack',
        'jill'
      ]);
      expect(result.get('data/not-from-site-data.js')).toEqual({
        one: 1,
        two: 2
      });
      expect(result.get('data/all-names.js')).toEqual([
        'biff',
        'ed',
        'jack',
        'jill',
        'ron'
      ]);
    });
  });
});
