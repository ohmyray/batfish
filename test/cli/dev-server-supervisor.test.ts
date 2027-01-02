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
});
