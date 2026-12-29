'use strict';
import type { BatfishConfig } from '@israyyo/batfish-types';

import fs from 'fs';
import path from 'path';
import { hashStable } from '../shared/stable-hash';

const BUILD_STATE_VERSION = 'v1';
const BUILD_STATE_DIRECTORY = 'build-cache';
const MAX_SOURCE_FILES = 4000;
const MAX_OUTPUT_FILES = 20000;
const MAX_DEPENDENCIES = 10000;

interface FileStatSnapshot {
  path: string;
  mtimeMs: number;
  size: number;
}

interface OutputFileSnapshot {
  path: string;
  mtimeMs: number;
  size: number;
}

export interface BuildState {
  version: string;
  configKey: string;
  sourceSnapshot: string;
  dependencies: FileStatSnapshot[];
  outputs: OutputFileSnapshot[];
}

export interface BuildStateSaveInput {
  batfishConfig: BatfishConfig;
  projectDirectory: string;
  rawConfig: unknown;
  dependencyPaths: Iterable<string>;
}

export interface BuildStateCheckInput {
  batfishConfig: BatfishConfig;
  projectDirectory: string;
  rawConfig: unknown;
}

function getPackageVersion(): string {
  try {
    return JSON.parse(
      fs.readFileSync(path.join(__dirname, '../../package.json'), 'utf8')
    ).version;
  } catch (error) {
    return 'unknown';
  }
}

function getBuildStatePath(batfishConfig: BatfishConfig): string {
  return path.join(
    batfishConfig.temporaryDirectory,
    BUILD_STATE_DIRECTORY,
    BUILD_STATE_VERSION,
    'state.json'
  );
}

function computeConfigKey(rawConfig: unknown): string {
  return hashStable({
    version: BUILD_STATE_VERSION,
    packageVersion: getPackageVersion(),
    rawConfig
  });
}

function normalizeRelativePath(filePath: string): string {
  return filePath.split(path.sep).join('/');
}

function isUrlLike(value: string): boolean {
  return /^(?:[a-z][a-z0-9+.-]*:)?\/\//i.test(value);
}

function addPathParent(target: string[], value: unknown): void {
  if (typeof value !== 'string' || !value || isUrlLike(value)) return;
  const withoutQuery = value.split('?')[0];
  if (!withoutQuery) return;
  const globIndex = withoutQuery.search(/[*?[\]{}()!]/);
  const base =
    globIndex === -1 ? withoutQuery : withoutQuery.slice(0, globIndex);
  if (!base) return;
  const directory = globIndex === -1 ? path.dirname(base) : base;
  if (directory) target.push(directory);
}

function getSourceRoots(
  batfishConfig: BatfishConfig,
  projectDirectory: string
): string[] {
  const roots = new Set<string>([
    path.resolve(projectDirectory),
    path.resolve(batfishConfig.pagesDirectory)
  ]);
  const extraDirectories: string[] = [];
  (batfishConfig.stylesheets || []).forEach((stylesheet) => {
    if (typeof stylesheet === 'string' && !isUrlLike(stylesheet)) {
      addPathParent(extraDirectories, stylesheet);
    }
  });
  if (batfishConfig.applicationWrapperPath) {
    addPathParent(extraDirectories, batfishConfig.applicationWrapperPath);
  }
  (batfishConfig.inlineJs || []).forEach((entry) => {
    addPathParent(extraDirectories, entry.filename);
  });
  extraDirectories.forEach((directory) => {
    const resolved = path.isAbsolute(directory)
      ? path.resolve(directory)
      : path.resolve(projectDirectory, directory);
    roots.add(resolved);
  });
  const sortedRoots = Array.from(roots).sort((a, b) => a.length - b.length);
  return sortedRoots.filter(
    (root, index) =>
      !sortedRoots
        .slice(0, index)
        .some((parent) => root === parent || root.startsWith(parent + path.sep))
  );
}

