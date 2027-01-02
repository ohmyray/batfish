import { spawn } from 'node:child_process';
import type { ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { collectConfigDependencies } from './config-dependencies';
import { getEnvFileNames, readEnvFiles } from '@israyyo/batfish-core/env-files';

export const DEV_SERVER_CHILD_ENV = 'BATFISH_DEV_SERVER_CHILD';
export const DEV_SERVER_CONFIG_LOADED_MESSAGE = 'batfish/config-loaded';
export const DEV_SERVER_READY_MESSAGE = 'batfish/server-ready';

const CONFIG_POLL_INTERVAL_MS = 150;
const CONFIG_RESTART_DEBOUNCE_MS = 120;
const CHILD_STOP_GRACE_MS = 2000;
const CHILD_STOP_FALLBACK_MS = 4000;
const CONFIG_RESTART_MESSAGE =
  'Config changed. Restarting development server ...';
const ENV_RESTART_MESSAGE =
  'Environment changed. Restarting development server ...';
const COMBINED_RESTART_MESSAGE =
  'Config or environment changed. Restarting development server ...';

export interface DevServerSupervisorOptions {
  /** Absolute path to the Batfish configuration module to watch. */
  configPath: string;
  /** Executable script used to launch the development server child. */
  binPath: string;
  /** CLI arguments forwarded to the child process. */
  args: string[];
  env?: NodeJS.ProcessEnv;
  /** Directory containing env files. Defaults to the config directory. */
  envDirectory?: string;
  /** Mode used to select `.env.<mode>` files. Defaults to `development`. */
  envMode?: string;
  /**
   * Whether the runtime preloaded env file values into `options.env` (as Bun
   * does). When true, matching initial values are treated as file-sourced so
   * env file edits can update them. Defaults to detecting Bun at runtime.
   */
  envPreloadedByRuntime?: boolean;
  /** Reports lifecycle messages such as config restarts. */
  log?: (message: string) => void;
  /** Called when the first development server becomes ready or the URL changes across config restarts. */
  onServerReady?: (url: string) => void;
  /** Called when the child exits without an explicit stop or restart. */
  onExit: (code: number | null) => void;
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function envMapsEqual(a: NodeJS.ProcessEnv, b: NodeJS.ProcessEnv): boolean {
  const aKeys = Object.keys(a).filter((key) => a[key] !== undefined);
  const bKeys = Object.keys(b).filter((key) => b[key] !== undefined);
  if (aKeys.length !== bKeys.length) return false;
  return aKeys.every((key) => a[key] === b[key]);
}

export interface DevServerSupervisorHandle {
  /** Stop watching the config and terminate the running dev server child. */
  stop(): Promise<void>;
}

function formatBrowserHost(host: unknown): string {
  if (typeof host !== 'string') return 'localhost';
  const trimmed = host.trim();
  if (
    !trimmed ||
    trimmed === '0.0.0.0' ||
    trimmed === '::' ||
    trimmed === '[::]'
  ) {
    return 'localhost';
  }
  return trimmed.includes(':') && !trimmed.startsWith('[')
    ? `[${trimmed}]`
    : trimmed;
}

function buildLocalServerUrl(
  port: number,
  base: string,
  host?: unknown
): string {
  const normalizedBase = String(base || '').replace(/^\/+|\/+$/g, '');
  return `http://${formatBrowserHost(host)}:${port}/${
    normalizedBase ? `${normalizedBase}/` : ''
  }`;
}

function terminateChild(child: ChildProcess): Promise<void> {
  if (child.exitCode !== null || child.signalCode !== null) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    let settled = false;
    let killTimer: ReturnType<typeof setTimeout> | undefined;
    let fallbackTimer: ReturnType<typeof setTimeout> | undefined;
    const finish = () => {
      if (settled) return;
      settled = true;
      if (killTimer) clearTimeout(killTimer);
      if (fallbackTimer) clearTimeout(fallbackTimer);
      resolve();
    };
    child.once('exit', finish);
    killTimer = setTimeout(() => {
      try {
        child.kill('SIGKILL');
      } catch {}
    }, CHILD_STOP_GRACE_MS);
    fallbackTimer = setTimeout(finish, CHILD_STOP_FALLBACK_MS);
    try {
      if (!child.kill('SIGTERM')) finish();
    } catch {
      finish();
    }
  });
}

/**
 * Run the `batfish start` CLI command behind a small supervisor process.
 * Saving the configuration module or an env file stops the current development
 * server process and starts a fresh one with the same CLI arguments; open
 * browsers then pick up the new server through the existing dev-server
 * instance reload.
 */
