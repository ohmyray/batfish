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
const vueProjectDirectory = path.join(tempRoot, 'vue-site');
const vueConfigPath = path.join(vueProjectDirectory, 'batfish.config.mjs');
const vuePagePath = path.join(vueProjectDirectory, 'src', 'pages', 'index.vue');
const fakeBrowserPath = path.join(
  tempRoot,
  process.platform === 'win32' ? 'fake-browser.cmd' : 'fake-browser.sh'
);
const browserLogPath = path.join(tempRoot, 'browser-urls.log');
const fakeEditorPath = path.join(
  tempRoot,
  process.platform === 'win32' ? 'fake-editor.cmd' : 'fake-editor.sh'
);
const editorLogPath = path.join(tempRoot, 'editor-args.log');

function readBrowserUrls(): string[] {
  if (!fs.existsSync(browserLogPath)) return [];
  return fs
    .readFileSync(browserLogPath, 'utf8')
    .trim()
    .split(/\r?\n/)
    .filter(Boolean);
}

function readEditorArgs(): string {
  if (!fs.existsSync(editorLogPath)) return '';
  return fs.readFileSync(editorLogPath, 'utf8');
}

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

async function stopChildProcess(
  child: ReturnType<typeof spawn> | undefined
): Promise<void> {
  if (!child || child.exitCode !== null || child.signalCode !== null) return;
  const exited = new Promise<void>((resolve) => {
    child.once('exit', () => resolve());
  });
  child.kill('SIGKILL');
  await Promise.race([
    exited,
    new Promise<void>((resolve) => setTimeout(resolve, 5000))
  ]);
}

function writeProject() {
  fs.rmSync(tempRoot, { recursive: true, force: true });
  fs.mkdirSync(path.join(projectDirectory, 'src', 'pages'), {
    recursive: true
  });
  if (process.platform === 'win32') {
    fs.writeFileSync(
      fakeBrowserPath,
      '@echo off\r\necho(%~1>>"%~dp0browser-urls.log"\r\n'
    );
    fs.writeFileSync(
      fakeEditorPath,
      '@echo off\r\necho(%*>>"%~dp0editor-args.log"\r\n'
    );
  } else {
    fs.writeFileSync(
      fakeBrowserPath,
      '#!/bin/sh\nprintf \'%s\\n\' "$1" >> "$(dirname "$0")/browser-urls.log"\n'
    );
    fs.chmodSync(fakeBrowserPath, 0o755);
    fs.writeFileSync(
      fakeEditorPath,
      '#!/bin/sh\nprintf \'%s\\n\' "$*" >> "$(dirname "$0")/editor-args.log"\n'
    );
    fs.chmodSync(fakeEditorPath, 0o755);
  }
  fs.writeFileSync(
    configPath,
    `import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import helper from './config-helper.mjs';
const root = path.dirname(fileURLToPath(import.meta.url));
const inlineImports = {
  postcssPlugin: 'e2e-inline-imports',
  Once(cssRoot, helpers) {
    cssRoot.walkAtRules('import', (rule) => {
      const match = /^['"](.+)['"]$/.exec(rule.params.trim());
      if (!match) return;
      const file = path.resolve(path.dirname(rule.source.input.file), match[1]);
      const imported = helpers.postcss.parse(fs.readFileSync(file, 'utf8'), {
        from: file
      });
      rule.replaceWith(...imported.nodes);
    });
  }
};
export default function config() {
  return {
    base: '/e2e',
    origin: 'https://example.com',
    srcDir: path.join(root, 'src/pages'),
    outDir: path.join(root, 'dist'),
    cacheDir: path.join(root, '.batfish_tmp'),
    styles: [
      path.join(root, 'src/style.css'),
      path.join(root, 'src/imported.css'),
      ...(helper.extraStyles ? [path.join(root, helper.extraStyles)] : [])
    ],
    postcss: { plugins: [inlineImports] },
    inlineJs: [{ filename: path.join(root, 'src/inline.js') }],
    data: {
      envLabel: () => process.env.BATFISH_E2E_ENV_LABEL || 'env fallback'
    },
    incremental: true,
    inlineCss: false
  };
}
`
  );
  fs.writeFileSync(
    path.join(projectDirectory, 'config-helper.mjs'),
    'export default { extraStyles: null };\n'
  );
  fs.writeFileSync(
    path.join(projectDirectory, '.env'),
    'BATFISH_E2E_ENV_LABEL=env initial\n'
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
    path.join(projectDirectory, 'src', 'pages', 'recovery.js'),
    `import React from 'react';
export default function RecoveryPage() {
  return <div><p id="recovery">E2E recovery initial</p></div>;
}
`
  );
  fs.writeFileSync(
    path.join(projectDirectory, 'src', 'pages', 'refresh.js'),
    `import React, { useState } from 'react';
import envLabel from '@israyyo/batfish/data/env-label';
export default function RefreshPage() {
  const [count, setCount] = useState(0);
  const [text, setText] = useState('');
  return (
    <div>
      <p id="refresh-label">E2E refresh initial</p>
      <p id="env-label">{envLabel}</p>
      <button id="refresh-inc" onClick={() => setCount((n) => n + 1)}>+1</button>
      <span id="refresh-count">{count}</span>
      <input id="refresh-input" value={text} onChange={(event) => setText(event.target.value)} />
      <p id="nested-style">E2E nested style</p>
      <img id="e2e-static-logo" src="/e2e/static-logo.svg" alt="E2E logo" />
      <link id="e2e-external-style" rel="stylesheet" href="data:text/css," />
      <a id="refresh-recovery-link" href="/e2e/recovery/">Recovery</a>
    </div>
  );
}
`
  );
  fs.writeFileSync(
    path.join(projectDirectory, 'src', 'style.css'),
    '#app { color: rgb(255, 0, 0); }\n'
  );
  fs.writeFileSync(
    path.join(projectDirectory, 'src', 'imported.css'),
    "@import './nested-part.css';\n"
  );
  fs.writeFileSync(
    path.join(projectDirectory, 'src', 'nested-part.css'),
    '#nested-style { color: rgb(10, 20, 30); }\n'
  );
  fs.writeFileSync(
    path.join(projectDirectory, 'src', 'inline.js'),
    "window.__BATFISH_E2E_INLINE__ = 'inline-ok';\n"
  );
  fs.writeFileSync(
    path.join(projectDirectory, 'src', 'pages', 'static-logo.svg'),
    '<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12"><rect width="12" height="12" fill="red"/></svg>\n'
  );

  fs.mkdirSync(path.join(vueProjectDirectory, 'src', 'pages'), {
    recursive: true
  });
  fs.writeFileSync(
    vueConfigPath,
    `import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.dirname(fileURLToPath(import.meta.url));
export default function config() {
  return {
    framework: 'vue',
    base: '/vue',
    srcDir: path.join(root, 'src/pages'),
    outDir: path.join(root, 'dist'),
    cacheDir: path.join(root, '.batfish_tmp')
  };
}
`
  );
  fs.writeFileSync(
    vuePagePath,
    `<script setup>
import { ref } from 'vue';
const count = ref(0);
const text = ref('');
</script>

<template>
  <main>
    <p id="vue-hmr-label">Vue HMR initial</p>
    <button id="vue-hmr-inc" type="button" @click="count++">+1</button>
    <span id="vue-hmr-count">{{ count }}</span>
    <input id="vue-hmr-input" v-model="text" />
  </main>
</template>
`
  );
}