async function walkSourceFiles(
  root: string,
  excludedDirectories: Set<string>,
  files: Map<string, FileStatSnapshot>
): Promise<boolean> {
  const rootResolved = path.resolve(root);
  if (excludedDirectories.has(rootResolved)) return true;
  let stat: fs.Stats;
  try {
    stat = await fs.promises.stat(rootResolved);
  } catch (error) {
    return true;
  }
  if (stat.isFile()) {
    if (!files.has(rootResolved)) {
      if (files.size >= MAX_SOURCE_FILES) return false;
      files.set(rootResolved, {
        path: rootResolved,
        mtimeMs: stat.mtimeMs,
        size: stat.size
      });
    }
    return true;
  }
  if (!stat.isDirectory()) return true;

  let entries: fs.Dirent[];
  try {
    entries = await fs.promises.readdir(rootResolved, { withFileTypes: true });
  } catch (error) {
    return true;
  }
  entries.sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue;
    const entryPath = path.join(rootResolved, entry.name);
    const entryResolved = path.resolve(entryPath);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules') continue;
      if (excludedDirectories.has(entryResolved)) continue;
      const fullyWalked = await walkSourceFiles(
        entryResolved,
        excludedDirectories,
        files
      );
      if (!fullyWalked) return false;
    } else if (entry.isFile()) {
      if (excludedDirectories.has(entryResolved)) continue;
      if (files.size >= MAX_SOURCE_FILES) return false;
      try {
        const fileStat = await fs.promises.stat(entryResolved);
        files.set(entryResolved, {
          path: entryResolved,
          mtimeMs: fileStat.mtimeMs,
          size: fileStat.size
        });
      } catch (error) {
        // Files that disappear during the scan simply trigger a mismatch.
        return false;
      }
    }
  }
  return true;
}

async function computeSourceSnapshot(
  batfishConfig: BatfishConfig,
  projectDirectory: string
): Promise<string | undefined> {
  const excludedDirectories = new Set<string>([
    path.resolve(batfishConfig.outputDirectory),
    path.resolve(batfishConfig.temporaryDirectory)
  ]);
  const files = new Map<string, FileStatSnapshot>();
  const roots = getSourceRoots(batfishConfig, projectDirectory);
  for (const root of roots) {
    const walked = await walkSourceFiles(root, excludedDirectories, files);
    if (!walked) return undefined;
  }
  const sorted = Array.from(files.values()).sort((a, b) =>
    a.path.localeCompare(b.path)
  );
  return hashStable(sorted);
}

async function collectOutputFiles(
  outputDirectory: string
): Promise<OutputFileSnapshot[] | undefined> {
  const files: OutputFileSnapshot[] = [];
  const root = path.resolve(outputDirectory);
  const walk = async (directory: string): Promise<boolean> => {
    let entries: fs.Dirent[];
    try {
      entries = await fs.promises.readdir(directory, { withFileTypes: true });
    } catch (error) {
      return false;
    }
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      const entryPath = path.join(directory, entry.name);
      if (entry.isDirectory()) {
        const walked = await walk(entryPath);
        if (!walked) return false;
      } else if (entry.isFile()) {
        if (files.length >= MAX_OUTPUT_FILES) return false;
        try {
          const stat = await fs.promises.stat(entryPath);
          files.push({
            path: normalizeRelativePath(path.relative(root, entryPath)),
            mtimeMs: stat.mtimeMs,
            size: stat.size
          });
        } catch (error) {
          return false;
        }
      }
    }
    return true;
  };
  const success = await walk(root);
  if (!success) return undefined;
  files.sort((a, b) => a.path.localeCompare(b.path));
  return files;
}

function mtimeMatches(a: number, b: number): boolean {
  return Math.abs(a - b) < 1;
}

function outputsMatch(
  current: OutputFileSnapshot[],
  saved: OutputFileSnapshot[]
): boolean {
  if (!Array.isArray(saved) || current.length !== saved.length) return false;
  for (let i = 0; i < current.length; i++) {
    const currentFile = current[i];
    const savedFile = saved[i];
    if (
      !savedFile ||
      currentFile.path !== savedFile.path ||
      currentFile.size !== savedFile.size ||
      !mtimeMatches(currentFile.mtimeMs, savedFile.mtimeMs)
    ) {
      return false;
    }
  }
  return true;
}

