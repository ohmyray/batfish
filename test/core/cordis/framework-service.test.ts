import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  BatfishFramework,
  createBatfishApp
} from '../../../packages/core/src/cordis/index';
import { normalizePath } from '../../../packages/core/src/shared/utils/normalize-path';

describe('BatfishFramework Cordis service', () => {
  const roots: string[] = [];

  afterEach(() => {
    for (const root of roots.splice(0)) {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  function createProjectDirectory(): string {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'batfish-framework-'));
    roots.push(root);
    fs.mkdirSync(path.join(root, 'src', 'pages'), { recursive: true });
    return root;
  }

  test('exposes Vue framework metadata and lazily resolves Vue compiler packages', async () => {
    const app = createBatfishApp({
      projectDirectory: createProjectDirectory(),
      rawConfig: { framework: 'vue' },
      validationOptions: { prepareTemporaryDirectory: false }
    });
    await app.ready;
    const framework = app.ctx.batfishFramework;
    expect(framework).toBeInstanceOf(BatfishFramework);
    expect(framework.framework).toBe('vue');
    expect(framework.isVueFramework).toBe(true);
    expect(framework.usesVueCompiler).toBe(true);
    expect(normalizePath(framework.resolveVueBabelJsxPlugin())).toContain(
      '@vue/babel-plugin-jsx'
    );
    expect(framework.loadVueLoaderPlugin()).toBeTypeOf('function');
    await app.dispose();
  });

  test('exposes Vue islands mode without switching the page framework', async () => {
    const app = createBatfishApp({
      projectDirectory: createProjectDirectory(),
      rawConfig: { vue: { islands: true } },
      validationOptions: { prepareTemporaryDirectory: false }
    });
    await app.ready;
    const framework = app.ctx.batfishFramework;
    expect(framework.framework).toBe('react');
    expect(framework.isVueFramework).toBe(false);
    expect(framework.usesVueCompiler).toBe(true);
    await app.dispose();
  });
});
