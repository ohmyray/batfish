'use strict';

import { get } from 'lodash-es';
import pify from 'pify';
import fs from 'fs';
import path from 'path';
import pathType from 'path-type';

const examplesDirectory = path.join(__dirname, '../examples');

describe('examples', () => {
  let exampleNames: string[] = [];

  beforeAll(() => {
    return pify(fs.readdir)(examplesDirectory).then((items: string[]) => {
      const subDirectories: string[] = [];
      return Promise.all(
        items.map((item: string) => {
          return pathType
            .isDirectory(path.join(examplesDirectory, item))
            .then((isDir) => {
              if (isDir) subDirectories.push(item);
            });
        })
      ).then(() => {
        exampleNames = subDirectories;
      });
    });
  });

  test('every example contains a README', () => {
    return Promise.all(
      exampleNames.map((example: string) => {
        const readmeFilename = path.join(
          examplesDirectory,
          example,
          'README.md'
        );
        return pify(fs.readFile)(readmeFilename, 'utf8').catch(() => {
          throw new Error(`Could not find README for example "${example}"`);
        });
      })
    );
  });

  test('every example contains a package.json that fits conventions', () => {
    return Promise.all(
      exampleNames.map((example: string) => {
        const packageJsonFilename = path.join(
          examplesDirectory,
          example,
          'package.json'
        );
        return pify(fs.readFile)(packageJsonFilename, 'utf8').then(
          (contents: string) => {
            const pkg = JSON.parse(contents);
            if (pkg.private !== true) {
              throw new Error(
                `Bad example "${example}": missing { "private": true } in package.json`
              );
            }
            if (
              get(pkg, 'scripts.batfish', '').indexOf(
                '../../bin/example-batfish'
              ) === -1
            ) {
              throw new Error(
                `Bad example "${example}": missing { "scripts": { "batfish": "../../bin/example-batfish" } } in package.json`
              );
            }
          },
          () => {
            throw new Error(
              `Bad example "${example}": could not find package.json`
            );
          }
        );
      })
    );
  });
});