async function dependenciesMatch(saved: FileStatSnapshot[]): Promise<boolean> {
  if (!Array.isArray(saved)) return false;
  for (const dependency of saved) {
    try {
      const stat = await fs.promises.stat(dependency.path);
      if (
        stat.size !== dependency.size ||
        !mtimeMatches(stat.mtimeMs, dependency.mtimeMs)
      ) {
        return false;
      }
    } catch (error) {
      return false;
    }
  }
  return true;
}

async function loadBuildState(
  batfishConfig: BatfishConfig
): Promise<BuildState | null> {
  try {
    const raw = await fs.promises.readFile(
      getBuildStatePath(batfishConfig),
      'utf8'
    );
    const parsed = JSON.parse(raw);
    if (
      !parsed ||
      parsed.version !== BUILD_STATE_VERSION ||
      typeof parsed.configKey !== 'string' ||
      typeof parsed.sourceSnapshot !== 'string' ||
      !Array.isArray(parsed.dependencies) ||
      !Array.isArray(parsed.outputs)
    ) {
      return null;
    }
    return parsed as BuildState;
  } catch (error) {
    return null;
  }
}

export async function isBuildUpToDate(
  input: BuildStateCheckInput
): Promise<boolean> {
  const { batfishConfig, projectDirectory, rawConfig } = input;
  if (!batfishConfig.incremental) return false;
  const state = await loadBuildState(batfishConfig);
  if (!state) return false;
  if (state.configKey !== computeConfigKey(rawConfig)) return false;
  const sourceSnapshot = await computeSourceSnapshot(
    batfishConfig,
    projectDirectory
  );
  if (!sourceSnapshot || sourceSnapshot !== state.sourceSnapshot) {
    return false;
  }
  if (!(await dependenciesMatch(state.dependencies))) return false;
  const outputs = await collectOutputFiles(batfishConfig.outputDirectory);
  if (!outputs || !outputsMatch(outputs, state.outputs)) return false;
  return true;
}

export async function saveBuildState(
  input: BuildStateSaveInput
): Promise<void> {
  const { batfishConfig, projectDirectory, rawConfig, dependencyPaths } = input;
  if (!batfishConfig.incremental) return;
  try {
    const sourceSnapshot = await computeSourceSnapshot(
      batfishConfig,
      projectDirectory
    );
    if (!sourceSnapshot) return;
    const outputs = await collectOutputFiles(batfishConfig.outputDirectory);
    if (!outputs) return;

    const excludedDirectories = [
      path.resolve(batfishConfig.outputDirectory),
      path.resolve(batfishConfig.temporaryDirectory)
    ];
    const dependencyList = Array.from(new Set(dependencyPaths))
      .filter((dependencyPath) => {
        const resolved = path.resolve(dependencyPath);
        return !excludedDirectories.some(
          (directory) =>
            resolved === directory || resolved.startsWith(directory + path.sep)
        );
      })
      .sort();
    if (dependencyList.length > MAX_DEPENDENCIES) return;
    const dependencies: FileStatSnapshot[] = [];
    for (const dependencyPath of dependencyList) {
      try {
        const stat = await fs.promises.stat(dependencyPath);
        dependencies.push({
          path: dependencyPath,
          mtimeMs: stat.mtimeMs,
          size: stat.size
        });
      } catch (error) {
        // Temporary/generated inputs can disappear during cleanup; omit them
        // from the snapshot instead of invalidating every future check.
      }
    }
    const state: BuildState = {
      version: BUILD_STATE_VERSION,
      configKey: computeConfigKey(rawConfig),
      sourceSnapshot,
      dependencies,
      outputs
    };
    const statePath = getBuildStatePath(batfishConfig);
    await fs.promises.mkdir(path.dirname(statePath), { recursive: true });
    const temporaryPath = `${statePath}.${process.pid}.tmp`;
    await fs.promises.writeFile(temporaryPath, JSON.stringify(state));
    await fs.promises.rename(temporaryPath, statePath);
  } catch (error) {
    // Build caching must never turn a successful build into a failure.
  }
}
