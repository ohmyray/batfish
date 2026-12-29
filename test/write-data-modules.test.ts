'use strict';
import type { BatfishConfig } from '@israyyo/batfish-types';

import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';

const nativeRequire = createRequire(import.meta.url);
import mkdirp from 'mkdirp';
import tempy from 'tempy';
import writeDataModules from '../packages/core/src/build/write-data-modules';

describe('writeDataModules', () => {
  let tmp: string | null = null;

  const createAndReadDataModules = (
    batfishConfig: Partial<BatfishConfig>,
    siteData?: any
  ): Promise<Map<string, any>> => {
    const directory = tempy.directory();
    tmp = directory;
    batfishConfig.temporaryDirectory = directory;
    return mkdirp(directory)
      .then(() => writeDataModules(batfishConfig as BatfishConfig, siteData))
      .then((filePaths: string[]) => {
        const result = new Map<string, any>();
        filePaths.forEach((p: string) => {
          result.set(
            path.relative(directory, p).replace(/\\/g, '/'),
            nativeRequire(p)
          );
        });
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
        dataSelectors: {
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
        dataSelectors: {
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
