import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..'
);
const cliBin = path.join(repoRoot, 'bin', 'batfish.js');
const tempRoot = path.join(repoRoot, '.batfish-e2e');
const projectDirectory = path.join(tempRoot, 'site');
const configPath = path.join(projectDirectory, 'batfish.config.mjs');

function findChrome(): string {
  const candidates = [
    process.env.CHROME_PATH,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe'
  ].filter(Boolean) as string[];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  const commands =
    process.platform === 'win32'
      ? ['chrome.exe', 'chromium.exe']
      : [
          'google-chrome',
          'google-chrome-stable',
          'chromium',
          'chromium-browser'
        ];
  const locator = process.platform === 'win32' ? 'where' : 'which';
  for (const command of commands) {
    const result = spawnSync(locator, [command], { encoding: 'utf8' });
    if (result.status === 0 && result.stdout.trim()) {
      return result.stdout.trim().split(/\r?\n/)[0];
    }
  }
  throw new Error(
    'Could not find Chrome/Chromium. Set CHROME_PATH to run browser E2E tests.'
  );
}

function getFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      const port = typeof address === 'object' && address ? address.port : 0;
      server.close(() => resolve(port));
    });
  });
}

function httpRequest(
  url: string,
  method = 'GET'
): Promise<{ status: number; body: string }> {
  return new Promise((resolve, reject) => {
    const req = http.request(url, { method }, (res) => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (chunk: string) => {
        body += chunk;
      });
      res.on('end', () => resolve({ status: res.statusCode || 0, body }));
    });
    req.on('error', reject);
    req.end();
  });
}

async function waitFor(
  predicate: () => Promise<boolean> | boolean,
  description: string,
  timeoutMs = 30000
): Promise<void> {
  const started = Date.now();
  let lastError: unknown;
  while (Date.now() - started < timeoutMs) {
    try {
      if (await predicate()) return;
    } catch (error) {
      lastError = error;
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(
    `Timed out waiting for ${description}${
      lastError ? `: ${String(lastError)}` : ''
    }`
  );
}

function writeProject() {
  fs.rmSync(tempRoot, { recursive: true, force: true });
  fs.mkdirSync(path.join(projectDirectory, 'src', 'pages'), {
    recursive: true
  });
  fs.writeFileSync(
    configPath,
    `import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.dirname(fileURLToPath(import.meta.url));
export default function config() {
  return {
    siteBasePath: '/e2e',
    siteOrigin: 'https://example.com',
    pagesDirectory: path.join(root, 'src/pages'),
    outputDirectory: path.join(root, 'dist'),
    temporaryDirectory: path.join(root, '.batfish_tmp'),
    stylesheets: [path.join(root, 'src/style.css')],
    inlineJs: [{ filename: path.join(root, 'src/inline.js') }],
    incremental: true,
    staticHtmlInlineDeferCss: false
  };
}
`
  );
  fs.writeFileSync(
    path.join(projectDirectory, 'src', 'pages', 'index.js'),
    `import React from 'react';
export default class Page extends React.Component {
  render() {
    return <div><p id="app">E2E initial content</p></div>;
  }
}
`
  );
  fs.writeFileSync(
    path.join(projectDirectory, 'src', 'pages', 'about.js'),
    `import React from 'react';
export default class AboutPage extends React.Component {
  render() {
    return <div><p id="about">E2E about content</p></div>;
  }
}
`
  );
  fs.writeFileSync(
    path.join(projectDirectory, 'src', 'style.css'),
    '#app { color: rgb(255, 0, 0); }\n'
  );
  fs.writeFileSync(
    path.join(projectDirectory, 'src', 'inline.js'),
    "window.__BATFISH_E2E_INLINE__ = 'inline-ok';\n"
  );
}

function runCliBuild(): { stdout: string; stderr: string } {
  const result = spawnSync(
    process.execPath,
    [cliBin, 'build', '-c', configPath],
    {
      cwd: projectDirectory,
      encoding: 'utf8',
      env: { ...process.env, FORCE_COLOR: '0' }
    }
  );
  if (result.status !== 0) {
    throw new Error(`Static build failed:\n${result.stdout}\n${result.stderr}`);
  }
  return { stdout: result.stdout || '', stderr: result.stderr || '' };
}

function extractStylesheetHref(html: string): string {
  const match = html.match(/<link rel="stylesheet" href="([^"]+)"/);
  if (!match) throw new Error('Could not find stylesheet link in static HTML');
  return match[1];
}

const CONTENT_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.map': 'application/json',
  '.json': 'application/json'
};

