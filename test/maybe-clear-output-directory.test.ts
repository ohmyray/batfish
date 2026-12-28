'use strict';

import del from 'del';
import maybeClearOutputDirectory from '../src/node/maybe-clear-output-directory';

vi.mock('del', () => {
  return { default: vi.fn(() => Promise.resolve()) };
});

describe('maybeClearOutputDirectory', () => {
  test('clears the output directory', () => {
    return maybeClearOutputDirectory({
      clearOutputDirectory: true,
      outputDirectory: 'mock/output/directory/'
    } as unknown as BatfishConfig).then(() => {
      expect(del).toHaveBeenCalledWith('mock/output/directory/', {
        force: true
      });
    });
  });

  test('does not clear the output directory, but still returns a Promise', () => {
    return maybeClearOutputDirectory({
      clearOutputDirectory: false,
      outputDirectory: 'mock/output/directory/'
    } as unknown as BatfishConfig).then(() => {
      expect(del).not.toHaveBeenCalled();
    });
  });
});