function runCliBuildFor(
  targetConfigPath: string,
  targetProjectDirectory: string
): { stdout: string; stderr: string } {
  const result = spawnSync(
    process.execPath,
    [cliBin, 'build', '-c', targetConfigPath],
    {
      cwd: targetProjectDirectory,
      encoding: 'utf8',
      env: { ...process.env, FORCE_COLOR: '0' }
    }
  );
  if (result.status !== 0) {
    throw new Error(`Static build failed:\n${result.stdout}\n${result.stderr}`);
  }
  return { stdout: result.stdout || '', stderr: result.stderr || '' };
}

function runCliBuild(): { stdout: string; stderr: string } {
  return runCliBuildFor(configPath, projectDirectory);
}

function runExampleBuild(exampleName: string): string {
  const exampleDirectory = path.join(repoRoot, 'examples', exampleName);
  fs.rmSync(path.join(exampleDirectory, '_batfish_site'), {
    recursive: true,
    force: true
  });
  fs.rmSync(path.join(exampleDirectory, 'node_modules/.cache/batfish'), {
    recursive: true,
    force: true
  });
  const result = spawnSync(process.execPath, [cliBin, 'build'], {
    cwd: exampleDirectory,
    encoding: 'utf8',
    env: { ...process.env, FORCE_COLOR: '0' }
  });
  if (result.status !== 0) {
    throw new Error(
      `Example "${exampleName}" build failed:\n${result.stdout}\n${result.stderr}`
    );
  }
  return path.join(exampleDirectory, '_batfish_site');
}

function verifyInlineCssTemplateCache(): void {
  const inlineRoot = path.join(tempRoot, 'inline-site');
  const inlineConfigPath = path.join(inlineRoot, 'batfish.config.mjs');
  const inlinePages = path.join(inlineRoot, 'src', 'pages');
  const inlineOutput = path.join(inlineRoot, 'dist');
  const inlineCss = path.join(inlineRoot, 'src', 'style.css');
  fs.mkdirSync(inlinePages, { recursive: true });
  fs.writeFileSync(
    inlineConfigPath,
    `import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.dirname(fileURLToPath(import.meta.url));
export default function config() {
  return {
    base: '/inline',
    srcDir: path.join(root, 'src/pages'),
    outDir: path.join(root, 'dist'),
    cacheDir: path.join(root, '.batfish_tmp'),
    styles: [path.join(root, 'src/style.css')],
    incremental: true,
    inlineCss: true
  };
}
`
  );
  fs.writeFileSync(
    path.join(inlinePages, 'index.js'),
    `import React from 'react';
export default class Page extends React.Component {
  render() {
    return <div><p id="app">Inline index</p></div>;
  }
}
`
  );
  fs.writeFileSync(
    path.join(inlinePages, 'about.js'),
    `import React from 'react';
export default class AboutPage extends React.Component {
  render() {
    return <div><p id="about">Inline about</p></div>;
  }
}
`
  );
  fs.writeFileSync(inlineCss, 'body { --inline-cache: red; }\n');

  runCliBuildFor(inlineConfigPath, inlineRoot);
  const indexHtmlPath = path.join(inlineOutput, 'index.html');
  const aboutHtmlPath = path.join(inlineOutput, 'about', 'index.html');
  let indexHtml = fs.readFileSync(indexHtmlPath, 'utf8');
  let aboutHtml = fs.readFileSync(aboutHtmlPath, 'utf8');
  for (const html of [indexHtml, aboutHtml]) {
    if (
      !html.includes('--inline-cache:red') ||
      html.includes('INLINE CSS HERE')
    ) {
      throw new Error('Initial inline CSS build did not inline styles');
    }
  }
  const templatesDirectory = path.join(
    inlineRoot,
    '.batfish_tmp',
    'html-cache',
    'v3',
    'templates'
  );
  if (
    fs.readdirSync(templatesDirectory).filter((name) => name.endsWith('.html'))
      .length !== 2
  ) {
    throw new Error('Inline CSS build did not write template cache entries');
  }

  fs.writeFileSync(inlineCss, 'body { --inline-cache: blue; }\n');
  const cssOnlyBuild = runCliBuildFor(inlineConfigPath, inlineRoot);
  if (
    !cssOnlyBuild.stdout.includes(
      'Skipped compiling static HTML; all pages reused from cache.'
    ) ||
    cssOnlyBuild.stdout.includes('Processing files for static HTML ...')
  ) {
    throw new Error(
      `Inline CSS-only build compiled the static bundle unnecessarily:\n${cssOnlyBuild.stdout}`
    );
  }
  if (
    !cssOnlyBuild.stdout.includes('Reused cached browser bundle') ||
    cssOnlyBuild.stdout.includes('Bundling files for the browser')
  ) {
    throw new Error(
      `Inline CSS-only build recompiled the client bundle unnecessarily:\n${cssOnlyBuild.stdout}`
    );
  }
  indexHtml = fs.readFileSync(indexHtmlPath, 'utf8');
  aboutHtml = fs.readFileSync(aboutHtmlPath, 'utf8');
  for (const html of [indexHtml, aboutHtml]) {
    if (
      !html.includes('--inline-cache:blue') ||
      html.includes('INLINE CSS HERE')
    ) {
      throw new Error('Inline CSS-only build did not update inlined styles');
    }
  }
  const pagesCacheDirectory = path.join(
    inlineRoot,
    '.batfish_tmp',
    'html-cache',
    'v3',
    'pages'
  );
  const pageCacheFiles = fs
    .readdirSync(pagesCacheDirectory)
    .filter((name) => name.endsWith('.html'));
  if (pageCacheFiles.length !== 2) {
    throw new Error('Inline CSS-only build did not refresh page cache entries');
  }
  for (const name of pageCacheFiles) {
    const cachedHtml = fs.readFileSync(
      path.join(pagesCacheDirectory, name),
      'utf8'
    );
    if (
      !cachedHtml.includes('--inline-cache:blue') ||
      !cachedHtml.includes('/*__BATFISH_PAGE_CACHE_MANIFEST__*/') ||
      cachedHtml.includes('INLINE CSS HERE')
    ) {
      throw new Error(
        'Inline CSS-only build wrote an invalid page cache entry'
      );
    }
  }

  fs.writeFileSync(
    path.join(inlinePages, 'about.js'),
    `import React from 'react';
export default class AboutPage extends React.Component {
  render() {
    return <div><p id="about">Inline about updated</p></div>;
  }
}
`
  );
  runCliBuildFor(inlineConfigPath, inlineRoot);
  aboutHtml = fs.readFileSync(aboutHtmlPath, 'utf8');
  if (
    !aboutHtml.includes('Inline about updated') ||
    !aboutHtml.includes('--inline-cache:blue')
  ) {
    throw new Error('Page edit did not refresh the inline CSS template cache');
  }

  fs.writeFileSync(inlineCss, 'body { --inline-cache: green; }\n');
  const cssAfterPageEdit = runCliBuildFor(inlineConfigPath, inlineRoot);
  if (
    !cssAfterPageEdit.stdout.includes(
      'Skipped compiling static HTML; all pages reused from cache.'
    ) ||
    cssAfterPageEdit.stdout.includes('Processing files for static HTML ...')
  ) {
    throw new Error(
      `Inline CSS build after a page edit did not reuse templates:\n${cssAfterPageEdit.stdout}`
    );
  }
  aboutHtml = fs.readFileSync(aboutHtmlPath, 'utf8');
  if (
    !aboutHtml.includes('Inline about updated') ||
    !aboutHtml.includes('--inline-cache:green')
  ) {
    throw new Error('Template cache lost updated page content after CSS edit');
  }
}

