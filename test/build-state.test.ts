'use strict';

import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  checkBuildState,
  computePagesSnapshot,
  isBuildUpToDate,
  loadBuildState,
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

  test('persists the pages snapshot used to defer static compilation', async () => {
    await save();
    const state = await loadBuildState(batfishConfig);
    const initialSnapshot = await computePagesSnapshot(
      batfishConfig,
      projectDirectory
    );
    expect(state?.pagesSnapshot).toBe(initialSnapshot);

    const stylesheet = path.join(projectDirectory, 'src', 'style.css');
    fs.writeFileSync(stylesheet, 'body { color: red; }');
    expect(await computePagesSnapshot(batfishConfig, projectDirectory)).toBe(
      initialSnapshot
    );

    fs.writeFileSync(path.join(pagesDirectory, 'index.md'), '# Updated');
    expect(
      await computePagesSnapshot(batfishConfig, projectDirectory)
    ).not.toBe(initialSnapshot);
  });

  test('defers static compilation only for page-source and non-page asset edits', async () => {
    const stylesheet = path.join(projectDirectory, 'src', 'style.css');
    const component = path.join(projectDirectory, 'src', 'component.jsx');
    const asset = path.join(pagesDirectory, 'image.png');
    fs.writeFileSync(stylesheet, 'body { color: red; }');
    fs.writeFileSync(component, 'export default () => null;');
    fs.writeFileSync(asset, 'png');
    const config = {
      ...batfishConfig,
      production: true,
      staticHtmlInlineDeferCss: false,
      stylesheets: [stylesheet]
    };
    const configInput = { ...rawConfig, ...config };
    const checkState = async () => {
      const state = (await loadBuildState(config as any))!;
      return checkBuildState(state, {
        batfishConfig: config as any,
        projectDirectory,
        rawConfig: configInput
      });
    };
    await saveBuildState({
      batfishConfig: config as any,
      projectDirectory,
      rawConfig: configInput,
      dependencyPaths: []
    });
    expect((await checkState()).canDeferStatic).toBe(true);

    fs.writeFileSync(stylesheet, 'body { color: blue; }');
    let result = await checkState();
    expect(result.upToDate).toBe(false);
    expect(result.canDeferStatic).toBe(true);

    await saveBuildState({
      batfishConfig: config as any,
      projectDirectory,
      rawConfig: configInput,
      dependencyPaths: []
    });
    fs.writeFileSync(asset, 'png updated');
    result = await checkState();
    expect(result.upToDate).toBe(false);
    expect(result.canDeferStatic).toBe(true);

    fs.writeFileSync(component, 'export default () => "changed";');
    result = await checkState();
    expect(result.upToDate).toBe(false);
    expect(result.canDeferStatic).toBe(false);

    fs.writeFileSync(path.join(pagesDirectory, 'index.md'), '# Changed');
    result = await checkState();
    expect(result.canDeferStatic).toBe(false);
  });

  test('defers static compilation when inline CSS changes because templates are reusable', async () => {
    const stylesheet = path.join(projectDirectory, 'src', 'style.css');
    fs.writeFileSync(stylesheet, 'body { color: red; }');
    const config = {
      ...batfishConfig,
      production: true,
      staticHtmlInlineDeferCss: true,
      stylesheets: [stylesheet]
    };
    const configInput = { ...rawConfig, ...config };
    await saveBuildState({
      batfishConfig: config as any,
      projectDirectory,
      rawConfig: configInput,
      dependencyPaths: []
    });
    let state = (await loadBuildState(config as any))!;
    expect(
      (
        await checkBuildState(state, {
          batfishConfig: config as any,
          projectDirectory,
          rawConfig: configInput
        })
      ).canDeferStatic
    ).toBe(true);

    fs.writeFileSync(stylesheet, 'body { color: green; }');
    state = (await loadBuildState(config as any))!;
    expect(
      (
        await checkBuildState(state, {
          batfishConfig: config as any,
          projectDirectory,
          rawConfig: configInput
        })
      ).canDeferStatic
    ).toBe(true);
  });

  test('defers static compilation when an inline stylesheet inside pagesDirectory changes', async () => {
    const stylesheet = path.join(pagesDirectory, 'style.css');
    fs.writeFileSync(stylesheet, 'body { color: red; }');
    const config = {
      ...batfishConfig,
      production: true,
      staticHtmlInlineDeferCss: true,
      stylesheets: [stylesheet]
    };
    const configInput = { ...rawConfig, ...config };
    await saveBuildState({
      batfishConfig: config as any,
      projectDirectory,
      rawConfig: configInput,
      dependencyPaths: []
    });
    const saved = (await loadBuildState(config as any))!;
    const check = () =>
      checkBuildState(saved, {
        batfishConfig: config as any,
        projectDirectory,
        rawConfig: configInput
      });
    expect((await check()).canDeferStatic).toBe(true);
    fs.writeFileSync(stylesheet, 'body { color: blue; }');
    expect((await check()).canDeferStatic).toBe(true);
  });

  test('does nothing when incremental builds are disabled', async () => {
    batfishConfig = { ...batfishConfig, incremental: false };
    rawConfig = { ...rawConfig, incremental: false };
    await save();
    expect(await check()).toBe(false);
  });
});
