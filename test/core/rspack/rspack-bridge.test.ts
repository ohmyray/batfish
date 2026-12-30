import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createBatfishApp } from '../../../packages/core/src/cordis/index';

function runCompiler(compiler: any): Promise<any> {
  return new Promise((resolve, reject) => {
    compiler.run((error: any, stats: any) => {
      if (error) return reject(error);
      if (stats?.hasErrors?.()) {
        return reject(new Error(stats.toString({ colors: false })));
      }
      resolve(stats);
    });
  });
}

function closeCompiler(compiler: any): Promise<void> {
  return new Promise((resolve) => {
    if (typeof compiler.close !== 'function') return resolve();
    compiler.close(() => resolve());
  });
}

describe('BatfishRspackBridge tap lifecycle', () => {
  test('effect-owned compiler hook tap is removed when the plugin unmounts', async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'batfish-rspack-poc-'));
    const pagesDirectory = path.join(tmp, 'pages');
    fs.mkdirSync(pagesDirectory, { recursive: true });
    fs.writeFileSync(path.join(tmp, 'entry.js'), 'console.log("poc");\n');
    let tapCalls = 0;
    let handle: any;
    let compiler: any;
    function rspackTapPoc(ctx: any) {
      compiler = ctx.batfishRspack.createCompiler({
        mode: 'development',
        context: tmp,
        entry: path.join(tmp, 'entry.js'),
        output: { path: path.join(tmp, 'dist'), filename: 'out.js' }
      });
      handle = ctx.batfishRspack.tapCompilerHook(compiler, 'afterEmit', {
        name: 'batfish-poc-tap',
        type: 'tapAsync',
        effectContext: ctx,
        fn: (compilation: any, callback: () => void) => {
          tapCalls += 1;
          callback();
        }
      });
    }
    (rspackTapPoc as any).inject = ['batfishRspack'];
    const app = createBatfishApp({
      rawConfig: { pagesDirectory },
      projectDirectory: tmp,
      validationOptions: { prepareTemporaryDirectory: false },
      plugins: [rspackTapPoc]
    });
    await app.ready;
    try {
      expect(ctxTapCount(app, compiler)).toBe(1);
      expect(tapCalls).toBe(0);
      await runCompiler(compiler);
      expect(tapCalls).toBe(1);
      const descriptor = app.ctx.batfishPlugins
        .list()
        .find((item) => item.name.includes('rspackTapPoc'))!;
      await app.ctx.batfishPlugins.dispose(descriptor.id);
      expect(handle.active).toBe(false);
      expect(handle.hookTapCount).toBe(0);
      expect(ctxTapCount(app, compiler)).toBe(0);
      await runCompiler(compiler);
      expect(tapCalls).toBe(1);
      expect(ctxTapCount(app, compiler)).toBe(0);
    } finally {
      await closeCompiler(compiler);
      await app.dispose();
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  test('handle dispose is idempotent', async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'batfish-rspack-poc-'));
    const pagesDirectory = path.join(tmp, 'pages');
    fs.mkdirSync(pagesDirectory, { recursive: true });
    fs.writeFileSync(path.join(tmp, 'entry.js'), 'console.log("poc");\n');
    let handle: any;
    let compiler: any;
    function rspackTapIdempotent(ctx: any) {
      compiler = ctx.batfishRspack.createCompiler({
        mode: 'development',
        context: tmp,
        entry: path.join(tmp, 'entry.js'),
        output: { path: path.join(tmp, 'dist'), filename: 'out.js' }
      });
      handle = ctx.batfishRspack.tapCompilerHook(compiler, 'afterEmit', {
        name: 'batfish-poc-idempotent',
        type: 'tapAsync',
        fn: (_compilation: any, callback: () => void) => callback()
      });
    }
    (rspackTapIdempotent as any).inject = ['batfishRspack'];
    const app = createBatfishApp({
      rawConfig: { pagesDirectory },
      projectDirectory: tmp,
      validationOptions: { prepareTemporaryDirectory: false },
      plugins: [rspackTapIdempotent]
    });
    await app.ready;
    try {
      expect(handle.dispose()).toBe(true);
      expect(handle.dispose()).toBe(false);
      expect(ctxTapCount(app, compiler)).toBe(0);
    } finally {
      await closeCompiler(compiler);
      await app.dispose();
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});

function ctxTapCount(app: any, compiler: any): number {
  return app.ctx.batfishRspack.getCompilerHookTapCount(compiler, 'afterEmit');
}
