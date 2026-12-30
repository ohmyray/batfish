import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';

interface DocsSiteBudget {
  coldBuildMs: number;
  incrementalBuildMs: number;
  maxIncrementalRatio: number;
  cssOnlyIncrementalMs: number;
  maxCssOnlyRatio: number;
  maxJsBytes: number;
  maxCssBytes: number;
  maxTotalBytes: number;
}

interface PerfBudget {
  cliStartupMs: number;
  docsSite: DocsSiteBudget;
}

interface CommandResult {
  status: number | null;
  stdout: string;
  stderr: string;
  durationMs: number;
}

interface OutputSizes {
  totalBytes: number;
  jsBytes: number;
  cssBytes: number;
  htmlBytes: number;
}

interface Check {
  name: string;
  actual: string;
  limit: string;
  passed: boolean;
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const binPath = path.join(root, 'bin', 'batfish.js');
const docsSiteRoot = path.join(root, 'docs-site');
const docsSiteTemp = path.join(docsSiteRoot, '.batfish_tmp');
const docsSiteOutput = path.join(docsSiteRoot, 'dist');
const docsSiteConfig = path.join(docsSiteRoot, 'batfish.config.mts');
const docsSiteStyles = path.join(docsSiteRoot, 'src', 'styles.css');

function readBudget(): PerfBudget {
  return JSON.parse(
    fs.readFileSync(path.join(root, 'perf-budget.json'), 'utf8')
  ) as PerfBudget;
}

function runNode(args: string[], timeoutMs = 120000): CommandResult {
  const started = performance.now();
  const result = spawnSync(process.execPath, args, {
    cwd: root,
    encoding: 'utf8',
    timeout: timeoutMs,
    env: {
      ...process.env,
      FORCE_COLOR: '0',
      NO_COLOR: '1'
    }
  });
  const durationMs = performance.now() - started;
  if (result.error) throw result.error;
  return {
    status: result.status,
    stdout: result.stdout || '',
    stderr: result.stderr || '',
    durationMs
  };
}

function ensureSuccess(result: CommandResult, label: string): void {
  if (result.status === 0) return;
  const output = `${result.stdout}\n${result.stderr}`.trim();
  throw new Error(
    `${label} failed with exit code ${String(result.status)}${
      output ? `:\n${output}` : ''
    }`
  );
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

function collectOutputSizes(directory: string): OutputSizes {
  const sizes: OutputSizes = {
    totalBytes: 0,
    jsBytes: 0,
    cssBytes: 0,
    htmlBytes: 0
  };
  const visit = (current: string) => {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const entryPath = path.join(current, entry.name);
      if (entry.isDirectory()) {
        visit(entryPath);
        continue;
      }
      if (!entry.isFile()) continue;
      const size = fs.statSync(entryPath).size;
      sizes.totalBytes += size;
      if (entry.name.endsWith('.js')) sizes.jsBytes += size;
      if (entry.name.endsWith('.css')) sizes.cssBytes += size;
      if (entry.name.endsWith('.html')) sizes.htmlBytes += size;
    }
  };
  visit(directory);
  return sizes;
}

function formatMs(value: number): string {
  return `${Math.round(value)}ms`;
}

function formatBytes(value: number): string {
  return `${(value / 1024).toFixed(1)}KB`;
}

function addCheck(
  checks: Check[],
  name: string,
  actual: number,
  limit: number,
  format: (value: number) => string,
  lessOrEqual = true
): void {
  checks.push({
    name,
    actual: format(actual),
    limit: `${lessOrEqual ? '<=' : '>='} ${format(limit)}`,
    passed: lessOrEqual ? actual <= limit : actual >= limit
  });
}

function main(): void {
  const budget = readBudget();
  const checks: Check[] = [];

  // Prepare generated docs-site pages outside the measured builds.
  ensureSuccess(
    runNode([path.join(root, 'scripts', 'prepare-docs-site.ts')]),
    'Preparing docs-site pages'
  );

  const startupRuns: number[] = [];
  for (let index = 0; index < 3; index += 1) {
    const result = runNode([binPath, '--version'], 30000);
    ensureSuccess(result, 'CLI startup probe');
    startupRuns.push(result.durationMs);
  }
  const cliStartupMs = median(startupRuns);
  addCheck(
    checks,
    'cli cold start',
    cliStartupMs,
    budget.cliStartupMs,
    formatMs
  );

  // Cold build: clear Batfish's temporary/cache directory and Rspack's
  // persistent cache so the compiler and incremental HTML cache start empty.
  fs.rmSync(docsSiteTemp, {
    recursive: true,
    force: true,
    maxRetries: 5,
    retryDelay: 100
  });
  fs.rmSync(path.join(root, 'node_modules', '.cache', 'rspack'), {
    recursive: true,
    force: true,
    maxRetries: 5,
    retryDelay: 100
  });
  const coldBuild = runNode([binPath, 'build', '-c', docsSiteConfig]);
  ensureSuccess(coldBuild, 'Cold docs-site build');
  addCheck(
    checks,
    'docs-site cold build',
    coldBuild.durationMs,
    budget.docsSite.coldBuildMs,
    formatMs
  );

  // Warm build: reuse the incremental HTML cache and persistent Rspack cache.
  const warmBuild = runNode([binPath, 'build', '-c', docsSiteConfig]);
  ensureSuccess(warmBuild, 'Incremental docs-site build');
  addCheck(
    checks,
    'docs-site incremental build',
    warmBuild.durationMs,
    budget.docsSite.incrementalBuildMs,
    formatMs
  );
  const incrementalRatio = warmBuild.durationMs / coldBuild.durationMs;
  addCheck(
    checks,
    'incremental/cold ratio',
    incrementalRatio,
    budget.docsSite.maxIncrementalRatio,
    (value) => value.toFixed(2)
  );
  const reusedHtmlCache = warmBuild.stdout.includes(
    'Reused cached static HTML.'
  );
  if (!reusedHtmlCache) {
    console.error('Incremental build did not reuse cached HTML.');
    console.error(warmBuild.stdout);
    console.error(warmBuild.stderr);
  }
  checks.push({
    name: 'incremental HTML cache hit',
    actual: reusedHtmlCache ? 'yes' : 'no',
    limit: 'yes',
    passed: reusedHtmlCache
  });

  const sizes = collectOutputSizes(docsSiteOutput);
  addCheck(
    checks,
    'docs-site JS bytes',
    sizes.jsBytes,
    budget.docsSite.maxJsBytes,
    formatBytes
  );
  addCheck(
    checks,
    'docs-site CSS bytes',
    sizes.cssBytes,
    budget.docsSite.maxCssBytes,
    formatBytes
  );
  addCheck(
    checks,
    'docs-site total output bytes',
    sizes.totalBytes,
    budget.docsSite.maxTotalBytes,
    formatBytes
  );

  // CSS-only edit: change a probe custom property and verify the incremental
  // path reuses both the client bundle and pre-render templates, updates the
  // inlined CSS, and stays within a tighter budget than a no-change build.
  const originalStylesheet = fs.readFileSync(docsSiteStyles, 'utf8');
  const cssOnlyDurations: number[] = [];
  let cssOnlyCacheReused = true;
  let cssOnlyOutputRefreshed = true;
  let cssOnlyFailureDetail = '';
  try {
    for (let index = 0; index < 3; index += 1) {
      const probeValue = `${process.pid}${index}`;
      const probe = `--batfish-perf-budget-probe:${probeValue}`;
      fs.writeFileSync(
        docsSiteStyles,
        `${originalStylesheet}\nbody { --batfish-perf-budget-probe: ${probeValue}; }\n`
      );
      const result = runNode([binPath, 'build', '-c', docsSiteConfig]);
      ensureSuccess(result, 'CSS-only docs-site build');
      cssOnlyDurations.push(result.durationMs);
      const cacheReused =
        result.stdout.includes('Reused cached browser bundle') &&
        !result.stdout.includes('Bundling files for the browser') &&
        result.stdout.includes(
          'Skipped compiling static HTML; all pages reused from cache.'
        ) &&
        !result.stdout.includes('Processing files for static HTML ...');
      if (!cacheReused) {
        cssOnlyCacheReused = false;
        cssOnlyFailureDetail = `${result.stdout}\n${result.stderr}`;
      }
      const indexHtml = fs.readFileSync(
        path.join(docsSiteOutput, 'index.html'),
        'utf8'
      );
      if (!indexHtml.includes(probe)) {
        cssOnlyOutputRefreshed = false;
        cssOnlyFailureDetail = `${result.stdout}\n${result.stderr}`;
      }
    }
  } finally {
    fs.writeFileSync(docsSiteStyles, originalStylesheet);
  }
  const cssOnlyMs = median(cssOnlyDurations);
  addCheck(
    checks,
    'docs-site CSS-only incremental build',
    cssOnlyMs,
    budget.docsSite.cssOnlyIncrementalMs,
    formatMs
  );
  addCheck(
    checks,
    'CSS-only/cold ratio',
    cssOnlyMs / coldBuild.durationMs,
    budget.docsSite.maxCssOnlyRatio,
    (value) => value.toFixed(2)
  );
  if (!cssOnlyCacheReused || !cssOnlyOutputRefreshed) {
    console.error(cssOnlyFailureDetail);
  }
  checks.push({
    name: 'CSS-only bundle cache hit',
    actual: cssOnlyCacheReused ? 'yes' : 'no',
    limit: 'yes',
    passed: cssOnlyCacheReused
  });
  checks.push({
    name: 'CSS-only inline CSS refreshed',
    actual: cssOnlyOutputRefreshed ? 'yes' : 'no',
    limit: 'yes',
    passed: cssOnlyOutputRefreshed
  });

  console.log('Performance budget:');
  for (const check of checks) {
    console.log(
      `  ${check.passed ? 'PASS' : 'FAIL'} ${check.name}: ${
        check.actual
      } (budget ${check.limit})`
    );
  }
  const failures = checks.filter((check) => !check.passed);
  if (failures.length > 0) {
    throw new Error(
      `Performance budget exceeded: ${failures
        .map((failure) => failure.name)
        .join(', ')}`
    );
  }
  console.log(`All ${checks.length} performance budget checks passed.`);
}

try {
  main();
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
