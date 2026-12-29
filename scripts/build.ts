import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const babelBin = require.resolve('@babel/cli/bin/babel.js');
const tscBin = path.join(
  path.dirname(require.resolve('typescript/package.json')),
  'bin/tsc'
);

function runNode(script: string, args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [script, ...args], {
      cwd: root,
      stdio: 'inherit'
    });
    child.on('error', reject);
    child.on('exit', (code, signal) => {
      if (code === 0) resolve();
      else {
        reject(
          new Error(
            `Command failed (${
              signal || `exit ${code}`
            }): ${script} ${args.join(' ')}`
          )
        );
      }
    });
  });
}

function remove(target: string) {
  fs.rmSync(path.join(root, target), { recursive: true, force: true });
}

function compileWithBabel(src: string, out: string): Promise<void> {
  return runNode(babelBin, [
    src,
    '--config-file',
    path.join(root, 'babel.build.json'),
    '--out-dir',
    out,
    '--extensions',
    '.ts,.tsx,.js',
    '--copy-files',
    '--ignore',
    '**/*.d.ts',
    '--quiet',
    '--plugins',
    'babel-plugin-add-module-exports'
  ]);
}

function emitTypes(packageName: string): Promise<void> {
  return runNode(tscBin, ['-p', `packages/${packageName}/tsconfig.build.json`]);
}

function copyFile(source: string, target: string, mode?: number) {
  const destination = path.join(root, target);
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.copyFileSync(path.join(root, source), destination);
  if (mode !== undefined) {
    fs.chmodSync(destination, mode);
  }
}

function copyPublicModules() {
  const sourceDirectory = path.join(root, 'packages/webpack/dist/public');
  const sourceTypesDirectory = path.join(root, 'packages/webpack/src/public');
  const targetDirectory = path.join(root, 'modules');
  fs.rmSync(targetDirectory, { recursive: true, force: true });
  fs.mkdirSync(targetDirectory, { recursive: true });
  for (const entry of fs.readdirSync(sourceDirectory, {
    withFileTypes: true
  })) {
    if (!entry.isFile() || !entry.name.endsWith('.js')) continue;
    fs.copyFileSync(
      path.join(sourceDirectory, entry.name),
      path.join(targetDirectory, entry.name)
    );
  }
  for (const entry of fs.readdirSync(sourceDirectory, {
    withFileTypes: true
  })) {
    if (!entry.isFile() || !entry.name.endsWith('.d.ts')) continue;
    fs.copyFileSync(
      path.join(sourceDirectory, entry.name),
      path.join(targetDirectory, entry.name)
    );
  }
  for (const entry of fs.readdirSync(sourceTypesDirectory, {
    withFileTypes: true
  })) {
    if (!entry.isFile() || !entry.name.endsWith('.d.ts')) continue;
    const target = path.join(targetDirectory, entry.name);
    if (fs.existsSync(target)) continue;
    fs.copyFileSync(path.join(sourceTypesDirectory, entry.name), target);
  }
}

function copyTypesAmbientDeclarations() {
  copyFile(
    'packages/types/src/ambient.d.ts',
    'packages/types/dist/ambient.d.ts'
  );
  copyFile(
    'packages/types/src/public-globals.d.ts',
    'packages/types/dist/public-globals.d.ts'
  );
}

function finalizePackage(name: string) {
  if (name === 'types') {
    copyTypesAmbientDeclarations();
    const typesIndex = path.join(root, 'packages/types/dist/index.d.ts');
    const reference = '/// <reference path="./public-globals.d.ts" />\n';
    const indexContent = fs.readFileSync(typesIndex, 'utf8');
    if (!indexContent.startsWith(reference)) {
      fs.writeFileSync(typesIndex, reference + indexContent);
    }
  }
  if (name === 'webpack') {
    copyPublicModules();
  }
  if (name === 'cli') {
    copyFile('packages/cli/dist/bin-shim.js', 'bin/batfish.js', 0o755);
  }
}

function emitTypesRoot(): Promise<void> {
  // Root facade declarations only need the public re-exports.
  return runNode(tscBin, ['-p', 'tsconfig.build.json']);
}

const requested = process.argv[2];
const allPackages = ['types', 'webpack', 'core', 'cli'];
const packages = requested
  ? allPackages.filter((name) => name === requested)
  : allPackages;

if (packages.length === 0) {
  throw new Error(`Unknown package: ${requested}`);
}

async function main() {
  if (requested) {
    remove(`packages/${requested}/dist`);
    await compileWithBabel(
      `packages/${requested}/src`,
      `packages/${requested}/dist`
    );
    if (requested === 'types' || requested === 'webpack') {
      if (requested === 'types') copyTypesAmbientDeclarations();
      if (requested === 'webpack') copyPublicModules();
    }
    await emitTypes(requested);
    finalizePackage(requested);
    return;
  }

  remove('dist');
  for (const name of allPackages) {
    remove(`packages/${name}/dist`);
  }

  // Babel transpilation is independent per package and the root facade; run
  // them concurrently before declaration builds, which follow the dependency
  // graph.
  await Promise.all([
    ...allPackages.map((name) =>
      compileWithBabel(`packages/${name}/src`, `packages/${name}/dist`)
    ),
    compileWithBabel('src', 'dist')
  ]);
  copyTypesAmbientDeclarations();
  copyPublicModules();

  await emitTypes('types');
  finalizePackage('types');
  await emitTypes('webpack');
  await emitTypes('core');
  finalizePackage('webpack');
  finalizePackage('core');
  await Promise.all([emitTypes('cli'), emitTypesRoot()]);
  finalizePackage('cli');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
