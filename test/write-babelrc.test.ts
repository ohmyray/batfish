// @ts-nocheck
'use strict';

import fs from 'fs';
import path from 'path';
import mkdirp from 'mkdirp';
import writeBabelrc from '../src/node/write-babelrc';
import validateConfig from '../src/node/validate-config';
import createBabelConfig from '../src/node/create-babel-config';
import { createBatfishApp } from '../src/node/cordis';
import constants from '../src/node/constants';

vi.mock('fs', () => ({
  default: {
    writeFileSync: vi.fn()
  }
}));

vi.mock('mkdirp', () => ({
  default: {
    sync: vi.fn()
  }
}));

vi.mock('../src/node/validate-config', () => {
  const fn = vi.fn(() => fn.mockValidatedConfig);
  fn.mockValidatedConfig = {};
  return { default: fn };
});

vi.mock('../src/node/create-babel-config', () => {
  return {
    default: vi.fn(() => ({
      plugins: [],
      presets: []
    }))
  };
});

// JSON escapes Windows path separators as `\\`; normalize them so snapshots
// are identical on Windows and macOS.
const normalizeSnapshotPaths = (content) => content.replace(/\\\\/g, '/');

const createMockBabelConfig = (outputDirectory) => {
  return {
    presets: [
      path.join(outputDirectory, 'preset/foo'),
      [
        path.join(outputDirectory, 'preset/bar/baz'),
        {
          one: 1
        }
      ]
    ],
    plugins: [
      path.join(outputDirectory, 'plugins/foo'),
      [
        path.join(outputDirectory, 'plugins/bar/baz'),
        {
          one: 1
        }
      ]
    ]
  };
};

describe('writeBabelrc', () => {
  beforeEach(() => {
    validateConfig.mockValidatedConfig = {
      babelPresets: [],
      babelPlugins: [],
      jsxtremeMarkdownOptions: {}
    };
  });

  test('calls mkdirp to create directory for .babelrc', () => {
    writeBabelrc();
    expect(mkdirp.sync).toHaveBeenCalledWith(process.cwd());
  });

  test('calls mkdirp to create directory for .babelrc if options.projectDirectory is set', () => {
    const projectDirectory = '/foo/bar';
    writeBabelrc({}, { projectDirectory });
    expect(mkdirp.sync).toHaveBeenCalledWith(projectDirectory);
  });

  test('calls mkdirp to create directory for .babelrc if options.outputDirectory is set', () => {
    const outputDirectory = '/foo/bar';
    writeBabelrc({}, { outputDirectory });
    expect(mkdirp.sync).toHaveBeenCalledWith(outputDirectory);
  });

  test('writes .babelrc to the correct place', () => {
    writeBabelrc();
    expect(fs.writeFileSync.mock.calls[0][0]).toBe(
      path.join(process.cwd(), '.babelrc')
    );
  });

  test('writes .babelrc to the correct place if options.projectDirectory is set', () => {
    const projectDirectory = '/foo/bar';
    writeBabelrc({}, { projectDirectory });
    expect(fs.writeFileSync.mock.calls[0][0]).toBe(
      path.join(projectDirectory, '.babelrc')
    );
  });

  test('writes .babelrc to the correct place if options.outputDirectory is set', () => {
    const outputDirectory = '/foo/bar';
    writeBabelrc({}, { outputDirectory });
    expect(fs.writeFileSync.mock.calls[0][0]).toBe(
      path.join(outputDirectory, '.babelrc')
    );
  });

  test('returns filepath of .babelrc', () => {
    const filepath = writeBabelrc();
    expect(filepath).toBe(path.join(process.cwd(), '.babelrc'));
  });

  test('returns filepath of .babelrc if options.projectDirectory is set', () => {
    const projectDirectory = '/foo/bar';
    const filepath = writeBabelrc({}, { projectDirectory });
    expect(filepath).toBe(path.join(projectDirectory, '.babelrc'));
  });

  test('returns filepath of .babelrc if options.outputDirectory is set', () => {
    const outputDirectory = '/foo/bar';
    const filepath = writeBabelrc({}, { outputDirectory });
    expect(filepath).toBe(path.join(outputDirectory, '.babelrc'));
  });

  test('relativizes absolute paths in .babelrc content', () => {
    createBabelConfig.mockReturnValue(createMockBabelConfig(process.cwd()));
    writeBabelrc();
    expect(
      normalizeSnapshotPaths(fs.writeFileSync.mock.calls[0][1])
    ).toMatchSnapshot();
  });

  test('relativizes absolute paths in .babelrc content if options.projectDirectory is set', () => {
    const projectDirectory = path.join(process.cwd(), 'eggs');
    createBabelConfig.mockReturnValue(createMockBabelConfig(projectDirectory));
    writeBabelrc({ projectDirectory });
    expect(
      normalizeSnapshotPaths(fs.writeFileSync.mock.calls[0][1])
    ).toMatchSnapshot();
  });

  test('relativizes absolute paths in .babelrc content if options.outputDirectory is set', () => {
    const outputDirectory = path.join(process.cwd(), 'eggs');
    createBabelConfig.mockReturnValue(createMockBabelConfig(outputDirectory));
    writeBabelrc({ outputDirectory });
    expect(
      normalizeSnapshotPaths(fs.writeFileSync.mock.calls[0][1])
    ).toMatchSnapshot();
  });

  test('runs as a Cordis command plugin', async () => {
    const outputDirectory = path.join(process.cwd(), 'eggs');
    createBabelConfig.mockReturnValue(createMockBabelConfig(outputDirectory));
    const app = createBatfishApp({
      command: 'write-babelrc',
      rawConfig: {},
      commandOptions: { outputDirectory, target: 'browser' }
    });
    let done = false;
    app.emitter.on(constants.EVENT_DONE, () => {
      done = true;
    });
    await app.ready;
    expect(done).toBe(true);
    expect(fs.writeFileSync.mock.calls[0][0]).toBe(
      path.join(outputDirectory, '.babelrc')
    );
    await app.dispose();
  });
});