export function startDevServerSupervisor(
  options: DevServerSupervisorOptions
): DevServerSupervisorHandle {
  const {
    configPath,
    binPath,
    args,
    log,
    envDirectory = path.dirname(configPath),
    envMode = 'development'
  } = options;
  const parentEnv = options.env || process.env;
  const envFileNames = getEnvFileNames(envMode);
  const envFilePaths = envFileNames.map((filename) =>
    path.join(envDirectory, filename)
  );
  let fileEnv: Record<string, string> = {};
  try {
    fileEnv = readEnvFiles(envDirectory, envMode);
  } catch (error) {
    log?.(
      `Failed to load environment files: ${getErrorMessage(
        error
      )}. Waiting for environment changes ...`
    );
  }
  // Bun automatically loads env files before the CLI starts, while Node.js
  // does not. Treat initial values that match an env file as file-sourced so
  // edits, additions, and deletions in env files can update the child even
  // when this supervisor itself was started by Bun. Explicit values in a Node
  // process environment always win, even if they happen to match the file.
  const baseEnv: NodeJS.ProcessEnv = { ...parentEnv };
  const envPreloadedByRuntime =
    options.envPreloadedByRuntime ??
    Boolean(
      (process.versions as NodeJS.ProcessVersions & { bun?: string }).bun
    );
  if (envPreloadedByRuntime) {
    for (const [key, value] of Object.entries(fileEnv)) {
      if (baseEnv[key] === value) {
        delete baseEnv[key];
      }
    }
  }
  let resolvedEnv: NodeJS.ProcessEnv = { ...fileEnv, ...baseEnv };
  let child: ChildProcess | undefined;
  let closing = false;
  let restarting = false;
  let pendingRestart = false;
  let pendingRestartMessage: string | undefined;
  let restartTimer: ReturnType<typeof setTimeout> | undefined;
  let envReloadTimer: ReturnType<typeof setTimeout> | undefined;
  let lastServerUrl: string | undefined;
  const watchedDependencies = new Set<string>();

  const cleanupDependencyWatchers = () => {
    watchedDependencies.forEach((filename) => {
      fs.unwatchFile(filename, onDependencyChange);
    });
    watchedDependencies.clear();
  };

  const cleanupWatcher = () => {
    if (restartTimer) {
      clearTimeout(restartTimer);
      restartTimer = undefined;
    }
    if (envReloadTimer) {
      clearTimeout(envReloadTimer);
      envReloadTimer = undefined;
    }
    fs.unwatchFile(configPath, onConfigChange);
    envFilePaths.forEach((filename) => {
      fs.unwatchFile(filename, onEnvFileChange);
    });
    cleanupDependencyWatchers();
  };

  const synchronizeParentEnv = (
    previousFileEnv: Record<string, string>,
    nextFileEnv: Record<string, string>
  ) => {
    if (parentEnv !== process.env) return;
    const keys = new Set([
      ...Object.keys(previousFileEnv),
      ...Object.keys(nextFileEnv)
    ]);
    keys.forEach((key) => {
      // Explicit process environment variables always win over env files.
      if (baseEnv[key] !== undefined) return;
      if (Object.prototype.hasOwnProperty.call(nextFileEnv, key)) {
        process.env[key] = nextFileEnv[key];
      } else {
        delete process.env[key];
      }
    });
  };
  // Keep the supervisor's own environment in sync for features that read it
  // directly (for example BROWSER used by --open).
  synchronizeParentEnv({}, fileEnv);

  const reloadEnvFiles = () => {
    if (closing) return;
    let nextFileEnv: Record<string, string>;
    try {
      nextFileEnv = readEnvFiles(envDirectory, envMode);
    } catch (error) {
      log?.(
        `Failed to load environment files: ${getErrorMessage(
          error
        )}. Waiting for environment changes ...`
      );
      return;
    }
    const nextResolvedEnv = { ...nextFileEnv, ...baseEnv };
    if (envMapsEqual(nextResolvedEnv, resolvedEnv)) {
      fileEnv = nextFileEnv;
      return;
    }
    const previousFileEnv = fileEnv;
    fileEnv = nextFileEnv;
    resolvedEnv = nextResolvedEnv;
    synchronizeParentEnv(previousFileEnv, nextFileEnv);
    scheduleRestart(ENV_RESTART_MESSAGE);
  };

  function refreshDependencyWatchers(): void {
    let nextDependencies: Set<string>;
    try {
      nextDependencies = new Set(collectConfigDependencies(configPath));
    } catch {
      nextDependencies = new Set();
    }
    watchedDependencies.forEach((filename) => {
      if (!nextDependencies.has(filename)) {
        fs.unwatchFile(filename, onDependencyChange);
      }
    });
    nextDependencies.forEach((filename) => {
      if (!watchedDependencies.has(filename)) {
        fs.watchFile(
          filename,
          { interval: CONFIG_POLL_INTERVAL_MS },
          onDependencyChange
        );
      }
    });
    watchedDependencies.clear();
    nextDependencies.forEach((filename) => watchedDependencies.add(filename));
  }

  const startChild = (configRestart = false) => {
    if (closing) return;
    let nextChild: ChildProcess;
    try {
      nextChild = spawn(process.execPath, [binPath, ...args], {
        stdio: ['inherit', 'inherit', 'inherit', 'ipc'],
        env: { ...resolvedEnv, [DEV_SERVER_CHILD_ENV]: '1' }
      });
    } catch (error) {
      cleanupWatcher();
      options.onExit(1);
      return;
    }
    child = nextChild;
    let configLoaded = false;
    nextChild.on('message', (message: any) => {
      if (nextChild !== child) return;
      if (message && message.type === DEV_SERVER_CONFIG_LOADED_MESSAGE) {
        configLoaded = true;
      }
      if (
        message &&
        message.type === DEV_SERVER_READY_MESSAGE &&
        typeof message.port === 'number'
      ) {
        const url = buildLocalServerUrl(
          message.port,
          typeof message.base === 'string' ? message.base : '',
          message.host
        );
        if (url !== lastServerUrl) {
          lastServerUrl = url;
          options.onServerReady?.(url);
        }
      }
    });
    nextChild.on('error', () => {
      if (nextChild !== child) return;
      child = undefined;
      if (closing) return;
      cleanupWatcher();
      options.onExit(1);
    });
    nextChild.on('exit', (code, signal) => {
      if (nextChild !== child) return;
      child = undefined;
      if (closing) return;
      // A config-triggered replacement may fail while loading the edited
      // configuration (for example a syntax error or a thrown exception).
      // Keep the supervisor and its watcher alive so saving a fixed config
      // starts a fresh server without requiring the user to rerun the CLI.
      if (configRestart && !configLoaded) {
        log?.(
          'Configuration failed to load. Waiting for configuration changes ...'
        );
        return;
      }
      cleanupWatcher();
      options.onExit(code === null ? (signal ? 1 : 0) : code);
    });
  };

  const runRestart = async () => {
    if (restarting || closing) return;
    restarting = true;
    try {
      while (pendingRestart && !closing) {
        pendingRestart = false;
        const message = pendingRestartMessage || CONFIG_RESTART_MESSAGE;
        pendingRestartMessage = undefined;
        log?.(message);
        const previous = child;
        child = undefined;
        if (previous) await terminateChild(previous);
        if (closing) break;
        startChild(true);
      }
    } finally {
      restarting = false;
    }
  };

  const scheduleRestart = (message = CONFIG_RESTART_MESSAGE) => {
    if (closing) return;
    pendingRestartMessage =
      pendingRestartMessage && pendingRestartMessage !== message
        ? COMBINED_RESTART_MESSAGE
        : message;
    if (restartTimer) clearTimeout(restartTimer);
    restartTimer = setTimeout(() => {
      restartTimer = undefined;
      pendingRestart = true;
      void runRestart();
    }, CONFIG_RESTART_DEBOUNCE_MS);
  };

  function onEnvFileChange(current: fs.Stats, previous: fs.Stats): void {
    if (
      current.mtimeMs === previous.mtimeMs &&
      current.size === previous.size
    ) {
      return;
    }
    if (closing) return;
    // Wait briefly so editors that save through a temporary file and rename
    // are read in their final state instead of triggering two restarts.
    if (envReloadTimer) clearTimeout(envReloadTimer);
    envReloadTimer = setTimeout(() => {
      envReloadTimer = undefined;
      reloadEnvFiles();
    }, CONFIG_RESTART_DEBOUNCE_MS);
  }

  function onConfigChange(current: fs.Stats, previous: fs.Stats): void {
    if (
      current.mtimeMs === previous.mtimeMs &&
      current.size === previous.size
    ) {
      return;
    }
    // Editors that replace the config file atomically briefly report it as
    // missing; wait for the recreated file's own stat change instead of
    // restarting into a missing-config state.
    if (!current.mtimeMs || current.mtimeMs === 0) return;
    refreshDependencyWatchers();
    scheduleRestart();
  }

  function onDependencyChange(current: fs.Stats, previous: fs.Stats): void {
    if (
      current.mtimeMs === previous.mtimeMs &&
      current.size === previous.size
    ) {
      return;
    }
    refreshDependencyWatchers();
    scheduleRestart();
  }

  fs.watchFile(
    configPath,
    { interval: CONFIG_POLL_INTERVAL_MS },
    onConfigChange
  );
  envFilePaths.forEach((filename) => {
    fs.watchFile(
      filename,
      { interval: CONFIG_POLL_INTERVAL_MS },
      onEnvFileChange
    );
  });
  refreshDependencyWatchers();
  startChild();

  return {
    async stop() {
      if (closing) return;
      closing = true;
      pendingRestart = false;
      cleanupWatcher();
      const current = child;
      child = undefined;
      if (current) await terminateChild(current);
    }
  };
}

/**
 * Register a child-process disconnect handler so a dev server child exits when
 * its supervising CLI process is terminated abruptly (including SIGKILL).
 */
export function exitWhenSupervisorDisconnects(): void {
  if (process.env[DEV_SERVER_CHILD_ENV] !== '1') return;
  if (typeof process.send !== 'function') return;
  process.on('disconnect', () => {
    process.exit(0);
  });
}
