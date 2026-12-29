'use strict';

import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  isBuildUpToDate,
  saveBuildState
} from '../packages/core/src/build/build-state';

describe('incremental build state fast path', () => {
  let root: string;
  let projectDirectory: string;
  let pagesDirectory: string;
  let outputDirectory: string;
  let temporaryDirectory: string;
  let externalDependency: string;
  let batfishConfig: any;
  let rawConfig: any;

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'batfish-build-state-'));
    projectDirectory = path.join(root, 'project');
    pagesDirectory = path.join(projectDirectory, 'src', 'pages');
    outputDirectory = path.join(projectDirectory, 'dist');
    temporaryDirectory = path.join(projectDirectory, '.batfish_tmp');
    fs.mkdirSync(pagesDirectory, { recursive: true });
    fs.mkdirSync(outputDirectory, { recursive: true });
    fs.mkdirSync(temporaryDirectory, { recursive: true });
    fs.writeFileSync(path.join(pagesDirectory, 'index.md'), '# Home');
    fs.writeFileSync(path.join(outputDirectory, 'index.html'), '<h1>Home</h1>');
    externalDependency = path.join(root, 'shared-dep.js');
    fs.writeFileSync(externalDependency, 'export const value = 1;');
    rawConfig = {
      incremental: true,
      pagesDirectory,
      outputDirectory,
      temporaryDirectory,
      stylesheets: [],
      inlineJs: []
    };
    batfishConfig = {
      ...rawConfig,
      applicationWrapperPath: undefined
    };
  });

  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  function check() {
    return isBuildUpToDate({
      batfishConfig,
      projectDirectory,
      rawConfig
    });
  }

  async function save(extra: { dependencyPaths?: string[] } = {}) {
    await saveBuildState({
      batfishConfig,
      projectDirectory,
      rawConfig,
      dependencyPaths: extra.dependencyPaths || []
    });
  }

  test('restores only when config, sources, dependencies, and outputs all match', async () => {
    expect(await check()).toBe(false);
    await save();
    expect(await check()).toBe(true);
  });

  test('invalidates when a source file changes, is added, or is removed', async () => {
    await save();
    fs.writeFileSync(path.join(pagesDirectory, 'index.md'), '# Home updated');
    expect(await check()).toBe(false);

    await save();
    expect(await check()).toBe(true);
    fs.writeFileSync(path.join(pagesDirectory, 'other.md'), '# Other');
    expect(await check()).toBe(false);

    await save();
    fs.rmSync(path.join(pagesDirectory, 'other.md'));
    expect(await check()).toBe(false);
  });

  test('invalidates when the output is modified or gains an extra file', async () => {
    await save();
    fs.writeFileSync(
      path.join(outputDirectory, 'index.html'),
      '<h1>Home tampered</h1>'
    );
    expect(await check()).toBe(false);

    fs.writeFileSync(path.join(outputDirectory, 'index.html'), '<h1>Home</h1>');
    await save();
    fs.writeFileSync(path.join(outputDirectory, 'extra.txt'), 'extra');
    expect(await check()).toBe(false);
  });

  test('tracks external compiler dependencies but ignores temporary inputs', async () => {
    const tempDependency = path.join(temporaryDirectory, '_batfish.js');
    fs.writeFileSync(tempDependency, 'temporary');
    await save({ dependencyPaths: [externalDependency, tempDependency] });
    fs.rmSync(tempDependency);
    expect(await check()).toBe(true);

    fs.writeFileSync(externalDependency, 'export const value = 12345;');
    expect(await check()).toBe(false);
  });

  test('invalidates when the raw config changes', async () => {
    await save();
    expect(await check()).toBe(true);
    rawConfig = { ...rawConfig, siteBasePath: '/other/' };
    expect(await check()).toBe(false);
  });

  test('does nothing when incremental builds are disabled', async () => {
    batfishConfig = { ...batfishConfig, incremental: false };
    rawConfig = { ...rawConfig, incremental: false };
    await save();
    expect(await check()).toBe(false);
  });
});
