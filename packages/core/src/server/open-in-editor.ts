import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

export interface EditorLocation {
  file: string;
  line?: number;
  column?: number;
}

export interface EditorCommand {
  command: string;
  args: string[];
  env?: NodeJS.ProcessEnv;
  windowsHidden?: boolean;
  windowsVerbatimArguments?: boolean;
}

export interface ResolveEditorOptions {
  platform?: NodeJS.Platform;
  env?: NodeJS.ProcessEnv;
  homeDirectory?: string;
  fileExists?: (candidate: string) => boolean;
}

export interface LaunchEditorOptions extends ResolveEditorOptions {
  spawn?: typeof spawn;
}

const MAX_REQUEST_BYTES = 16 * 1024;
const EDITOR_SPAWN_GRACE_MS = 2000;

// Editors whose CLI follows the `code -g <file>:<line>:<column>` convention.
const GOTO_EDITORS = new Set([
  'code',
  'code-insiders',
  'cursor',
  'windsurf',
  'codium'
]);

const DEFAULT_EDITOR_CANDIDATES = [
  'code',
  'cursor',
  'code-insiders',
  'windsurf',
  'codium',
  'subl',
  'zed'
];

// On Windows these commands are usually `.cmd` shims created by editor
// installers; spawning them directly requires a command shell.
const WINDOWS_SHIM_EDITORS = new Set([...GOTO_EDITORS, 'subl', 'zed']);

const MACOS_APPS: Array<{
  executable: string;
  appName: string;
  gotoArgs: string[];
}> = [
  {
    executable: 'Visual Studio Code',
    appName: 'Visual Studio Code',
    gotoArgs: ['-g']
  },
  { executable: 'Cursor', appName: 'Cursor', gotoArgs: ['-g'] }
];

function formatEditorTarget(location: EditorLocation): string {
  if (!location.line) return location.file;
  const column = location.column ? `:${location.column}` : '';
  return `${location.file}:${location.line}${column}`;
}

function stripExecutableExtension(
  value: string,
  platform: NodeJS.Platform
): string {
  const pathImplementation = platform === 'win32' ? path.win32 : path.posix;
  return pathImplementation
    .basename(value)
    .replace(/\.(?:cmd|bat|exe)$/i, '')
    .toLowerCase();
}

function editorArgsForCommand(
  command: string,
  location: EditorLocation,
  platform: NodeJS.Platform
): string[] {
  const name = stripExecutableExtension(command, platform);
  const target = formatEditorTarget(location);
  if (GOTO_EDITORS.has(name)) return ['-g', target];
  return [target];
}

/** Split a command template while preserving single/double quoted groups. */
export function splitCommandLine(input: string): string[] {
  const args: string[] = [];
  let current = '';
  let quote: string | null = null;
  let started = false;
  for (let i = 0; i < input.length; i += 1) {
    const char = input[i];
    if (quote) {
      if (char === quote) {
        quote = null;
      } else if (
        char === '\\' &&
        quote === '"' &&
        i + 1 < input.length &&
        input[i + 1] === '"'
      ) {
        current += '"';
        i += 1;
      } else {
        current += char;
      }
      continue;
    }
    if (char === '"' || char === "'") {
      quote = char;
      started = true;
      continue;
    }
    if (/\s/.test(char)) {
      if (started) {
        args.push(current);
        current = '';
        started = false;
      }
      continue;
    }
    current += char;
    started = true;
  }
  if (started) args.push(current);
  return args;
}

