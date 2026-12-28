'use strict';

import cpy from 'cpy';
import nonPageFiles from '../src/node/non-page-files';

vi.mock('cpy', () => {
  return { default: vi.fn(() => Promise.resolve()) };
});

describe('nonPageFiles.copy', () => {
  test('copies files that are not .js or .md', () => {
    return nonPageFiles
      .copy({
        outputDirectory: 'mockOutputDirectory',
        pagesDirectory: 'mockPagesDirectory'
      } as unknown as BatfishConfig)
      .then(() => {
        expect(cpy).toHaveBeenCalledTimes(1);
        expect(cpy).toHaveBeenCalledWith(
          ['**/*.*', '!**/*.js', '!**/*.md'],
          'mockOutputDirectory',
          {
            cwd: 'mockPagesDirectory',
            parents: true
          }
        );
      });
  });

  test('copies files designated by unprocessedPageFiles option', () => {
    return nonPageFiles
      .copy({
        outputDirectory: 'mockOutputDirectory',
        pagesDirectory: 'mockPagesDirectory',
        unprocessedPageFiles: ['**/home.js', '**/horse.md']
      } as unknown as BatfishConfig)
      .then(() => {
        expect(cpy).toHaveBeenCalledTimes(1);
        expect(cpy).toHaveBeenCalledWith(
          ['**/*.*', '!**/*.js', '!**/*.md', '**/home.js', '**/horse.md'],
          'mockOutputDirectory',
          {
            cwd: 'mockPagesDirectory',
            parents: true
          }
        );
      });
  });

  test('ignores files designated by ignoreWithinPagesDirectory option', () => {
    return nonPageFiles
      .copy({
        outputDirectory: 'mockOutputDirectory',
        pagesDirectory: 'mockPagesDirectory',
        ignoreWithinPagesDirectory: ['**/*.txt', '*.xyz']
      } as unknown as BatfishConfig)
      .then(() => {
        expect(cpy).toHaveBeenCalledTimes(1);
        expect(cpy).toHaveBeenCalledWith(
          ['**/*.*', '!**/*.js', '!**/*.md', '!**/*.txt', '!*.xyz'],
          'mockOutputDirectory',
          {
            cwd: 'mockPagesDirectory',
            parents: true
          }
        );
      });
  });

  test('ignores unprocessedPageFiles files designated by ignoreWithinPagesDirectory option', () => {
    return nonPageFiles
      .copy({
        outputDirectory: 'mockOutputDirectory',
        pagesDirectory: 'mockPagesDirectory',
        unprocessedPageFiles: ['**/home.js', '**/horse.md'],
        ignoreWithinPagesDirectory: ['**/*.js', '*.xyz']
      } as unknown as BatfishConfig)
      .then(() => {
        expect(cpy).toHaveBeenCalledTimes(1);
        expect(cpy).toHaveBeenCalledWith(
          [
            '**/*.*',
            '!**/*.js',
            '!**/*.md',
            '**/home.js',
            '**/horse.md',
            '!**/*.js',
            '!*.xyz'
          ],
          'mockOutputDirectory',
          {
            cwd: 'mockPagesDirectory',
            parents: true
          }
        );
      });
  });
});