function verifyIncrementalBuildEnvInvalidation(): void {
  const envRoot = path.join(tempRoot, 'env-cache-site');
  const envConfigPath = path.join(envRoot, 'batfish.config.mjs');
  const envPages = path.join(envRoot, 'src', 'pages');
  const envOutput = path.join(envRoot, 'dist');
  fs.mkdirSync(envPages, { recursive: true });
  fs.writeFileSync(
    envConfigPath,
    `import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.dirname(fileURLToPath(import.meta.url));
export default function config() {
  return {
    base: '/env-cache',
    srcDir: path.join(root, 'src/pages'),
    outDir: path.join(root, 'dist'),
    cacheDir: path.join(root, '.batfish_tmp'),
    data: {
      envLabel: () => process.env.BATFISH_E2E_CACHE_LABEL || 'env fallback'
    },
    incremental: true,
    inlineCss: false
  };
}
`
  );
  fs.writeFileSync(
    path.join(envPages, 'index.js'),
    `import React from 'react';
import envLabel from '@israyyo/batfish/data/env-label';
export default class Page extends React.Component {
  render() {
    return <div><p id="env-cache-label">{envLabel}</p></div>;
  }
}
`
  );
  const envFilePath = path.join(envRoot, '.env');
  const envHtmlPath = path.join(envOutput, 'index.html');
  fs.writeFileSync(envFilePath, 'BATFISH_E2E_CACHE_LABEL=env first\n');

  runCliBuildFor(envConfigPath, envRoot);
  let envHtml = fs.readFileSync(envHtmlPath, 'utf8');
  if (!envHtml.includes('env first')) {
    throw new Error('Initial env incremental build did not render env value');
  }

  fs.writeFileSync(envFilePath, 'BATFISH_E2E_CACHE_LABEL=env second\n');
  const envChangedBuild = runCliBuildFor(envConfigPath, envRoot);
  envHtml = fs.readFileSync(envHtmlPath, 'utf8');
  if (!envHtml.includes('env second') || envHtml.includes('env first')) {
    throw new Error(
      'Changing .env did not invalidate the incremental build output'
    );
  }
  if (envChangedBuild.stdout.includes('Reused cached static HTML.')) {
    throw new Error(
      'Changing .env reused cached static HTML instead of rebuilding'
    );
  }

  const envCachedBuild = runCliBuildFor(envConfigPath, envRoot);
  if (!envCachedBuild.stdout.includes('Reused cached static HTML.')) {
    throw new Error(
      `Unchanged .env build did not reuse cached static HTML:\n${envCachedBuild.stdout}`
    );
  }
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
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

interface StaticServerOptions {
  base?: string;
  notFoundPage?: string;
}

function startStaticServer(
  outDir: string,
  options: StaticServerOptions = {}
): http.Server {
  const base = options.base || '/e2e';
  const resolvedOutDir = path.resolve(outDir);
  return http.createServer((req, res) => {
    const pathname = decodeURIComponent((req.url || '/').split('?')[0]);
    let relative: string;
    if (base === '/') {
      relative = pathname.replace(/^\/+/, '') || 'index.html';
    } else {
      if (pathname !== base && !pathname.startsWith(`${base}/`)) {
        res.statusCode = 404;
        res.end('not found');
        return;
      }
      relative =
        pathname.slice(base.length).replace(/^\/+/, '') || 'index.html';
    }
    const filePath = path.resolve(resolvedOutDir, relative);
    if (
      filePath !== resolvedOutDir &&
      !filePath.startsWith(`${resolvedOutDir}${path.sep}`)
    ) {
      res.statusCode = 403;
      res.end('forbidden');
      return;
    }
    let targetPath = filePath;
    if (fs.existsSync(targetPath) && fs.statSync(targetPath).isDirectory()) {
      targetPath = path.join(targetPath, 'index.html');
    }
    let statusCode = 200;
    if (!fs.existsSync(targetPath)) {
      const notFoundPath = options.notFoundPage
        ? path.resolve(resolvedOutDir, options.notFoundPage)
        : undefined;
      if (
        notFoundPath &&
        (notFoundPath === resolvedOutDir ||
          notFoundPath.startsWith(`${resolvedOutDir}${path.sep}`)) &&
        fs.existsSync(notFoundPath)
      ) {
        targetPath = notFoundPath;
        statusCode = 404;
      } else {
        res.statusCode = 404;
        res.end('not found');
        return;
      }
    }
    res.statusCode = statusCode;
    res.setHeader(
      'Content-Type',
      CONTENT_TYPES[path.extname(targetPath)] || 'application/octet-stream'
    );
    fs.createReadStream(targetPath).pipe(res);
  });
}

async function listenStaticServer(server: http.Server): Promise<number> {
  const port = await getFreePort();
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => resolve());
  });
  return port;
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
  verifyInlineCssTemplateCache();
  verifyIncrementalBuildEnvInvalidation();
  const vueOutDir = runExampleBuild('vue');
  const vueIslandsOutDir = runExampleBuild('vue-islands');
  const vueIslandsHtml = fs.readFileSync(
    path.join(vueIslandsOutDir, 'index.html'),
    'utf8'
  );
  if (
    !/data-testid="vue-count"[^>]*>3</.test(vueIslandsHtml) ||
    vueIslandsHtml.includes('batfish-vue-island-slot')
  ) {
    throw new Error('VueIsland was not server-rendered into static HTML.');
  }
  const vueIslandScopeId = /\bdata-v-[0-9a-f]{8}\b/.exec(vueIslandsHtml)?.[0];
  if (
    !vueIslandScopeId ||
    !vueIslandsHtml.includes(`.vue-counter[${vueIslandScopeId}]`)
  ) {
    throw new Error(
      'Vue island scoped styles were not extracted into the static HTML with a matching scope id.'
    );
  }
  const outDir = path.join(projectDirectory, 'dist');
  const indexHtmlPath = path.join(outDir, 'index.html');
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
  if (
    !cssOnlyBuild.stdout.includes(
      'Skipped compiling static HTML; all pages reused from cache.'
    ) ||
    cssOnlyBuild.stdout.includes('Processing files for static HTML ...')
  ) {
    throw new Error(
      `CSS-only build compiled the static bundle unnecessarily:\n${cssOnlyBuild.stdout}`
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
    outDir,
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
  const staticServer = startStaticServer(outDir);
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
  let vueDevServer: ReturnType<typeof spawn> | undefined;
  let vueServer: http.Server | undefined;
  let vueIslandsServer: http.Server | undefined;
  let devLogs = '';
  let cdp: CdpClient | undefined;
  let aboutCdp: CdpClient | undefined;
  let refreshCdp: CdpClient | undefined;
  let vueHmrCdp: CdpClient | undefined;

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
      [
        cliBin,
        'start',
        '--open',
        '/about/',
        '--host',
        '127.0.0.1',
        '-c',
        configPath,
        '-p',
        String(devPort)
      ],
      {
        cwd: projectDirectory,
        env: {
          ...process.env,
          FORCE_COLOR: '0',
          BROWSER: fakeBrowserPath,
          LAUNCH_EDITOR: fakeEditorPath
        },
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
    await waitFor(
      () =>
        readBrowserUrls().includes(`http://127.0.0.1:${devPort}/e2e/about/`),
      '--open to launch the local development URL',
      30000
    );

    // 2b. --strictPort fails with a clear error instead of choosing another
    // port when the preferred development port is already occupied.
    const strictPortResult = spawnSync(
      process.execPath,
      [
        cliBin,
        'start',
        '--strictPort',
        '--host',
        '127.0.0.1',
        '-c',
        configPath,
        '-p',
        String(devPort)
      ],
      {
        cwd: projectDirectory,
        env: { ...process.env, FORCE_COLOR: '0' },
        encoding: 'utf8',
        timeout: 30000
      }
    );
    const strictPortOutput = `${strictPortResult.stdout || ''}${
      strictPortResult.stderr || ''
    }`;
    if (
      strictPortResult.status === 0 ||
      strictPortResult.signal ||
      !strictPortOutput.includes(`Port ${devPort} is already in use.`)
    ) {
      throw new Error(
        `--strictPort did not fail on an occupied port (status ${strictPortResult.status}, signal ${strictPortResult.signal}): ${strictPortOutput}`
      );
    }
    const wildcardStrictPortResult = spawnSync(
      process.execPath,
      [
        cliBin,
        'start',
        '--strictPort',
        '-c',
        configPath,
        '-p',
        String(devPort)
      ],
      {
        cwd: projectDirectory,
        env: { ...process.env, FORCE_COLOR: '0' },
        encoding: 'utf8',
        timeout: 30000
      }
    );
    const wildcardStrictPortOutput = `${wildcardStrictPortResult.stdout || ''}${
      wildcardStrictPortResult.stderr || ''
    }`;
    if (
      wildcardStrictPortResult.status === 0 ||
      wildcardStrictPortResult.signal ||
      !wildcardStrictPortOutput.includes(`Port ${devPort} is already in use.`)
    ) {
      throw new Error(
        `--strictPort without --host did not detect the loopback listener (status ${wildcardStrictPortResult.status}, signal ${wildcardStrictPortResult.signal}): ${wildcardStrictPortOutput}`
      );
    }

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

    // 3b. An invalid stylesheet shows the browser overlay while keeping the
    // last good CSS, then clears automatically after the syntax is fixed.
    fs.writeFileSync(
      path.join(projectDirectory, 'src', 'style.css'),
      '#app { color: rgb(0, 128, 0); }\n.broken { color: red;\n'
    );
    await cdp.waitFor(
      `document.getElementById('batfish-dev-overlay')?.textContent?.includes('Unclosed block') && document.getElementById('batfish-dev-overlay')?.textContent?.includes('style.css') && getComputedStyle(document.querySelector('#app')).color === 'rgb(0, 128, 0)' && window.__E2E_MARKER__ === 'still-here'`,
      'stylesheet error overlay',
      30000
    );
    // A JavaScript hot update must apply without dismissing the still-active
    // stylesheet error overlay.
    const indexPagePath = path.join(
      projectDirectory,
      'src',
      'pages',
      'index.js'
    );
    fs.writeFileSync(
      indexPagePath,
      fs
        .readFileSync(indexPagePath, 'utf8')
        .replace('E2E initial content', 'E2E content during CSS error')
    );
    await cdp.waitFor(
      `document.querySelector('#app')?.textContent?.includes('E2E content during CSS error') && document.getElementById('batfish-dev-overlay')?.textContent?.includes('Unclosed block') && getComputedStyle(document.querySelector('#app')).color === 'rgb(0, 128, 0)' && window.__E2E_MARKER__ === 'still-here'`,
      'JavaScript HMR while stylesheet error overlay is visible',
      30000
    );
    // A full page reload while the stylesheet error is still active receives
    // the latest overlay event from the SSE endpoint on reconnect.
    await cdp.navigate(`http://127.0.0.1:${devPort}/e2e/`);
    await cdp.waitFor(
      `document.querySelector('#app')?.textContent?.includes('E2E content during CSS error') && document.getElementById('batfish-dev-overlay')?.textContent?.includes('Unclosed block') && getComputedStyle(document.querySelector('#app')).color === 'rgb(0, 128, 0)'`,
      'stylesheet error overlay replay after reload',
      30000
    );
    await cdp.evaluate(`window.__E2E_MARKER__ = 'still-here'`);
    fs.writeFileSync(
      path.join(projectDirectory, 'src', 'style.css'),
      '#app { color: rgb(0, 0, 255); }\n'
    );
    await cdp.waitFor(
      `!document.getElementById('batfish-dev-overlay') && getComputedStyle(document.querySelector('#app')).color === 'rgb(0, 0, 255)' && window.__E2E_MARKER__ === 'still-here'`,
      'stylesheet error recovery',
      30000
    );

    // 4. Editing a page hot-replaces the page module with updated content,
    // preserving the window and leaving other open routes untouched.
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
      'page HMR with updated content',
      30000
    );
    const reloadedMarker = await cdp.evaluate<string | undefined>(
      `window.__E2E_MARKER__`
    );
    if (reloadedMarker !== 'still-here') {
      throw new Error('Page HMR unexpectedly reloaded the page');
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

    // 4b. React Fast Refresh keeps function component state when a page is
    // edited in place.
    refreshCdp = await CdpClient.connect(
      debugPort,
      `http://127.0.0.1:${devPort}/e2e/refresh/`
    );
    await refreshCdp.waitFor(
      `document.querySelector('#refresh-label')?.textContent?.includes('E2E refresh initial')`,
      'development refresh page content'
    );
    await new Promise((resolve) => setTimeout(resolve, 300));
    await refreshCdp.evaluate(`(() => {
      window.__E2E_REFRESH_MARKER__ = 'refresh-kept';
      window.__E2E_REFRESH_COUNT_NODE__ = document.querySelector('#refresh-count');
      const button = document.querySelector('#refresh-inc');
      button.click();
      button.click();
      const input = document.querySelector('#refresh-input');
      const setter = Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        'value'
      ).set;
      setter.call(input, 'kept');
      input.dispatchEvent(new Event('input', { bubbles: true }));
      return true;
    })()`);
    await refreshCdp.waitFor(
      `document.querySelector('#refresh-count')?.textContent?.trim() === '2' && document.querySelector('#refresh-input')?.value === 'kept'`,
      'refresh page interactive state'
    );
    const refreshPagePath = path.join(
      projectDirectory,
      'src',
      'pages',
      'refresh.js'
    );
    fs.writeFileSync(
      refreshPagePath,
      fs
        .readFileSync(refreshPagePath, 'utf8')
        .replace('E2E refresh initial', 'E2E refresh updated')
    );
    await refreshCdp.waitFor(
      `document.querySelector('#refresh-label')?.textContent?.includes('E2E refresh updated') && document.querySelector('#refresh-count')?.textContent?.trim() === '2' && document.querySelector('#refresh-input')?.value === 'kept' && window.__E2E_REFRESH_MARKER__ === 'refresh-kept' && window.__E2E_REFRESH_COUNT_NODE__ === document.querySelector('#refresh-count')`,
      'React Fast Refresh preserving state',
      30000
    );

    // 4b-2. An update compiled while a page is offline must not be missed:
    // when SSE reconnects and resumes after the page's last event id, the
    // server tells the stale page to reload and pick up the new output.
    await refreshCdp.send('Network.enable');
    await refreshCdp.evaluate(
      `window.__E2E_RECONNECT_MARKER__ = 'before-reconnect'`
    );
    await refreshCdp.send('Network.emulateNetworkConditions', {
      offline: true,
      latency: 0,
      downloadThroughput: 0,
      uploadThroughput: 0
    });
    try {
      fs.writeFileSync(
        refreshPagePath,
        fs
          .readFileSync(refreshPagePath, 'utf8')
          .replace('E2E refresh updated', 'E2E refresh updated offline')
      );
      await new Promise((resolve) => setTimeout(resolve, 1500));
    } finally {
      await refreshCdp.send('Network.emulateNetworkConditions', {
        offline: false,
        latency: 0,
        downloadThroughput: -1,
        uploadThroughput: -1
      });
    }
    await refreshCdp.waitFor(
      `document.querySelector('#refresh-label')?.textContent?.includes('E2E refresh updated offline') && window.__E2E_RECONNECT_MARKER__ === undefined && window.__E2E_REFRESH_MARKER__ === undefined`,
      'reload after catching up on updates missed while offline',
      30000
    );

    // 4c. A running dev server will reload open pages when it reconnects to a
    // new server instance, so pages pick up fresh HTML and module output after
    // a restart instead of holding stale HMR and overlay state.
    await refreshCdp.evaluate(
      `window.__E2E_RESTART_MARKER__ = 'before-restart'`
    );
    await stopChildProcess(devServer);
    devServer = spawn(
      process.execPath,
      [
        cliBin,
        'start',
        '--open',
        '/about/',
        '--host',
        '127.0.0.1',
        '-c',
        configPath,
        '-p',
        String(devPort)
      ],
      {
        cwd: projectDirectory,
        env: {
          ...process.env,
          FORCE_COLOR: '0',
          BROWSER: fakeBrowserPath,
          LAUNCH_EDITOR: fakeEditorPath
        },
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
      'restarted development server to serve HTML',
      60000
    );
    await refreshCdp.waitFor(
      `window.__E2E_RESTART_MARKER__ === undefined && document.querySelector('#refresh-label')?.textContent?.includes('E2E refresh updated')`,
      'page reload after dev server restart',
      30000
    );
    await waitFor(
      () => readBrowserUrls().length === 2,
      '--open to launch the local URL after a manual CLI restart',
      30000
    );

    // 4d. Saving the Batfish configuration restarts the development server
    // through the CLI supervisor and reloads open pages into the fresh process.
    await refreshCdp.evaluate(
      `window.__E2E_CONFIG_RESTART_MARKER__ = 'config-kept'`
    );
    await refreshCdp.waitFor(
      `window.__E2E_CONFIG_RESTART_MARKER__ === 'config-kept'`,
      'config restart marker before saving config',
      10000
    );
    fs.writeFileSync(
      configPath,
      `${fs.readFileSync(configPath, 'utf8')}\n// e2e config restart\n`
    );
    await refreshCdp.waitFor(
      `window.__E2E_CONFIG_RESTART_MARKER__ === undefined && document.querySelector('#refresh-label')?.textContent?.includes('E2E refresh updated')`,
      'page reload after automatic dev server config restart',
      30000
    );

    // 4e. A config-triggered restart that fails to load the edited config keeps
    // the supervisor watching; saving a fixed config recovers without rerunning
    // the CLI and reloads open pages into the fresh server.
    await refreshCdp.evaluate(
      `window.__E2E_CONFIG_RECOVERY_MARKER__ = 'recovery-kept'`
    );
    await refreshCdp.waitFor(
      `window.__E2E_CONFIG_RECOVERY_MARKER__ === 'recovery-kept'`,
      'config recovery marker before breaking config',
      10000
    );
    const goodConfigSource = fs.readFileSync(configPath, 'utf8');
    fs.writeFileSync(
      configPath,
      `${goodConfigSource}\nthrow new Error('e2e broken config');\n`
    );
    await waitFor(
      () => devLogs.includes('Waiting for configuration changes'),
      'supervisor to wait for a fixed config after a failed config restart',
      30000
    );
    if (devServer.exitCode !== null) {
      throw new Error(
        `Dev server supervisor exited after broken config with code ${devServer.exitCode}`
      );
    }
    await refreshCdp.waitFor(
      `Boolean(document.getElementById('batfish-dev-disconnect'))`,
      'disconnected-server notice while waiting for a fixed config',
      10000
    );
    fs.writeFileSync(
      configPath,
      `${goodConfigSource}\n// e2e config recovery\n`
    );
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
      'development server to recover after fixing the config',
      60000
    );
    await refreshCdp.waitFor(
      `window.__E2E_CONFIG_RECOVERY_MARKER__ === undefined && document.querySelector('#refresh-label')?.textContent?.includes('E2E refresh updated')`,
      'page reload after fixing the config',
      30000
    );
    const disconnectNoticeAfterRecovery = await refreshCdp.evaluate(
      `Boolean(document.getElementById('batfish-dev-disconnect'))`
    );
    if (disconnectNoticeAfterRecovery) {
      throw new Error(
        'Disconnected-server notice should clear after the dev server recovers'
      );
    }

    // 4f. Editing a local module imported by the config restarts the server
    // with the updated configuration; the newly configured stylesheet applies
    // after the automatic page reload.
    const configRestartMarker =
      'Config changed. Restarting development server ...';
    const configRestartCount = devLogs.split(configRestartMarker).length;
    await refreshCdp.evaluate(
      `window.__E2E_CONFIG_DEPENDENCY_MARKER__ = 'dependency-kept'`
    );
    await refreshCdp.waitFor(
      `window.__E2E_CONFIG_DEPENDENCY_MARKER__ === 'dependency-kept'`,
      'config dependency marker before editing helper',
      10000
    );
    fs.writeFileSync(
      path.join(projectDirectory, 'src', 'config-added.css'),
      '#refresh-label { letter-spacing: 7px; }\n'
    );
    fs.writeFileSync(
      path.join(projectDirectory, 'config-helper.mjs'),
      "export default { extraStyles: 'src/config-added.css' };\n"
    );
    await waitFor(
      () => devLogs.split(configRestartMarker).length > configRestartCount,
      'restart after editing a config dependency',
      30000
    );
    await refreshCdp.waitFor(
      `window.__E2E_CONFIG_DEPENDENCY_MARKER__ === undefined && getComputedStyle(document.querySelector('#refresh-label')).letterSpacing === '7px'`,
      'page reload and new configuration after editing a config dependency',
      30000
    );
    const browserUrls = readBrowserUrls();
    if (
      browserUrls.length !== 2 ||
      browserUrls.some(
        (url) => url !== `http://127.0.0.1:${devPort}/e2e/about/`
      )
    ) {
      throw new Error(
        `--open should launch once per CLI process: ${JSON.stringify(
          browserUrls
        )}`
      );
    }

    // 4f-2. Editing .env restarts the dev server through the supervisor with
    // the updated environment values and reloads open pages.
    await refreshCdp.waitFor(
      `document.querySelector('#env-label')?.textContent?.includes('env initial')`,
      'initial env value in page',
      30000
    );
    const envRestartMarker =
      'Environment changed. Restarting development server ...';
    const envRestartCount = devLogs.split(envRestartMarker).length;
    fs.writeFileSync(
      path.join(projectDirectory, '.env'),
      'BATFISH_E2E_ENV_LABEL=env updated\n'
    );
    await waitFor(
      () => devLogs.split(envRestartMarker).length > envRestartCount,
      'restart after editing .env',
      30000
    );
    await refreshCdp.waitFor(
      `document.querySelector('#env-label')?.textContent?.includes('env updated') && document.querySelector('#refresh-label')?.textContent?.includes('E2E refresh updated')`,
      'page reload with updated env value',
      30000
    );
    if (readBrowserUrls().length !== 2) {
      throw new Error(
        `--open should not relaunch for an env restart with the same URL: ${JSON.stringify(
          readBrowserUrls()
        )}`
      );
    }

    // 4g. Editing a stylesheet pulled in through @import recompiles the global
    // stylesheet, cache-busts only the Batfish stylesheet link, and preserves
    // page state without leaving external stylesheet links untouched.
    await refreshCdp.waitFor(
      `getComputedStyle(document.querySelector('#nested-style')).color === 'rgb(10, 20, 30)'`,
      'imported stylesheet initial style',
      30000
    );
    await refreshCdp.evaluate(
      `window.__E2E_IMPORTED_CSS_MARKER__ = 'imported-kept'`
    );
    fs.writeFileSync(
      path.join(projectDirectory, 'src', 'nested-part.css'),
      '#nested-style { color: rgb(20, 30, 40); }\n'
    );
    await refreshCdp.waitFor(
      `getComputedStyle(document.querySelector('#nested-style')).color === 'rgb(20, 30, 40)' && window.__E2E_IMPORTED_CSS_MARKER__ === 'imported-kept'`,
      'imported stylesheet hot reload',
      30000
    );
    const cssLinkState = await refreshCdp.evaluate<{
      batfish: string;
      external: string;
    }>(`({
      batfish: document.querySelector('link[data-batfish-stylesheet]')?.getAttribute('href') || '',
      external: document.querySelector('#e2e-external-style')?.getAttribute('href') || ''
    })`);
    if (!cssLinkState.batfish.includes('?t=')) {
      throw new Error(
        `Batfish stylesheet URL was not cache-busted: ${cssLinkState.batfish}`
      );
    }
    if (cssLinkState.external !== 'data:text/css,') {
      throw new Error(
        `External stylesheet link was unexpectedly rewritten: ${cssLinkState.external}`
      );
    }

    // 4h. Changing a copied static asset updates matching DOM references in
    // place (preserving page state) and falls back to a full reload when the
    // changed file is not referenced by the DOM.
    await refreshCdp.waitFor(
      `(() => { const img = document.querySelector('#e2e-static-logo'); return !!img && img.complete && img.naturalWidth === 12; })()`,
      'static asset initial image',
      30000
    );
    await refreshCdp.evaluate(`window.__E2E_ASSET_MARKER__ = 'asset-kept'`);
    fs.writeFileSync(
      path.join(projectDirectory, 'src', 'pages', 'static-logo.svg'),
      '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24"><rect width="24" height="24" fill="blue"/></svg>\n'
    );
    await refreshCdp.waitFor(
      `(() => { const img = document.querySelector('#e2e-static-logo'); return !!img && img.getAttribute('src')?.includes('batfish-asset=') && img.complete && img.naturalWidth === 24 && window.__E2E_ASSET_MARKER__ === 'asset-kept'; })()`,
      'static asset live refresh preserving page state',
      30000
    );
    await refreshCdp.evaluate(
      `window.__E2E_UNREFERENCED_MARKER__ = 'before-static-reload'`
    );
    fs.writeFileSync(
      path.join(projectDirectory, 'src', 'pages', 'unreferenced-static.txt'),
      'static reload fallback\n'
    );
    await refreshCdp.waitFor(
      `window.__E2E_UNREFERENCED_MARKER__ === undefined && document.querySelector('#refresh-label')?.textContent?.includes('E2E refresh updated') && (() => { const img = document.querySelector('#e2e-static-logo'); return !!img && img.complete && img.naturalWidth === 24; })()`,
      'unreferenced static asset full reload',
      30000
    );

    // 4i. A lazy route chunk that fails while a compile-error overlay is shown
    // waits for the overlay to clear after the error is fixed, then resumes
    // the pending navigation without a page reload or duplicate start callbacks.
    await refreshCdp.evaluate(
      `window.__E2E_CHUNK_RECOVERY_MARKER__ = 'before-chunk-recovery'`
    );
    const recoveryPagePath = path.join(
      projectDirectory,
      'src',
      'pages',
      'recovery.js'
    );
    fs.writeFileSync(
      recoveryPagePath,
      `import React from 'react';
export default function RecoveryPage() {
  return <div>; }
}
`
    );
    // Let the watcher finish processing the edit before navigating so the
    // lazy chunk compilation starts from a settled watcher state.
    await new Promise((resolve) => setTimeout(resolve, 800));
    await refreshCdp.evaluate(
      `document.querySelector('#refresh-recovery-link')?.click()`
    );
    await refreshCdp.waitFor(
      `document.getElementById('batfish-dev-overlay')?.textContent?.includes('recovery.js')`,
      'route chunk compile error overlay',
      30000
    );
    await refreshCdp.evaluate(
      `document.querySelector('#batfish-dev-overlay .batfish-dev-error-file')?.click()`
    );
    await waitFor(
      () =>
        readEditorArgs().includes(
          `${path.join(projectDirectory, 'src', 'pages', 'recovery.js')}:3:`
        ),
      'opening the compile error file in the configured editor',
      10000
    );
    await new Promise((resolve) => setTimeout(resolve, 700));
    await refreshCdp.waitFor(
      `location.pathname === '/e2e/refresh/' && document.querySelector('#refresh-label')?.textContent?.includes('E2E refresh updated') && window.__E2E_CHUNK_RECOVERY_MARKER__ === 'before-chunk-recovery'`,
      'pending route navigation while compile error is visible',
      10000
    );
    fs.writeFileSync(
      recoveryPagePath,
      `import React from 'react';
export default function RecoveryPage() {
  return <div><p id="recovery">E2E recovery recovered</p></div>;
}
`
    );
    await refreshCdp.waitFor(
      `!document.getElementById('batfish-dev-overlay') && location.pathname === '/e2e/recovery/' && document.querySelector('#recovery')?.textContent?.includes('E2E recovery recovered') && window.__E2E_CHUNK_RECOVERY_MARKER__ === 'before-chunk-recovery'`,
      'route chunk recovery after compile fix',
      30000
    );

    // 4i-2. Uncaught errors and unhandled rejections show a dismissible runtime
    // overlay without involving the compile-error SSE payload.
    await refreshCdp.evaluate(
      `setTimeout(() => { throw new Error('E2E runtime boom'); }, 0)`
    );
    await refreshCdp.waitFor(
      `document.getElementById('batfish-runtime-overlay')?.getAttribute('role') === 'alertdialog' && document.getElementById('batfish-runtime-overlay')?.textContent?.includes('E2E runtime boom')`,
      'runtime error overlay for uncaught exceptions',
      10000
    );
    await refreshCdp.evaluate(
      `document.querySelector('#batfish-runtime-overlay .batfish-dev-error-dismiss')?.click()`
    );
    await refreshCdp.waitFor(
      `!document.getElementById('batfish-runtime-overlay')`,
      'dismissing the runtime error overlay',
      10000
    );
    await refreshCdp.evaluate(
      `(() => { Promise.reject(new Error('E2E rejection boom')); })()`
    );
    await refreshCdp.waitFor(
      `document.getElementById('batfish-runtime-overlay')?.textContent?.includes('Unhandled promise rejection') && document.getElementById('batfish-runtime-overlay')?.textContent?.includes('E2E rejection boom')`,
      'runtime error overlay for unhandled rejections',
      10000
    );
    await refreshCdp.evaluate(
      `document.querySelector('#batfish-runtime-overlay .batfish-dev-error-dismiss')?.click()`
    );
    await refreshCdp.waitFor(
      `!document.getElementById('batfish-runtime-overlay')`,
      'dismissing the unhandled rejection overlay',
      10000
    );

    // 4i-3. A config restart that changes the base path points --open at the
    // new URL again and leaves old pages showing the disconnect notice until
    // the user opens the new address.
    const baseChangeRestartCount = devLogs.split(configRestartMarker).length;
    const configBeforeBaseChange = fs.readFileSync(configPath, 'utf8');
    if (!configBeforeBaseChange.includes("base: '/e2e'")) {
      throw new Error('Expected E2E config to set base: /e2e');
    }
    fs.writeFileSync(
      configPath,
      configBeforeBaseChange.replace("base: '/e2e'", "base: '/e2e-next'")
    );
    await waitFor(
      () => devLogs.split(configRestartMarker).length > baseChangeRestartCount,
      'restart after changing the base path in config',
      30000
    );
    await waitFor(
      () =>
        readBrowserUrls().includes(
          `http://127.0.0.1:${devPort}/e2e-next/about/`
        ),
      '--open to launch the new URL after a base path change',
      30000
    );
    await refreshCdp.waitFor(
      `Boolean(document.getElementById('batfish-dev-disconnect'))`,
      'disconnect notice on the old page after a base path change',
      15000
    );

    // 4j. Vue SFC template HMR preserves component state and DOM node
    // identity through rspack-vue-loader.
    const vueDevPort = await getFreePort();
    vueDevServer = spawn(
      process.execPath,
      [cliBin, 'start', '-c', vueConfigPath, '-p', String(vueDevPort)],
      {
        cwd: vueProjectDirectory,
        env: { ...process.env, FORCE_COLOR: '0' },
        stdio: ['ignore', 'pipe', 'pipe']
      }
    );
    vueDevServer.stdout?.on('data', (chunk) => {
      devLogs += String(chunk);
    });
    vueDevServer.stderr?.on('data', (chunk) => {
      devLogs += String(chunk);
    });
    await waitFor(
      async () => {
        try {
          const response = await httpRequest(
            `http://127.0.0.1:${vueDevPort}/vue/`
          );
          return (
            response.status === 200 &&
            response.body.includes('_batfish/live-reload')
          );
        } catch {
          return false;
        }
      },
      'Vue development server to serve HTML',
      60000
    );
    vueHmrCdp = await CdpClient.connect(
      debugPort,
      `http://127.0.0.1:${vueDevPort}/vue/`
    );
    await vueHmrCdp.waitFor(
      `document.querySelector('#vue-hmr-count')?.textContent?.trim() === '0'`,
      'Vue development page content'
    );
    await new Promise((resolve) => setTimeout(resolve, 300));
    await vueHmrCdp.evaluate(`(() => {
      window.__E2E_VUE_HMR_MARKER__ = 'vue-kept';
      window.__E2E_VUE_HMR_COUNT_NODE__ = document.querySelector('#vue-hmr-count');
      const button = document.querySelector('#vue-hmr-inc');
      button.click();
      button.click();
      const input = document.querySelector('#vue-hmr-input');
      input.value = 'kept';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      return true;
    })()`);
    await vueHmrCdp.waitFor(
      `document.querySelector('#vue-hmr-count')?.textContent?.trim() === '2' && document.querySelector('#vue-hmr-input')?.value === 'kept'`,
      'Vue development page interactive state'
    );
    fs.writeFileSync(
      vuePagePath,
      fs
        .readFileSync(vuePagePath, 'utf8')
        .replace('Vue HMR initial', 'Vue HMR updated')
    );
    await vueHmrCdp.waitFor(
      `document.querySelector('#vue-hmr-label')?.textContent?.includes('Vue HMR updated') && document.querySelector('#vue-hmr-count')?.textContent?.trim() === '2' && document.querySelector('#vue-hmr-input')?.value === 'kept' && window.__E2E_VUE_HMR_MARKER__ === 'vue-kept' && window.__E2E_VUE_HMR_COUNT_NODE__ === document.querySelector('#vue-hmr-count')`,
      'Vue template HMR preserving state',
      30000
    );

    // 5. Vue framework example: SFC hydration, TSX, SPA navigation, scoped
    // styles, 404 output, and mobile layout.
    vueServer = startStaticServer(vueOutDir, {
      base: '/',
      notFoundPage: '404.html'
    });
    const vuePort = await listenStaticServer(vueServer);
    const vueOrigin = `http://127.0.0.1:${vuePort}`;
    const vueInteractiveHtml = (await httpRequest(`${vueOrigin}/interactive/`))
      .body;
    if (
      !vueInteractiveHtml.includes('data-testid="increment"') ||
      !vueInteractiveHtml.includes('Interactive SFC')
    ) {
      throw new Error('Vue example static HTML is missing SSR content');
    }
    await cdp.navigate(`${vueOrigin}/`);
    await cdp.waitFor(
      `Boolean(document.querySelector('#batfish-content')?.__vue_app__) && document.body.textContent.includes('What this example shows')`,
      'Vue overview hydration'
    );
    await cdp.evaluate(`window.__E2E_VUE_MARKER__ = 'vue-spa'`);
    await cdp.evaluate(
      `document.querySelector('a.docs-nav-link[href="/interactive/"]')?.click()`
    );
    await cdp.waitFor(
      `location.pathname === '/interactive/' && document.querySelector('[data-testid="count"]')`,
      'Vue SPA navigation to SFC page'
    );
    const vueSpaMarker = await cdp.evaluate<string | undefined>(
      `window.__E2E_VUE_MARKER__`
    );
    if (vueSpaMarker !== 'vue-spa') {
      throw new Error('Vue SPA navigation unexpectedly reloaded the page');
    }
    await cdp.waitFor(
      `document.title.includes('Interactive SFC')`,
      'Vue page head title'
    );
    await cdp.waitFor(
      `getComputedStyle(document.querySelector('.demo-card')).transitionDuration.split(',').some((value) => value.trim() === '0.12s')`,
      'Vue scoped style application'
    );
    await cdp.evaluate(
      `document.querySelector('[data-testid="increment"]').click()`
    );
    await cdp.waitFor(
      `document.querySelector('[data-testid="count"]')?.textContent?.trim() === '1'`,
      'Vue SFC hydration interactivity'
    );
    await cdp.evaluate(
      `document.querySelector('[data-testid="step-2"]').click()`
    );
    await cdp.evaluate(
      `document.querySelector('[data-testid="increment"]').click()`
    );
    await cdp.waitFor(
      `document.querySelector('[data-testid="count"]')?.textContent?.trim() === '3' && document.querySelector('[data-testid="doubled"]')?.textContent?.trim() === '6' && document.querySelector('[data-testid="step"]')?.textContent?.trim() === '2'`,
      'Vue SFC state updates'
    );
    await cdp.evaluate(
      `document.querySelector('a.docs-nav-link[href="/tsx-page/"]')?.click()`
    );
    await cdp.waitFor(
      `location.pathname === '/tsx-page/' && document.querySelector('[data-testid="tsx-count"]')`,
      'Vue SPA navigation to TSX page'
    );
    await cdp.evaluate(
      `document.querySelector('[data-testid="tsx-increment"]').click()`
    );
    await cdp.waitFor(
      `document.querySelector('[data-testid="tsx-count"]')?.textContent?.trim() === '1' && document.querySelector('[data-testid="tsx-doubled"]')?.textContent?.trim() === '2'`,
      'Vue TSX hydration and interactivity'
    );
    const vueTsxMarker = await cdp.evaluate<string | undefined>(
      `window.__E2E_VUE_MARKER__`
    );
    if (vueTsxMarker !== 'vue-spa') {
      throw new Error('Vue TSX navigation unexpectedly reloaded the page');
    }
    await cdp.navigate(`${vueOrigin}/missing-route/`);
    await cdp.waitFor(
      `document.querySelector('.not-found-copy')?.textContent?.includes("couldn't find that page")`,
      'Vue 404 page output'
    );
    if (
      !(await cdp.evaluate<string>(`document.title`)).includes('Page not found')
    ) {
      throw new Error('Vue 404 page title was not applied');
    }
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 390,
      height: 844,
      deviceScaleFactor: 1,
      mobile: true
    });
    await cdp.navigate(`${vueOrigin}/interactive/`);
    await cdp.waitFor(
      `Boolean(document.querySelector('#batfish-content')?.__vue_app__) && (() => {
        const nav = document.querySelector('.docs-nav');
        const active = nav?.querySelector('.docs-nav-link.is-active');
        if (!nav || !active) return false;
        const navRect = nav.getBoundingClientRect();
        const activeRect = active.getBoundingClientRect();
        return document.documentElement.scrollWidth <= window.innerWidth + 1 &&
          activeRect.left >= navRect.left - 1 &&
          activeRect.right <= navRect.right + 1;
      })()`,
      'Vue mobile layout and active navigation visibility'
    );
    await cdp.send('Emulation.clearDeviceMetricsOverride');

    // 6. Vue islands example: VueIsland mount, prop sync, independent
    // React/Vue state, and scoped styles.
    vueIslandsServer = startStaticServer(vueIslandsOutDir, { base: '/' });
    const vueIslandsPort = await listenStaticServer(vueIslandsServer);
    const vueIslandsOrigin = `http://127.0.0.1:${vueIslandsPort}`;
    await cdp.navigate(`${vueIslandsOrigin}/`);
    await cdp.waitFor(
      `Boolean(document.querySelector('[data-batfish-vue-island="true"]')?.__vue_app__) && document.querySelector('[data-testid="vue-count"]')?.textContent?.trim() === '3'`,
      'VueIsland client mount'
    );
    const islandScopedRadius = await cdp.evaluate<string>(
      `getComputedStyle(document.querySelector('[data-batfish-vue-island="true"] .vue-counter')).borderRadius`
    );
    if (islandScopedRadius !== '12px') {
      throw new Error(
        `Vue island scoped style was not applied: ${islandScopedRadius}`
      );
    }
    await cdp.evaluate(
      `document.querySelector('[data-testid="step-5"]').click()`
    );
    await cdp.waitFor(
      `document.querySelector('[data-testid="vue-step"]')?.textContent?.trim() === '5'`,
      'VueIsland prop synchronization'
    );
    await cdp.evaluate(
      `document.querySelector('[data-testid="vue-increment"]').click()`
    );
    await cdp.waitFor(
      `document.querySelector('[data-testid="vue-count"]')?.textContent?.trim() === '8' && document.querySelector('[data-testid="vue-doubled"]')?.textContent?.trim() === '16'`,
      'VueIsland reactivity'
    );
    await cdp.evaluate(
      `document.querySelector('[data-testid="react-increment"]').click()`
    );
    await cdp.waitFor(
      `document.querySelector('[data-testid="react-count"]')?.textContent?.includes('React count: 1') && document.querySelector('[data-testid="vue-count"]')?.textContent?.trim() === '8'`,
      'independent React and Vue island state'
    );

    console.log(
      'Browser E2E passed: CSS-only cache reuse, inline CSS template cache, env incremental cache invalidation, production render, --host binding, --strictPort conflict handling and --open with a path launching once per CLI run and after a base change, CSS live reload, imported stylesheet hot reload, static asset live refresh and reload fallback, stylesheet error overlay persistence and recovery, dev server disconnect notice, dev server restart reload, automatic config change restart reload, config fix recovery without rerunning the CLI, config dependency restart reload, opening compile-error files in the editor, route chunk recovery after compile fix, runtime error overlay, page HMR without full reload, React Fast Refresh state preservation, reload after catching up on updates missed while offline, Vue template HMR state preservation, Vue SFC/TSX hydration, Vue SPA navigation, scoped styles, 404, mobile layout, and Vue island SSR/hydration.'
    );
  } finally {
    try {
      cdp?.close();
      aboutCdp?.close();
      refreshCdp?.close();
      vueHmrCdp?.close();
    } catch {}
    await stopChildProcess(chrome);
    await stopChildProcess(devServer);
    await stopChildProcess(vueDevServer);
    const closeHttpServer = async (server: http.Server | undefined) => {
      if (!server || !server.listening) return;
      await new Promise<void>((resolve) => server.close(() => resolve()));
    };
    await closeHttpServer(staticServer);
    await closeHttpServer(vueServer);
    await closeHttpServer(vueIslandsServer);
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