function startStaticServer(outputDirectory: string): http.Server {
  return http.createServer((req, res) => {
    const pathname = decodeURIComponent((req.url || '/').split('?')[0]);
    if (pathname !== '/e2e' && !pathname.startsWith('/e2e/')) {
      res.statusCode = 404;
      res.end('not found');
      return;
    }
    const relative = pathname.replace(/^\/e2e\/?/, '') || 'index.html';
    const filePath = path.resolve(outputDirectory, relative);
    if (!filePath.startsWith(path.resolve(outputDirectory))) {
      res.statusCode = 403;
      res.end('forbidden');
      return;
    }
    let targetPath = filePath;
    if (fs.existsSync(targetPath) && fs.statSync(targetPath).isDirectory()) {
      targetPath = path.join(targetPath, 'index.html');
    }
    if (!fs.existsSync(targetPath)) {
      res.statusCode = 404;
      res.end('not found');
      return;
    }
    res.setHeader(
      'Content-Type',
      CONTENT_TYPES[path.extname(targetPath)] || 'application/octet-stream'
    );
    fs.createReadStream(targetPath).pipe(res);
  });
}

class CdpClient {
  private ws: WebSocket;
  private nextId = 0;
  private pending = new Map<
    number,
    { resolve: (value: any) => void; reject: (error: Error) => void }
  >();

  private constructor(ws: WebSocket) {
    this.ws = ws;
    ws.addEventListener('message', (event) => {
      const message = JSON.parse(String(event.data));
      if (message.id && this.pending.has(message.id)) {
        const entry = this.pending.get(message.id)!;
        this.pending.delete(message.id);
        if (message.error) {
          entry.reject(new Error(JSON.stringify(message.error)));
        } else {
          entry.resolve(message.result);
        }
      }
    });
  }

  static async connect(debugPort: number, url: string): Promise<CdpClient> {
    const targetResponse = await httpRequest(
      `http://127.0.0.1:${debugPort}/json/new?${encodeURIComponent(url)}`,
      'PUT'
    );
    if (targetResponse.status !== 200) {
      throw new Error(`Could not create Chrome target: ${targetResponse.body}`);
    }
    const target = JSON.parse(targetResponse.body);
    const ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise<void>((resolve, reject) => {
      ws.addEventListener('open', () => resolve(), { once: true });
      ws.addEventListener(
        'error',
        () => reject(new Error('CDP WebSocket error')),
        {
          once: true
        }
      );
    });
    const client = new CdpClient(ws);
    await client.send('Runtime.enable');
    await client.send('Page.enable');
    return client;
  }

