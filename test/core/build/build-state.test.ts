import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  checkBuildState,
  computePagesSnapshot,
  isBuildUpToDate,
  loadBuildState,
  saveBuildState
} from '../../../packages/core/src/build/cache/build-state';
import { setConfigEnvFingerprint } from '../../../packages/core/src/config/env-fingerprint';

describe('incremental build state fast path', () => {
  let root: string;
  let projectDirectory: string;
  let srcDir: string;
  let outDir: string;
  let cacheDir: string;
  let externalDependency: string;
  let batfishConfig: any;
  let rawConfig: any;

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'batfish-build-state-'));
    projectDirectory = path.join(root, 'project');
    srcDir = path.join(projectDirectory, 'src', 'pages');
    outDir = path.join(projectDirectory, 'dist');
    cacheDir = path.join(projectDirectory, '.batfish_tmp');
    fs.mkdirSync(srcDir, { recursive: true });
    fs.mkdirSync(outDir, { recursive: true });
    fs.mkdirSync(cacheDir, { recursive: true });
    fs.writeFileSync(path.join(srcDir, 'index.md'), '# Home');
    fs.writeFileSync(path.join(outDir, 'index.html'), '<h1>Home</h1>');
    externalDependency = path.join(root, 'shared-dep.js');
    fs.writeFileSync(externalDependency, 'export const value = 1;');
    rawConfig = {
      incremental: true,
      srcDir,
      outDir,
      cacheDir,
      styles: [],
      inlineJs: []
    };
    batfishConfig = {
      ...rawConfig,
      appWrapper: undefined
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

  async function save(
    extra: { dependencyPaths?: string[]; clientCacheKey?: string } = {}
  ) {
    await saveBuildState({
      batfishConfig,
      projectDirectory,
      rawConfig,
      dependencyPaths: extra.dependencyPaths || [],
      clientCacheKey: extra.clientCacheKey
    });
  }

  test('restores only when config, sources, dependencies, and outputs all match', async () => {
    expect(await check()).toBe(false);
    await save();
    expect(await check()).toBe(true);
  });

  test('invalidates when the config env fingerprint changes', async () => {
    setConfigEnvFingerprint(batfishConfig, 'env-fingerprint-1');
    await save();
    expect(await check()).toBe(true);

    setConfigEnvFingerprint(batfishConfig, 'env-fingerprint-2');
    expect(await check()).toBe(false);
    await save();
    expect(await check()).toBe(true);
  });

  test('invalidates when a source file changes, is added, or is removed', async () => {
    await save();
    fs.writeFileSync(path.join(srcDir, 'index.md'), '# Home updated');
    expect(await check()).toBe(false);

    await save();
    expect(await check()).toBe(true);
    fs.writeFileSync(path.join(srcDir, 'other.md'), '# Other');
    expect(await check()).toBe(false);

    await save();
    fs.rmSync(path.join(srcDir, 'other.md'));
    expect(await check()).toBe(false);
  });

  test('invalidates when the output is modified or gains an extra file', async () => {
    await save();
    fs.writeFileSync(path.join(outDir, 'index.html'), '<h1>Home tampered</h1>');
    expect(await check()).toBe(false);

    fs.writeFileSync(path.join(outDir, 'index.html'), '<h1>Home</h1>');
    await save();
    fs.writeFileSync(path.join(outDir, 'extra.txt'), 'extra');
    expect(await check()).toBe(false);
  });

  test('tracks external compiler dependencies but ignores temporary inputs', async () => {
    const tempDependency = path.join(cacheDir, '_batfish.js');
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
    rawConfig = { ...rawConfig, base: '/other/' };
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

    fs.writeFileSync(path.join(srcDir, 'index.md'), '# Updated');
    expect(
      await computePagesSnapshot(batfishConfig, projectDirectory)
    ).not.toBe(initialSnapshot);
  });

  test('defers static compilation only for page-source and non-page asset edits', async () => {
    const stylesheet = path.join(projectDirectory, 'src', 'style.css');
    const component = path.join(projectDirectory, 'src', 'component.jsx');
    const asset = path.join(srcDir, 'image.png');
    fs.writeFileSync(stylesheet, 'body { color: red; }');
    fs.writeFileSync(component, 'export default () => null;');
    fs.writeFileSync(asset, 'png');
    const config = {
      ...batfishConfig,
      production: true,
      inlineCss: false,
      styles: [stylesheet]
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

    fs.writeFileSync(path.join(srcDir, 'index.md'), '# Changed');
    result = await checkState();
    expect(result.canDeferStatic).toBe(false);
  });

  test('defers static compilation when inline CSS changes because templates are reusable', async () => {
    const stylesheet = path.join(projectDirectory, 'src', 'style.css');
    fs.writeFileSync(stylesheet, 'body { color: red; }');
    const config = {
      ...batfishConfig,
      production: true,
      inlineCss: true,
      styles: [stylesheet]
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

  test('defers static compilation when an inline stylesheet inside srcDir changes', async () => {
    const stylesheet = path.join(srcDir, 'style.css');
    fs.writeFileSync(stylesheet, 'body { color: red; }');
    const config = {
      ...batfishConfig,
      production: true,
      inlineCss: true,
      styles: [stylesheet]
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

  test('reuses client bundles for stylesheet-only changes when client inputs are unchanged', async () => {
    const stylesheet = path.join(projectDirectory, 'src', 'style.css');
    fs.writeFileSync(stylesheet, 'body { color: red; }');
    const config = {
      ...batfishConfig,
      production: true,
      inlineCss: true,
      styles: [stylesheet]
    };
    const configInput = { ...rawConfig, ...config };
    await saveBuildState({
      batfishConfig: config as any,
      projectDirectory,
      rawConfig: configInput,
      dependencyPaths: [],
      clientCacheKey: 'client-key-v1'
    });
    const state = (await loadBuildState(config as any))!;
    expect(state.clientCacheKey).toBe('client-key-v1');
    expect(typeof state.clientSnapshot).toBe('string');
    const check = () =>
      checkBuildState(state, {
        batfishConfig: config as any,
        projectDirectory,
        rawConfig: configInput
      });
    expect(await check()).toMatchObject({
      upToDate: true,
      canDeferStatic: true,
      canReuseClient: true,
      clientCacheKey: 'client-key-v1'
    });

    fs.writeFileSync(stylesheet, 'body { color: blue; }');
    expect(await check()).toMatchObject({
      upToDate: false,
      canDeferStatic: true,
      canReuseClient: true,
      clientCacheKey: 'client-key-v1'
    });
  });

  test('does not reuse the client bundle when non-page assets or dependencies change', async () => {
    const stylesheet = path.join(projectDirectory, 'src', 'style.css');
    const asset = path.join(srcDir, 'image.png');
    fs.writeFileSync(stylesheet, 'body { color: red; }');
    fs.writeFileSync(asset, 'png');
    const config = {
      ...batfishConfig,
      production: true,
      inlineCss: true,
      styles: [stylesheet]
    };
    const configInput = { ...rawConfig, ...config };
    await saveBuildState({
      batfishConfig: config as any,
      projectDirectory,
      rawConfig: configInput,
      dependencyPaths: [externalDependency],
      clientCacheKey: 'client-key-v1'
    });
    const state = (await loadBuildState(config as any))!;
    const check = () =>
      checkBuildState(state, {
        batfishConfig: config as any,
        projectDirectory,
        rawConfig: configInput
      });
    expect((await check()).canReuseClient).toBe(true);

    fs.writeFileSync(asset, 'png updated');
    expect(await check()).toMatchObject({
      canDeferStatic: true,
      canReuseClient: false
    });
    fs.writeFileSync(asset, 'png');
    fs.writeFileSync(externalDependency, 'export const value = 2;');
    expect(await check()).toMatchObject({
      canDeferStatic: true,
      canReuseClient: false
    });
  });

  test('does not reuse the client bundle without a cache key or after page changes', async () => {
    const stylesheet = path.join(projectDirectory, 'src', 'style.css');
    fs.writeFileSync(stylesheet, 'body { color: red; }');
    const config = {
      ...batfishConfig,
      production: true,
      inlineCss: true,
      styles: [stylesheet]
    };
    const configInput = { ...rawConfig, ...config };
    await saveBuildState({
      batfishConfig: config as any,
      projectDirectory,
      rawConfig: configInput,
      dependencyPaths: []
    });
    const noKeyState = (await loadBuildState(config as any))!;
    expect(
      (
        await checkBuildState(noKeyState, {
          batfishConfig: config as any,
          projectDirectory,
          rawConfig: configInput
        })
      ).canReuseClient
    ).toBe(false);

    await saveBuildState({
      batfishConfig: config as any,
      projectDirectory,
      rawConfig: configInput,
      dependencyPaths: [],
      clientCacheKey: 'client-key-v1'
    });
    const keyedState = (await loadBuildState(config as any))!;
    fs.writeFileSync(path.join(srcDir, 'index.md'), '# Updated');
    expect(
      await checkBuildState(keyedState, {
        batfishConfig: config as any,
        projectDirectory,
        rawConfig: configInput
      })
    ).toMatchObject({ canDeferStatic: false, canReuseClient: false });
  });

  test('does nothing when incremental builds are disabled', async () => {
    batfishConfig = { ...batfishConfig, incremental: false };
    rawConfig = { ...rawConfig, incremental: false };
    await save();
    expect(await check()).toBe(false);
  });
});
