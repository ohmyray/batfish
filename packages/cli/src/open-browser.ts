import { spawn } from 'node:child_process';
import path from 'node:path';

export interface OpenBrowserCommand {
  command: string;
  args: string[];
  env?: NodeJS.ProcessEnv;
  windowsHidden?: boolean;
  windowsVerbatimArguments?: boolean;
}

export interface OpenBrowserOptions {
  platform?: NodeJS.Platform;
  env?: NodeJS.ProcessEnv;
  spawn?: typeof spawn;
}

/**
 * Resolve the platform command used to open a local URL in the default
 * browser. `BROWSER` can override the launcher (useful for tests, headless
 * setups, and custom browser wrappers).
 */
export function resolveOpenBrowserCommand(
  url: string,
  platform: NodeJS.Platform = process.platform,
  env: NodeJS.ProcessEnv = process.env
): OpenBrowserCommand | undefined {
  if (!url) return undefined;
  const browser = env.BROWSER && env.BROWSER.trim();
  if (browser) {
    if (platform === 'win32' && /\.(?:cmd|bat)$/i.test(browser)) {
      return {
        command: env.ComSpec || 'cmd.exe',
        args: [
          '/d',
          '/s',
          '/c',
          'call "%BATFISH_OPEN_BROWSER_COMMAND%" "%BATFISH_OPEN_BROWSER_URL%"'
        ],
        env: {
          ...env,
          BATFISH_OPEN_BROWSER_COMMAND: browser,
          BATFISH_OPEN_BROWSER_URL: url
        },
        windowsHidden: true,
        windowsVerbatimArguments: true
      };
    }
    return { command: browser, args: [url], env };
  }
  if (platform === 'darwin') {
    return { command: 'open', args: [url], env };
  }
  if (platform === 'win32') {
    const systemRoot = env.SystemRoot || env.SYSTEMROOT;
    return {
      command: systemRoot
        ? path.win32.join(
            systemRoot,
            'System32',
            'WindowsPowerShell',
            'v1.0',
            'powershell.exe'
          )
        : 'powershell.exe',
      args: [
        '-NoProfile',
        '-NonInteractive',
        '-Command',
        'Start-Process -FilePath $env:BATFISH_OPEN_BROWSER_URL'
      ],
      env: { ...env, BATFISH_OPEN_BROWSER_URL: url },
      windowsHidden: true
    };
  }
  return { command: 'xdg-open', args: [url], env };
}

/**
 * Resolve an optional `--open` path against the development server's local URL,
 * keeping the configured base path (for example `http://host:port/base/` plus
 * `/guide/` opens `http://host:port/base/guide/`).
 */
export function resolveOpenUrl(
  serverUrl: string,
  openPath?: string | boolean
): string {
  if (typeof openPath !== 'string') return serverUrl;
  const target = openPath.trim();
  if (!target) return serverUrl;
  try {
    const base = serverUrl.endsWith('/') ? serverUrl : `${serverUrl}/`;
    return new URL(target.replace(/^\/+/, ''), base).toString();
  } catch {
    return serverUrl;
  }
}

/**
 * Open a URL in the default browser without blocking the development server.
 * Failures are returned as `false` instead of throwing so a missing browser
 * launcher never interrupts `batfish start`.
 */
export function openBrowser(
  url: string,
  options: OpenBrowserOptions = {}
): boolean {
  const target = resolveOpenBrowserCommand(url, options.platform, options.env);
  if (!target) return false;
  const spawnImpl = options.spawn ?? spawn;
  try {
    const child = spawnImpl(target.command, target.args, {
      env: target.env,
      detached: true,
      stdio: 'ignore',
      windowsHide: target.windowsHidden,
      windowsVerbatimArguments: target.windowsVerbatimArguments
    });
    if (typeof child?.once === 'function') {
      child.once('error', () => {});
    }
    if (typeof child?.unref === 'function') {
      child.unref();
    }
    return true;
  } catch {
    return false;
  }
}