function buildCommand(
  executable: string,
  args: string[],
  platform: NodeJS.Platform,
  env: NodeJS.ProcessEnv
): EditorCommand {
  const isWindowsShim =
    platform === 'win32' &&
    (/\.(?:cmd|bat)$/i.test(executable) ||
      WINDOWS_SHIM_EDITORS.has(executable.toLowerCase()));
  if (!isWindowsShim) {
    return { command: executable, args, env };
  }
  const wrappedEnv: NodeJS.ProcessEnv = {
    ...env,
    BATFISH_OPEN_EDITOR_COMMAND: executable
  };
  let shellCommand = 'call "%BATFISH_OPEN_EDITOR_COMMAND%"';
  args.forEach((arg, index) => {
    const key = `BATFISH_OPEN_EDITOR_ARG_${index}`;
    wrappedEnv[key] = arg;
    shellCommand += ` "%${key}%"`;
  });
  return {
    command: env.ComSpec || env.COMSPEC || 'cmd.exe',
    args: ['/d', '/s', '/c', shellCommand],
    env: wrappedEnv,
    windowsHidden: true,
    windowsVerbatimArguments: true
  };
}

function explicitEditorCommands(
  template: string,
  location: EditorLocation,
  platform: NodeJS.Platform,
  env: NodeJS.ProcessEnv
): EditorCommand[] {
  const value = template.trim();
  if (!value) return [];
  if (/\{(?:file|line|column)\}/.test(value)) {
    const parts = splitCommandLine(value);
    if (parts.length === 0) return [];
    const [executable, ...rawArgs] = parts;
    const args = rawArgs.map((arg) =>
      arg
        .replace(/\{file\}/g, location.file)
        .replace(/\{line\}/g, String(location.line ?? 1))
        .replace(/\{column\}/g, String(location.column ?? 1))
    );
    return [buildCommand(executable, args, platform, env)];
  }
  const parts = splitCommandLine(value);
  if (parts.length === 0) return [];
  const [executable, ...extraArgs] = parts;
  const args =
    extraArgs.length > 0
      ? [...extraArgs, location.file]
      : editorArgsForCommand(executable, location, platform);
  return [buildCommand(executable, args, platform, env)];
}

function preferredEditorFromEnv(env: NodeJS.ProcessEnv): string | undefined {
  if (env.VSCODE_IPC_HOOK_CLI) return 'code';
  if (env.CURSOR_TRACE_ID) return 'cursor';
  const termProgram = String(env.TERM_PROGRAM || '').toLowerCase();
  if (termProgram.includes('vscode')) return 'code';
  if (termProgram.includes('cursor')) return 'cursor';
  if (termProgram.includes('windsurf')) return 'windsurf';
  if (termProgram.includes('zed')) return 'zed';
  if (env.JETBRAINS_IDE) return 'webstorm';
  return undefined;
}

export function resolveEditorCommands(
  location: EditorLocation,
  options: ResolveEditorOptions = {}
): EditorCommand[] {
  const platform = options.platform ?? process.platform;
  const env = options.env ?? process.env;
  const explicit = env.LAUNCH_EDITOR;
  if (explicit && explicit.trim()) {
    return explicitEditorCommands(explicit, location, platform, env);
  }

  const ordered = [...DEFAULT_EDITOR_CANDIDATES];
  const preferred = preferredEditorFromEnv(env);
  if (preferred && ordered.includes(preferred)) {
    ordered.splice(ordered.indexOf(preferred), 1);
    ordered.unshift(preferred);
  }
  const commands = ordered.map((editor) =>
    buildCommand(
      editor,
      editorArgsForCommand(editor, location, platform),
      platform,
      env
    )
  );

  if (platform === 'darwin') {
    const home = options.homeDirectory ?? os.homedir();
    const fileExists = options.fileExists ?? fs.existsSync;
    const target = formatEditorTarget(location);
    for (const app of MACOS_APPS) {
      const installed =
        fileExists(`/Applications/${app.executable}.app`) ||
        fileExists(path.join(home, 'Applications', `${app.executable}.app`));
      if (!installed) continue;
      commands.push({
        command: 'open',
        args: ['-a', app.appName, '--args', ...app.gotoArgs, target],
        env
      });
    }
  }
  return commands;
}

