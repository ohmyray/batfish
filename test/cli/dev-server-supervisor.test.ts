import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { startDevServerSupervisor } from '../../packages/cli/src/dev-server-supervisor';

function waitForFileLines(filename: string, count: number, timeout = 5000) {
  return vi.waitFor(
    () => {
      expect(fs.existsSync(filename)).toBe(true);
      const lines = fs
        .readFileSync(filename, 'utf8')
        .trim()
        .split('\n')
        .filter(Boolean);
      expect(lines.length).toBe(count);
      return lines;
    },
    { timeout }
  );
}

describe('dev server supervisor', () => {
  let root: string;

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'batfish-dev-supervisor-'));
  });

  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  test('restarts the child when the config changes and stops it cleanly', async () => {
    const configPath = path.join(root, 'batfish.config.mjs');
    const startsPath = path.join(root, 'starts.log');
    const pidsPath = path.join(root, 'pids.log');
    const childScript = path.join(root, 'fake-dev-server.mjs');
    fs.writeFileSync(configPath, 'export default () => ({});\n');
    fs.writeFileSync(
      childScript,
      `import fs from 'node:fs';
fs.appendFileSync(${JSON.stringify(startsPath)}, 'start\\n');
fs.appendFileSync(${JSON.stringify(pidsPath)}, String(process.pid) + '\\n');
if (process.send) process.send({ type: 'batfish/config-loaded' });
process.on('disconnect', () => process.exit(0));
setInterval(() => {}, 1000);
`
    );
    const logs: string[] = [];
    const onExit = vi.fn();
    const supervisor = startDevServerSupervisor({
      configPath,
      binPath: childScript,
      args: [],
      env: process.env,
      log: (message) => logs.push(message),
      onExit
    });

    await waitForFileLines(startsPath, 1);
    fs.writeFileSync(configPath, 'export default () => ({ changed: true });\n');
    await waitForFileLines(startsPath, 2);
    expect(logs.some((message) => message.includes('Restarting'))).toBe(true);
    expect(onExit).not.toHaveBeenCalled();

    const pids = fs
      .readFileSync(pidsPath, 'utf8')
      .trim()
      .split('\n')
      .filter(Boolean)
      .map((value) => Number(value));
    expect(pids).toHaveLength(2);
    expect(pids[0]).not.toBe(pids[1]);

    await supervisor.stop();
    for (const pid of pids) {
      expect(() => process.kill(pid, 0)).toThrow();
    }
    fs.writeFileSync(configPath, 'export default () => ({ changed: 2 });\n');
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(fs.readFileSync(startsPath, 'utf8').trim().split('\n')).toHaveLength(
      2
    );
    expect(onExit).not.toHaveBeenCalled();
  });

  test('reports the local server URL once across config restarts', async () => {
    const configPath = path.join(root, 'batfish.config.mjs');
    const startsPath = path.join(root, 'ready-starts.log');
    const childScript = path.join(root, 'ready-dev-server.mjs');
    fs.writeFileSync(configPath, 'export default () => ({});\n');
    fs.writeFileSync(
      childScript,
      `import fs from 'node:fs';
fs.appendFileSync(${JSON.stringify(startsPath)}, 'start\\n');
if (process.send) {
  process.send({ type: 'batfish/config-loaded' });
  process.send({ type: 'batfish/server-ready', port: 4321, base: '/docs/', host: '0.0.0.0' });
}
process.on('disconnect', () => process.exit(0));
setInterval(() => {}, 1000);
`
    );
    const urls: string[] = [];
    const onExit = vi.fn();
    const supervisor = startDevServerSupervisor({
      configPath,
      binPath: childScript,
      args: [],
      env: process.env,
      onServerReady: (url) => urls.push(url),
      onExit
    });
    await waitForFileLines(startsPath, 1);
    await vi.waitFor(
      () => {
        expect(urls).toEqual(['http://localhost:4321/docs/']);
      },
      { timeout: 5000 }
    );

    fs.writeFileSync(configPath, 'export default () => ({ changed: true });\n');
    await waitForFileLines(startsPath, 2);
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(urls).toHaveLength(1);
    expect(onExit).not.toHaveBeenCalled();
    await supervisor.stop();
  });

  test('reports a new local URL when a config restart changes port or base', async () => {
    const configPath = path.join(root, 'batfish.config.mjs');
    const startsPath = path.join(root, 'ready-changed-starts.log');
    const childScript = path.join(root, 'ready-changed-dev-server.mjs');
    fs.writeFileSync(configPath, 'export default () => ({});\n');
    fs.writeFileSync(
      childScript,
      `import fs from 'node:fs';
const source = fs.readFileSync(${JSON.stringify(configPath)}, 'utf8');
const changed = source.includes('CHANGED');
fs.appendFileSync(${JSON.stringify(startsPath)}, 'start\\n');
if (process.send) {
  process.send({ type: 'batfish/config-loaded' });
  process.send({
    type: 'batfish/server-ready',
    port: changed ? 4322 : 4321,
    base: changed ? '/docs-next/' : '/docs/',
    host: changed ? '127.0.0.1' : '0.0.0.0'
  });
}
process.on('disconnect', () => process.exit(0));
setInterval(() => {}, 1000);
`
    );
    const urls: string[] = [];
    const onExit = vi.fn();
    const supervisor = startDevServerSupervisor({
      configPath,
      binPath: childScript,
      args: [],
      env: process.env,
      onServerReady: (url) => urls.push(url),
      onExit
    });
    await waitForFileLines(startsPath, 1);
    await vi.waitFor(
      () => {
        expect(urls).toEqual(['http://localhost:4321/docs/']);
      },
      { timeout: 5000 }
    );

    fs.writeFileSync(configPath, 'CHANGED\n');
    await waitForFileLines(startsPath, 2);
    await vi.waitFor(
      () => {
        expect(urls).toEqual([
          'http://localhost:4321/docs/',
          'http://127.0.0.1:4322/docs-next/'
        ]);
      },
      { timeout: 5000 }
    );
    expect(onExit).not.toHaveBeenCalled();
    await supervisor.stop();
  });

  test('restarts when config dependencies change, including nested imports', async () => {
    const configPath = path.join(root, 'batfish.config.mjs');
    const settingsPath = path.join(root, 'settings.mjs');
    const nestedPath = path.join(root, 'nested.mjs');
    const startsPath = path.join(root, 'dependency-starts.log');
    const pidsPath = path.join(root, 'dependency-pids.log');
    const childScript = path.join(root, 'dependency-dev-server.mjs');
    fs.writeFileSync(
      configPath,
      "import settings from './settings.mjs';\nexport default () => settings;\n"
    );
    fs.writeFileSync(settingsPath, 'export default { value: 1 };\n');
    fs.writeFileSync(nestedPath, 'export default 1;\n');
    fs.writeFileSync(
      childScript,
      `import fs from 'node:fs';
fs.appendFileSync(${JSON.stringify(startsPath)}, 'start\\n');
fs.appendFileSync(${JSON.stringify(pidsPath)}, String(process.pid) + '\\n');
if (process.send) process.send({ type: 'batfish/config-loaded' });
process.on('disconnect', () => process.exit(0));
setInterval(() => {}, 1000);
`
    );
    const logs: string[] = [];
    const onExit = vi.fn();
    const supervisor = startDevServerSupervisor({
      configPath,
      binPath: childScript,
      args: [],
      env: process.env,
      log: (message) => logs.push(message),
      onExit
    });

    await waitForFileLines(startsPath, 1);
    fs.writeFileSync(settingsPath, 'export default { value: 2 };\n');
    await waitForFileLines(startsPath, 2);

    // Editing a dependency to import another local file must add the new file
    // to the watch set after the restart.
    fs.writeFileSync(
      settingsPath,
      "import nested from './nested.mjs';\nexport default { nested };\n"
    );
    await waitForFileLines(startsPath, 3);
    fs.writeFileSync(nestedPath, 'export default 2;\n');
    await waitForFileLines(startsPath, 4);

    expect(
      logs.filter((message) => message.includes('Restarting'))
    ).toHaveLength(3);
    expect(onExit).not.toHaveBeenCalled();
    const pids = fs
      .readFileSync(pidsPath, 'utf8')
      .trim()
      .split('\n')
      .filter(Boolean)
      .map((value) => Number(value));
    await supervisor.stop();
    expect(() => process.kill(pids[pids.length - 1], 0)).toThrow();
  });

  test('keeps watching after a config restart child fails to load the config', async () => {
    const configPath = path.join(root, 'batfish.config.mjs');
    const startsPath = path.join(root, 'starts.log');
    const childScript = path.join(root, 'config-dependent-dev-server.mjs');
    fs.writeFileSync(configPath, 'export default () => ({});\n');
    fs.writeFileSync(
      childScript,
      `import fs from 'node:fs';
const source = fs.readFileSync(${JSON.stringify(configPath)}, 'utf8');
if (source.includes('BROKEN_CONFIG')) process.exit(1);
if (process.send) process.send({ type: 'batfish/config-loaded' });
fs.appendFileSync(${JSON.stringify(startsPath)}, 'start\\n');
process.on('disconnect', () => process.exit(0));
setInterval(() => {}, 1000);
`
    );
    const logs: string[] = [];
    const onExit = vi.fn();
    const supervisor = startDevServerSupervisor({
      configPath,
      binPath: childScript,
      args: [],
      env: process.env,
      log: (message) => logs.push(message),
      onExit
    });

    await waitForFileLines(startsPath, 1);
    fs.writeFileSync(configPath, 'BROKEN_CONFIG\n');
    await vi.waitFor(
      () => {
        expect(
          logs.some((message) =>
            message.includes('Waiting for configuration changes')
          )
        ).toBe(true);
      },
      { timeout: 5000 }
    );
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(fs.readFileSync(startsPath, 'utf8').trim().split('\n')).toHaveLength(
      1
    );
    expect(onExit).not.toHaveBeenCalled();

    fs.writeFileSync(configPath, 'export default () => ({ fixed: true });\n');
    await waitForFileLines(startsPath, 2);
    expect(onExit).not.toHaveBeenCalled();
    await supervisor.stop();
  });

  test('reports an unexpected child exit', async () => {
    const configPath = path.join(root, 'batfish.config.mjs');
    const childScript = path.join(root, 'crashing-dev-server.mjs');
    fs.writeFileSync(configPath, 'export default () => ({});\n');
    fs.writeFileSync(childScript, 'process.exit(7);\n');
    const onExit = vi.fn();
    const supervisor = startDevServerSupervisor({
      configPath,
      binPath: childScript,
      args: [],
      env: process.env,
      onExit
    });
    await vi.waitFor(
      () => {
        expect(onExit).toHaveBeenCalledWith(7);
      },
      { timeout: 5000 }
    );
    await supervisor.stop();
  });

  test('restarts with updated env files, including values preloaded by Bun', async () => {
    const configPath = path.join(root, 'batfish.config.mjs');
    const envPath = path.join(root, '.env');
    const startsPath = path.join(root, 'env-starts.log');
    const childScript = path.join(root, 'env-dev-server.mjs');
    fs.writeFileSync(configPath, 'export default () => ({});\n');
    fs.writeFileSync(envPath, 'DEPLOY_ENV=local\nREMOVED=yes\n');
    fs.writeFileSync(
      childScript,
      `import fs from 'node:fs';
fs.appendFileSync(
  ${JSON.stringify(startsPath)},
  JSON.stringify({
    deploy: process.env.DEPLOY_ENV ?? null,
    removed: process.env.REMOVED ?? null,
    added: process.env.ADDED ?? null,
    external: process.env.EXTERNAL ?? null
  }) + '\\n'
);
if (process.send) process.send({ type: 'batfish/config-loaded' });
process.on('disconnect', () => process.exit(0));
setInterval(() => {}, 1000);
`
    );
    // Simulate Bun auto-loading .env before the supervisor starts while also
    // providing an explicit process environment override.
    const env: NodeJS.ProcessEnv = {
      ...process.env,
      DEPLOY_ENV: 'local',
      EXTERNAL: 'shell'
    };
    delete env.REMOVED;
    delete env.ADDED;
    const logs: string[] = [];
    const onExit = vi.fn();
    const supervisor = startDevServerSupervisor({
      configPath,
      binPath: childScript,
      args: [],
      env,
      envPreloadedByRuntime: true,
      log: (message) => logs.push(message),
      onExit
    });

    let lines = await waitForFileLines(startsPath, 1);
    expect(JSON.parse(lines[0])).toEqual({
      deploy: 'local',
      removed: 'yes',
      added: null,
      external: 'shell'
    });

    fs.writeFileSync(
      envPath,
      'DEPLOY_ENV=production\nADDED=yes\nEXTERNAL=from-file\n'
    );
    lines = await waitForFileLines(startsPath, 2);
    expect(JSON.parse(lines[1])).toEqual({
      deploy: 'production',
      removed: null,
      added: 'yes',
      external: 'shell'
    });
    expect(
      logs.some((message) =>
        message.includes('Environment changed. Restarting')
      )
    ).toBe(true);
    expect(onExit).not.toHaveBeenCalled();
    await supervisor.stop();
  });

  test('watches env.local creation and deletion', async () => {
    const configPath = path.join(root, 'batfish.config.mjs');
    const envPath = path.join(root, '.env');
    const localEnvPath = path.join(root, '.env.local');
    const startsPath = path.join(root, 'local-env-starts.log');
    const childScript = path.join(root, 'local-env-dev-server.mjs');
    fs.writeFileSync(configPath, 'export default () => ({});\n');
    fs.writeFileSync(envPath, 'DEPLOY_ENV=base\n');
    fs.writeFileSync(
      childScript,
      `import fs from 'node:fs';
fs.appendFileSync(
  ${JSON.stringify(startsPath)},
  String(process.env.DEPLOY_ENV ?? '') + '\\n'
);
if (process.send) process.send({ type: 'batfish/config-loaded' });
process.on('disconnect', () => process.exit(0));
setInterval(() => {}, 1000);
`
    );
    const env: NodeJS.ProcessEnv = { ...process.env };
    delete env.DEPLOY_ENV;
    const logs: string[] = [];
    const onExit = vi.fn();
    const supervisor = startDevServerSupervisor({
      configPath,
      binPath: childScript,
      args: [],
      env,
      log: (message) => logs.push(message),
      onExit
    });

    let lines = await waitForFileLines(startsPath, 1);
    expect(lines[0]).toBe('base');

    fs.writeFileSync(localEnvPath, 'DEPLOY_ENV=local\n');
    lines = await waitForFileLines(startsPath, 2);
    expect(lines[1]).toBe('local');

    fs.rmSync(localEnvPath);
    lines = await waitForFileLines(startsPath, 3);
    expect(lines[2]).toBe('base');
    expect(
      logs.filter((message) => message.includes('Environment changed.'))
    ).toHaveLength(2);
    expect(onExit).not.toHaveBeenCalled();
    await supervisor.stop();
  });
});
