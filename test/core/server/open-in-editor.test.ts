import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import startServer from '../../../packages/core/src/server/dev-server';
import {
  launchEditor,
  resolveEditorCommands,
  resolveEditorFile,
  splitCommandLine
} from '../../../packages/core/src/server/open-in-editor';

function httpRequest(
  url: string,
  options: {
    method?: string;
    body?: string;
    headers?: Record<string, string>;
  } = {}
): Promise<{ status: number | undefined; body: string }> {
  return new Promise((resolve, reject) => {
    const request = http.request(
      url,
      {
        method: options.method || 'GET',
        headers: options.headers
      },
      (res) => {
        let body = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => {
          body += chunk;
        });
        res.on('end', () => resolve({ status: res.statusCode, body }));
      }
    );
    request.on('error', reject);
    if (options.body) request.write(options.body);
    request.end();
  });
}

function postJson(url: string, payload: unknown) {
  return httpRequest(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
}

describe('open in editor', () => {
  test('splits quoted editor command templates', () => {
    expect(
      splitCommandLine('"/opt/My Editor/editor" --file "{file}" --line {line}')
    ).toEqual([
      '/opt/My Editor/editor',
      '--file',
      '{file}',
      '--line',
      '{line}'
    ]);
    expect(splitCommandLine("editor 'two words'")).toEqual([
      'editor',
      'two words'
    ]);
  });

  test('resolves default editor candidates with file locations', () => {
    const commands = resolveEditorCommands(
      { file: '/project/src/app.ts', line: 12, column: 4 },
      { platform: 'linux', env: {} }
    );
    expect(commands[0]).toMatchObject({
      command: 'code',
      args: ['-g', '/project/src/app.ts:12:4']
    });
    expect(commands.some((entry) => entry.command === 'cursor')).toBe(true);
  });

  test('prefers the editor hinted by the host environment', () => {
    const vscode = resolveEditorCommands(
      { file: '/project/src/app.ts' },
      { platform: 'linux', env: { VSCODE_IPC_HOOK_CLI: '1' } }
    );
    expect(vscode[0].command).toBe('code');
    const cursor = resolveEditorCommands(
      { file: '/project/src/app.ts' },
      { platform: 'linux', env: { CURSOR_TRACE_ID: '1' } }
    );
    expect(cursor[0].command).toBe('cursor');
  });

  test('supports LAUNCH_EDITOR templates and explicit commands', () => {
    const template = resolveEditorCommands(
      { file: '/project/src/app.ts', line: 12, column: 4 },
      {
        platform: 'linux',
        env: {
          LAUNCH_EDITOR:
            'my-editor --file "{file}" --line {line} --column {column}'
        }
      }
    );
    expect(template).toHaveLength(1);
    expect(template[0]).toMatchObject({
      command: 'my-editor',
      args: ['--file', '/project/src/app.ts', '--line', '12', '--column', '4']
    });
    const named = resolveEditorCommands(
      { file: '/project/src/app.ts', line: 3 },
      { platform: 'linux', env: { LAUNCH_EDITOR: 'cursor' } }
    );
    expect(named[0]).toMatchObject({
      command: 'cursor',
      args: ['-g', '/project/src/app.ts:3']
    });
    const custom = resolveEditorCommands(
      { file: '/project/src/app.ts', line: 3, column: 2 },
      { platform: 'linux', env: { LAUNCH_EDITOR: 'my-editor' } }
    );
    expect(custom[0]).toMatchObject({
      command: 'my-editor',
      args: ['/project/src/app.ts:3:2']
    });
  });

  test('wraps Windows .cmd editor shims through cmd.exe', () => {
    const commands = resolveEditorCommands(
      { file: 'C:\\project\\src\\app.ts', line: 5, column: 2 },
      { platform: 'win32', env: { LAUNCH_EDITOR: 'C:\\Tools\\code.cmd' } }
    );
    expect(commands).toHaveLength(1);
    expect(commands[0].command).toBe('cmd.exe');
    expect(commands[0].windowsVerbatimArguments).toBe(true);
    expect(commands[0].args.slice(0, 3)).toEqual(['/d', '/s', '/c']);
    expect(commands[0].env?.BATFISH_OPEN_EDITOR_COMMAND).toBe(
      'C:\\Tools\\code.cmd'
    );
    expect(commands[0].env?.BATFISH_OPEN_EDITOR_ARG_0).toBe('-g');
    expect(commands[0].env?.BATFISH_OPEN_EDITOR_ARG_1).toBe(
      'C:\\project\\src\\app.ts:5:2'
    );
  });

  test('resolves only existing files inside the project directory', () => {
    const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'batfish-editor-'));
    try {
      const projectDirectory = path.join(tempRoot, 'project');
      fs.mkdirSync(path.join(projectDirectory, 'src'), { recursive: true });
      fs.writeFileSync(path.join(projectDirectory, 'src', 'app.ts'), '');
      fs.writeFileSync(path.join(tempRoot, 'secret.ts'), '');
      expect(resolveEditorFile(projectDirectory, 'src/app.ts')).toBe(
        path.join(projectDirectory, 'src', 'app.ts')
      );
      expect(
        resolveEditorFile(
          projectDirectory,
          path.join(projectDirectory, 'src', 'app.ts')
        )
      ).toBe(path.join(projectDirectory, 'src', 'app.ts'));
      expect(
        resolveEditorFile(projectDirectory, '../secret.ts')
      ).toBeUndefined();
      expect(
        resolveEditorFile(projectDirectory, 'src/missing.ts')
      ).toBeUndefined();
      expect(resolveEditorFile(projectDirectory, 'src')).toBeUndefined();
      expect(resolveEditorFile(projectDirectory, '')).toBeUndefined();
      expect(resolveEditorFile(projectDirectory, null)).toBeUndefined();
    } finally {
      fs.rmSync(tempRoot, { recursive: true, force: true });
    }
  });

  test('tries editor candidates until one spawns successfully', async () => {
    const attempted: string[] = [];
    const spawn = vi.fn((command: string) => {
      attempted.push(command);
      const child = new EventEmitter() as any;
      child.unref = vi.fn();
      process.nextTick(() => {
        if (command === 'code') {
          child.emit('error', new Error('ENOENT'));
        } else {
          child.emit('exit', 0);
        }
      });
      return child;
    });
    const result = await launchEditor(
      { file: '/project/src/app.ts' },
      { platform: 'linux', env: {}, spawn: spawn as any }
    );
    expect(result).toEqual({ ok: true, command: 'cursor' });
    expect(attempted.slice(0, 2)).toEqual(['code', 'cursor']);
  });

  test('validates dev server open-in-editor requests', async () => {
    const outDir = fs.mkdtempSync(
      path.join(os.tmpdir(), 'batfish-editor-out-')
    );
    const projectDirectory = fs.mkdtempSync(
      path.join(os.tmpdir(), 'batfish-editor-project-')
    );
    fs.mkdirSync(path.join(projectDirectory, 'src'), { recursive: true });
    fs.writeFileSync(path.join(projectDirectory, 'src', 'app.ts'), '');
    fs.writeFileSync(path.join(outDir, 'index.html'), 'home');
    const server = await startServer(
      {
        base: '/site',
        assetsDir: 'assets',
        outDir,
        projectDirectory
      } as any,
      0
    );
    try {
      const endpoint = `http://127.0.0.1:${server.port}/site/assets/_batfish/open-in-editor`;
      const getResult = await httpRequest(endpoint);
      expect(getResult.status).toBe(405);
      const outside = await postJson(endpoint, { file: '../secret.ts' });
      expect(outside.status).toBe(400);
      const missing = await postJson(endpoint, { file: 'src/missing.ts' });
      expect(missing.status).toBe(400);
      const invalidJson = await httpRequest(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{bad'
      });
      expect(invalidJson.status).toBe(400);
    } finally {
      server.exit();
      fs.rmSync(outDir, { recursive: true, force: true });
      fs.rmSync(projectDirectory, { recursive: true, force: true });
    }
  });

  test('opens a validated file through the dev server endpoint', async () => {
    const tempRoot = fs.mkdtempSync(
      path.join(os.tmpdir(), 'batfish-editor-success-')
    );
    const outDir = path.join(tempRoot, 'out');
    const projectDirectory = path.join(tempRoot, 'project');
    fs.mkdirSync(outDir, { recursive: true });
    fs.mkdirSync(path.join(projectDirectory, 'src'), { recursive: true });
    fs.writeFileSync(path.join(projectDirectory, 'src', 'app.ts'), '');
    fs.writeFileSync(path.join(outDir, 'index.html'), 'home');
    const editorLog = path.join(tempRoot, 'editor-log.json');
    const fakeEditor = path.join(tempRoot, 'fake-editor.cjs');
    fs.writeFileSync(
      fakeEditor,
      "require('node:fs').writeFileSync(process.env.EDITOR_LOG, JSON.stringify(process.argv.slice(2)));\n"
    );
    const previousEditor = process.env.LAUNCH_EDITOR;
    const previousLog = process.env.EDITOR_LOG;
    process.env.LAUNCH_EDITOR = `"${process.execPath}" "${fakeEditor}" "{file}" "{line}" "{column}"`;
    process.env.EDITOR_LOG = editorLog;
    const server = await startServer(
      {
        base: '/site',
        assetsDir: 'assets',
        outDir,
        projectDirectory
      } as any,
      0
    );
    try {
      const endpoint = `http://127.0.0.1:${server.port}/site/assets/_batfish/open-in-editor`;
      const response = await postJson(endpoint, {
        file: 'src/app.ts',
        line: 7,
        column: 3
      });
      expect(response.status).toBe(200);
      expect(JSON.parse(response.body)).toEqual({ ok: true });
      const args = JSON.parse(fs.readFileSync(editorLog, 'utf8'));
      expect(args).toEqual([
        path.join(projectDirectory, 'src', 'app.ts'),
        '7',
        '3'
      ]);
    } finally {
      server.exit();
      if (previousEditor === undefined) delete process.env.LAUNCH_EDITOR;
      else process.env.LAUNCH_EDITOR = previousEditor;
      if (previousLog === undefined) delete process.env.EDITOR_LOG;
      else process.env.EDITOR_LOG = previousLog;
      fs.rmSync(tempRoot, { recursive: true, force: true });
    }
  });
});