  send(method: string, params: Record<string, unknown> = {}): Promise<any> {
    return new Promise((resolve, reject) => {
      const id = ++this.nextId;
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async evaluate<T = unknown>(expression: string): Promise<T> {
    const result = await this.send('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true
    });
    if (result.exceptionDetails) {
      throw new Error(
        `Browser evaluation failed: ${JSON.stringify(result.exceptionDetails)}`
      );
    }
    return result.result.value as T;
  }

  async navigate(url: string): Promise<void> {
    await this.send('Page.navigate', { url });
  }

  async waitFor<T = unknown>(
    expression: string,
    description: string,
    timeoutMs = 30000
  ): Promise<T> {
    let value: T;
    await waitFor(
      async () => {
        value = await this.evaluate<T>(expression);
        return Boolean(value);
      },
      description,
      timeoutMs
    );
    return value!;
  }

  close(): void {
    this.ws.close();
  }
}

async function main() {
  const chromePath = findChrome();
  writeProject();

  // Production static build first, before the dev server clears the output
  // directory.
  runCliBuild();
  const outputDirectory = path.join(projectDirectory, 'dist');
  const indexHtmlPath = path.join(outputDirectory, 'index.html');
  const firstCssHref = extractStylesheetHref(
    fs.readFileSync(indexHtmlPath, 'utf8')
  );

  // A CSS-only edit should reuse every cached page and update the stylesheet
  // URL in output HTML without re-rendering pages.
  fs.writeFileSync(
    path.join(projectDirectory, 'src', 'style.css'),
    '#app { color: rgb(0, 0, 255); }\n'
  );
  const cssOnlyBuild = runCliBuild();
  if (!cssOnlyBuild.stdout.includes('Reused cached static HTML.')) {
    throw new Error(
      `CSS-only build did not reuse cached HTML:\n${cssOnlyBuild.stdout}`
    );
  }
  const secondHtml = fs.readFileSync(indexHtmlPath, 'utf8');
  const secondCssHref = extractStylesheetHref(secondHtml);
  if (secondCssHref === firstCssHref) {
    throw new Error('CSS-only build did not update the stylesheet URL in HTML');
  }
  if (secondHtml.includes('__BATFISH_PAGE_CACHE_CSS_URL__')) {
    throw new Error('CSS URL placeholder leaked into output HTML');
  }
  const secondCssPath = path.join(
    outputDirectory,
    secondCssHref.replace(/^\/e2e\//, '')
  );
  if (!fs.existsSync(secondCssPath)) {
    throw new Error(`Referenced stylesheet was not written: ${secondCssHref}`);
  }

  // Restore the initial color for the browser checks below.
  fs.writeFileSync(
    path.join(projectDirectory, 'src', 'style.css'),
    '#app { color: rgb(255, 0, 0); }\n'
  );
  runCliBuild();

  const staticPort = await getFreePort();
  const staticServer = startStaticServer(outputDirectory);
  await new Promise<void>((resolve) =>
    staticServer.listen(staticPort, '127.0.0.1', () => resolve())
  );

  const debugPort = await getFreePort();
  const userDataDir = path.join(tempRoot, 'chrome-profile');
  const chrome = spawn(
    chromePath,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-sandbox',
      '--disable-dev-shm-usage',
      `--remote-debugging-port=${debugPort}`,
      `--user-data-dir=${userDataDir}`,
      '--window-size=1280,800',
      'about:blank'
    ],
    { stdio: 'ignore' }
  );
  let devServer: ReturnType<typeof spawn> | undefined;
  let devLogs = '';
  let cdp: CdpClient | undefined;
  let aboutCdp: CdpClient | undefined;

  try {
    await waitFor(
      async () => {
        try {
          return (
            (await httpRequest(`http://127.0.0.1:${debugPort}/json/version`))
              .status === 200
          );
        } catch {
          return false;
        }
      },
      'Chrome DevTools endpoint',
      15000
    );

    cdp = await CdpClient.connect(debugPort, 'about:blank');

    // 1. Production static output renders in a real browser.
    await cdp.navigate(`http://127.0.0.1:${staticPort}/e2e/`);
    await cdp.waitFor(
      `document.querySelector('#app')?.textContent?.includes('E2E initial content') && window.__BATFISH_E2E_INLINE__ === 'inline-ok' && getComputedStyle(document.querySelector('#app')).color === 'rgb(255, 0, 0)'`,
      'production page content, inline script, and CSS'
    );
    await new Promise<void>((resolve) => staticServer.close(() => resolve()));

    // 2. Development server serves the page with the SSE client script.
    const devPort = await getFreePort();
    devServer = spawn(
      process.execPath,
      [cliBin, 'start', '-c', configPath, '-p', String(devPort)],
      {
        cwd: projectDirectory,
        env: { ...process.env, FORCE_COLOR: '0' },
        stdio: ['ignore', 'pipe', 'pipe']
      }
    );
    devServer.stdout?.on('data', (chunk) => {
      devLogs += String(chunk);
    });
    devServer.stderr?.on('data', (chunk) => {
      devLogs += String(chunk);
    });
    await waitFor(
      async () => {
        try {
          const response = await httpRequest(
            `http://127.0.0.1:${devPort}/e2e/`
          );
          return (
            response.status === 200 &&
            response.body.includes('_batfish/live-reload')
          );
        } catch {
          return false;
        }
      },
      'development server to serve HTML',
      60000
    );

    await cdp.navigate(`http://127.0.0.1:${devPort}/e2e/`);
    await cdp.waitFor(
      `document.querySelector('#app')?.textContent?.includes('E2E initial content') && window.__BATFISH_E2E_INLINE__ === 'inline-ok' && getComputedStyle(document.querySelector('#app')).color === 'rgb(255, 0, 0)'`,
      'development page content, inline script, and CSS'
    );
    aboutCdp = await CdpClient.connect(
      debugPort,
      `http://127.0.0.1:${devPort}/e2e/about/`
    );
    await aboutCdp.waitFor(
      `document.querySelector('#about')?.textContent?.includes('E2E about content')`,
      'development about page content'
    );
    await new Promise((resolve) => setTimeout(resolve, 300));

    // 3. Editing CSS hot-swaps the stylesheet without reloading the page.
    await cdp.evaluate(`window.__E2E_MARKER__ = 'still-here'`);
    fs.writeFileSync(
      path.join(projectDirectory, 'src', 'style.css'),
      '#app { color: rgb(0, 128, 0); }\n'
    );
    await cdp.waitFor(
      `getComputedStyle(document.querySelector('#app')).color === 'rgb(0, 128, 0)'`,
      'CSS live reload',
      30000
    );
    const cssState = await cdp.evaluate<{
      marker: string | undefined;
      href: string;
    }>(`({
      marker: window.__E2E_MARKER__,
      href: document.querySelector('link[rel="stylesheet"]')?.getAttribute('href') || ''
    })`);
    if (cssState.marker !== 'still-here') {
      throw new Error('CSS reload unexpectedly reloaded the page');
    }
    if (!cssState.href.includes('?t=')) {
      throw new Error(`Stylesheet URL was not cache-busted: ${cssState.href}`);
    }

    // 4. Editing a page triggers a targeted reload with updated content,
    // leaving other open routes untouched.
    await aboutCdp.evaluate(`window.__E2E_MARKER__ = 'about-still-here'`);
    fs.writeFileSync(
      path.join(projectDirectory, 'src', 'pages', 'index.js'),
      `import React from 'react';
export default class Page extends React.Component {
  render() {
    return <div><p id="app">E2E updated content</p></div>;
  }
}
`
    );
    await cdp.waitFor(
      `document.querySelector('#app')?.textContent?.includes('E2E updated content') && window.__BATFISH_E2E_INLINE__ === 'inline-ok'`,
      'page live reload with updated content',
      30000
    );
    const reloadedMarker = await cdp.evaluate<string | undefined>(
      `window.__E2E_MARKER__`
    );
    if (reloadedMarker !== undefined) {
      throw new Error('Page reload did not reset the window marker');
    }
    await new Promise((resolve) => setTimeout(resolve, 800));
    const aboutMarker = await aboutCdp.evaluate<string | undefined>(
      `window.__E2E_MARKER__`
    );
    if (aboutMarker !== 'about-still-here') {
      throw new Error(
        'Editing one route unexpectedly reloaded an unrelated route'
      );
    }

    console.log(
      'Browser E2E passed: CSS-only cache reuse, production render, CSS live reload, targeted page reload.'
    );
  } finally {
    try {
      cdp?.close();
      aboutCdp?.close();
    } catch {}
    const stopChild = async (child: ReturnType<typeof spawn> | undefined) => {
      if (!child || child.exitCode !== null || child.signalCode !== null)
        return;
      child.kill('SIGKILL');
      await Promise.race([
        new Promise<void>((resolve) => child.once('exit', () => resolve())),
        new Promise<void>((resolve) => setTimeout(resolve, 1000))
      ]);
    };
    await stopChild(chrome);
    await stopChild(devServer);
    if (staticServer.listening) {
      await new Promise<void>((resolve) => staticServer.close(() => resolve()));
    }
    if (devLogs && process.env.BATFISH_E2E_DEBUG) {
      console.error(devLogs);
    }
    for (let attempt = 0; attempt < 5; attempt += 1) {
      try {
        fs.rmSync(tempRoot, { recursive: true, force: true });
        break;
      } catch {
        await new Promise((resolve) => setTimeout(resolve, 200));
      }
    }
  }
}

main().catch((error) => {
  console.error(error);
  try {
    fs.rmSync(tempRoot, { recursive: true, force: true });
  } catch {}
  process.exitCode = 1;
});
