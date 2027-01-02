import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Context } from 'cordis';
import BatfishConfigService from '../../../packages/core/src/cordis/services/config';

function createProject(): string {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'batfish-config-'));
  fs.mkdirSync(path.join(directory, 'src/pages'), { recursive: true });
  return directory;
}

describe('BatfishConfigService dev workspace isolation', () => {
  const projects: string[] = [];

  afterEach(() => {
    projects.splice(0).forEach((directory) => {
      fs.rmSync(directory, { recursive: true, force: true });
    });
  });

  function service(
    projectDirectory: string,
    command: string,
    rawConfig: Record<string, any> = {}
  ) {
    const ctx = new Context();
    return new BatfishConfigService(ctx, {
      rawConfig,
      projectDirectory,
      command
    });
  }

  test('start uses a dedicated workspace under the temporary directory', () => {
    const projectDirectory = createProject();
    projects.push(projectDirectory);
    const defaultCacheDir = path.join(
      projectDirectory,
      'node_modules/.cache/batfish'
    );
    const dev = service(projectDirectory, 'start');
    expect(dev.config.outDir).toBe(path.join(defaultCacheDir, 'dev/site'));
    expect(dev.config.cacheDir).toBe(path.join(defaultCacheDir, 'dev/cache'));
    expect(fs.existsSync(dev.config.cacheDir)).toBe(true);

    const build = service(projectDirectory, 'build');
    expect(build.config.outDir).toBe(
      path.join(projectDirectory, '_batfish_site')
    );
    expect(build.config.cacheDir).toBe(defaultCacheDir);
  });

  test('build, serve-static, and the default runtime keep the standard directories', () => {
    const projectDirectory = createProject();
    projects.push(projectDirectory);
    const build = service(projectDirectory, 'build');
    const serveStatic = service(projectDirectory, 'serve-static');
    const ctx = new Context();
    const programmatic = new BatfishConfigService(ctx, {
      rawConfig: {},
      projectDirectory
    });

    [build, serveStatic, programmatic].forEach((instance) => {
      expect(instance.config.outDir).toBe(
        path.join(projectDirectory, '_batfish_site')
      );
      expect(instance.config.cacheDir).toBe(
        path.join(projectDirectory, 'node_modules/.cache/batfish')
      );
    });
  });

  test('explicit outDir and cacheDir are preserved for start', () => {
    const projectDirectory = createProject();
    projects.push(projectDirectory);
    const outDir = path.join(projectDirectory, 'custom-out');
    const cacheDir = path.join(projectDirectory, 'custom-cache');
    const dev = service(projectDirectory, 'start', { outDir, cacheDir });
    expect(dev.config.outDir).toBe(outDir);
    expect(dev.config.cacheDir).toBe(cacheDir);
  });

  test('start isolates the default cacheDir even when outDir is customized', () => {
    const projectDirectory = createProject();
    projects.push(projectDirectory);
    const outDir = path.join(projectDirectory, 'custom-out');
    const dev = service(projectDirectory, 'start', { outDir });
    expect(dev.config.outDir).toBe(outDir);
    expect(dev.config.cacheDir).toBe(
      path.join(projectDirectory, 'node_modules/.cache/batfish/dev/cache')
    );
  });
});
