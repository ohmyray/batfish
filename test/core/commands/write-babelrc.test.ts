import fs from 'fs';
import path from 'path';
import mkdirp from 'mkdirp';
import writeBabelrc from '../../../packages/core/src/commands/write-babelrc';
import validateConfig from '../../../packages/core/src/config/validate-config';
import createBabelConfig from '../../../packages/core/src/config/create-babel-config';
import { createBatfishApp } from '../../../packages/core/src/cordis/index';
import constants from '../../../packages/core/src/shared/constants';
import { asMock } from '../../test-util/mock';
const mockfs = asMock(fs);
const mockmkdirp = asMock(mkdirp);
const mockvalidateConfig = asMock(validateConfig);
const mockcreateBabelConfig = asMock(createBabelConfig);
const mockcreateBatfishApp = asMock(createBatfishApp);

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

vi.mock('../../../packages/core/src/config/validate-config', () => {
  const fn: any = vi.fn(() => fn.mockValidatedConfig);
  fn.mockValidatedConfig = {};
  return { default: fn };
});

vi.mock('../../../packages/core/src/config/create-babel-config', () => {
  return {
    default: vi.fn(() => ({
      plugins: [],
      presets: []
    }))
  };
});

// JSON escapes Windows path separators as `\\`; normalize them so snapshots
// are identical on Windows and macOS.
const normalizeSnapshotPaths = (content: string) =>
  content.replace(/\\\\/g, '/');

const createMockBabelConfig = (outputDirectory: string) => {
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
    mockvalidateConfig.mockValidatedConfig = {
      babelPresets: [],
      babelPlugins: [],
      jsxtremeMarkdownOptions: {}
    };
  });

  test('calls mkdirp to create directory for .babelrc', async () => {
    await writeBabelrc();
    expect(mockmkdirp.sync).toHaveBeenCalledWith(process.cwd());
  });

  test('calls mkdirp to create directory for .babelrc if options.projectDirectory is set', async () => {
    const projectDirectory = '/foo/bar';
    await writeBabelrc({}, { projectDirectory });
    expect(mockmkdirp.sync).toHaveBeenCalledWith(projectDirectory);
  });

  test('calls mkdirp to create directory for .babelrc if options.outputDirectory is set', async () => {
    const outputDirectory = '/foo/bar';
    await writeBabelrc({}, { outputDirectory });
    expect(mockmkdirp.sync).toHaveBeenCalledWith(outputDirectory);
  });

  test('writes .babelrc to the correct place', async () => {
    await writeBabelrc();
    expect(mockfs.writeFileSync.mock.calls[0][0]).toBe(
      path.join(process.cwd(), '.babelrc')
    );
  });

  test('writes .babelrc to the correct place if options.projectDirectory is set', async () => {
    const projectDirectory = '/foo/bar';
    await writeBabelrc({}, { projectDirectory });
    expect(mockfs.writeFileSync.mock.calls[0][0]).toBe(
      path.join(projectDirectory, '.babelrc')
    );
  });

  test('writes .babelrc to the correct place if options.outputDirectory is set', async () => {
    const outputDirectory = '/foo/bar';
    await writeBabelrc({}, { outputDirectory });
    expect(mockfs.writeFileSync.mock.calls[0][0]).toBe(
      path.join(outputDirectory, '.babelrc')
    );
  });

  test('returns filepath of .babelrc', async () => {
    const filepath = await writeBabelrc();
    expect(filepath).toBe(path.join(process.cwd(), '.babelrc'));
  });

  test('returns filepath of .babelrc if options.projectDirectory is set', async () => {
    const projectDirectory = '/foo/bar';
    const filepath = await writeBabelrc({}, { projectDirectory });
    expect(filepath).toBe(path.join(projectDirectory, '.babelrc'));
  });

  test('returns filepath of .babelrc if options.outputDirectory is set', async () => {
    const outputDirectory = '/foo/bar';
    const filepath = await writeBabelrc({}, { outputDirectory });
    expect(filepath).toBe(path.join(outputDirectory, '.babelrc'));
  });

  test('relativizes absolute paths in .babelrc content', async () => {
    mockcreateBabelConfig.mockReturnValue(createMockBabelConfig(process.cwd()));
    await writeBabelrc();
    expect(
      normalizeSnapshotPaths(mockfs.writeFileSync.mock.calls[0][1])
    ).toMatchSnapshot();
  });

  test('relativizes absolute paths in .babelrc content if options.projectDirectory is set', async () => {
    const projectDirectory = path.join(process.cwd(), 'eggs');
    mockcreateBabelConfig.mockReturnValue(
      createMockBabelConfig(projectDirectory)
    );
    await writeBabelrc({ projectDirectory } as any);
    expect(
      normalizeSnapshotPaths(mockfs.writeFileSync.mock.calls[0][1])
    ).toMatchSnapshot();
  });

  test('relativizes absolute paths in .babelrc content if options.outputDirectory is set', async () => {
    const outputDirectory = path.join(process.cwd(), 'eggs');
    mockcreateBabelConfig.mockReturnValue(
      createMockBabelConfig(outputDirectory)
    );
    await writeBabelrc({ outputDirectory });
    expect(
      normalizeSnapshotPaths(mockfs.writeFileSync.mock.calls[0][1])
    ).toMatchSnapshot();
  });

  test('runs as a Cordis command plugin', async () => {
    const outputDirectory = path.join(process.cwd(), 'eggs');
    mockcreateBabelConfig.mockReturnValue(
      createMockBabelConfig(outputDirectory)
    );
    const app = mockcreateBatfishApp({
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
    expect(mockfs.writeFileSync.mock.calls[0][0]).toBe(
      path.join(outputDirectory, '.babelrc')
    );
    await app.dispose();
  });
});