function spawnEditorCommand(
  command: EditorCommand,
  spawnImpl: typeof spawn
): Promise<boolean> {
  return new Promise((resolve) => {
    let settled = false;
    let timer: NodeJS.Timeout | undefined;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      resolve(ok);
    };
    let child: ReturnType<typeof spawn>;
    try {
      child = spawnImpl(command.command, command.args, {
        env: command.env,
        stdio: 'ignore',
        detached: true,
        windowsHide: command.windowsHidden,
        windowsVerbatimArguments: command.windowsVerbatimArguments
      });
    } catch {
      resolve(false);
      return;
    }
    timer = setTimeout(() => {
      try {
        if (typeof child.unref === 'function') child.unref();
      } catch {}
      finish(true);
    }, EDITOR_SPAWN_GRACE_MS);
    if (typeof child?.once === 'function') {
      child.once('error', () => finish(false));
      child.once('exit', (code: number | null) => finish(code === 0));
    }
  });
}

export async function launchEditor(
  location: EditorLocation,
  options: LaunchEditorOptions = {}
): Promise<{ ok: boolean; command?: string }> {
  const commands = resolveEditorCommands(location, options);
  const spawnImpl = options.spawn ?? spawn;
  for (const command of commands) {
    if (await spawnEditorCommand(command, spawnImpl)) {
      return { ok: true, command: command.command };
    }
  }
  return { ok: false };
}

/**
 * Resolve a browser-provided file reference to a real file inside the project
 * directory. Paths that escape the project, do not exist, or point at a
 * directory are rejected.
 */
export function resolveEditorFile(
  projectDirectory: string,
  requested: unknown
): string | undefined {
  if (typeof requested !== 'string') return undefined;
  const value = requested.trim();
  if (!value || value.includes('\0')) return undefined;
  const root = path.resolve(projectDirectory || process.cwd());
  const candidate = path.isAbsolute(value)
    ? path.resolve(value)
    : path.resolve(root, value);
  const relative = path.relative(root, candidate);
  if (
    !relative ||
    relative === '..' ||
    relative.startsWith(`..${path.sep}`) ||
    path.isAbsolute(relative)
  ) {
    return undefined;
  }
  try {
    if (!fs.statSync(candidate).isFile()) return undefined;
  } catch {
    return undefined;
  }
  return candidate;
}

function normalizeLocationNumber(value: unknown): number | undefined {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1) {
    return undefined;
  }
  return value;
}

function sendJson(
  res: http.ServerResponse,
  statusCode: number,
  payload: Record<string, unknown>
): void {
  if (res.writableEnded) return;
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

function readJsonBody(req: http.IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer | string) => {
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      size += buffer.length;
      if (size > MAX_REQUEST_BYTES) {
        reject(new Error('Request body is too large'));
        req.destroy();
        return;
      }
      chunks.push(buffer);
    });
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve(text ? JSON.parse(text) : {});
      } catch {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

export async function handleOpenInEditorRequest(
  req: http.IncomingMessage,
  res: http.ServerResponse,
  projectDirectory: string,
  options: LaunchEditorOptions = {}
): Promise<void> {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    sendJson(res, 405, { ok: false, error: 'Method Not Allowed' });
    return;
  }
  let payload: unknown;
  try {
    payload = await readJsonBody(req);
  } catch (error) {
    sendJson(res, 400, {
      ok: false,
      error: error instanceof Error ? error.message : 'Invalid request body'
    });
    return;
  }
  const data =
    payload && typeof payload === 'object'
      ? (payload as Record<string, unknown>)
      : {};
  const file = resolveEditorFile(projectDirectory, data.file);
  if (!file) {
    sendJson(res, 400, {
      ok: false,
      error: 'File is outside the project or does not exist'
    });
    return;
  }
  const location: EditorLocation = {
    file,
    ...(normalizeLocationNumber(data.line)
      ? { line: normalizeLocationNumber(data.line) }
      : {}),
    ...(normalizeLocationNumber(data.column)
      ? { column: normalizeLocationNumber(data.column) }
      : {})
  };
  const result = await launchEditor(location, options);
  if (!result.ok) {
    sendJson(res, 500, { ok: false, error: 'No supported editor found' });
    return;
  }
  sendJson(res, 200, { ok: true });
}
