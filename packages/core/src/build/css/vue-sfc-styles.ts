import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import type { BatfishConfig } from '@israyyo/batfish-types';
import { createFrameworkCompiler } from '../../config/framework-compiler';
import { slash } from '../../shared/utils/normalize-path';

export interface VueSfcStylesheet {
  /** Label used in source maps and error messages. */
  locator: string;
  /** File used to resolve relative url() references. */
  from: string;
  css: string;
}

function usesVueCompiler(config: BatfishConfig): boolean {
  return config.framework === 'vue' || Boolean(config.vue?.islands);
}

/**
 * Vue SFC styles are extracted into the site stylesheet for production builds
 * so server-rendered markup is styled before JavaScript loads and without
 * JavaScript. Development keeps vue-style-loader and refreshes through the dev server.
 */
export function extractsVueSfcStyles(config: BatfishConfig): boolean {
  return Boolean(config.production) && usesVueCompiler(config);
}

function isInsideDirectory(parent: string, child: string): boolean {
  const relative = path.relative(parent, child);
  return (
    relative !== '' &&
    !relative.startsWith(`..${path.sep}`) &&
    relative !== '..' &&
    !path.isAbsolute(relative)
  );
}

function collectVueFiles(
  directory: string,
  files: string[],
  roots: string[],
  excludedDirectories: string[]
) {
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(directory, { withFileTypes: true });
  } catch (error) {
    return;
  }
  entries.sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    if (
      entry.name === 'node_modules' ||
      entry.name === '.git' ||
      entry.name === '.cache' ||
      entry.name.startsWith('.')
    ) {
      continue;
    }
    const entryPath = path.join(directory, entry.name);
    const resolvedEntryPath = path.resolve(entryPath);
    if (
      roots.some((root: string) => entryPath === root) ||
      excludedDirectories.includes(resolvedEntryPath)
    ) {
      continue;
    }
    if (entry.isDirectory()) {
      collectVueFiles(entryPath, files, roots, excludedDirectories);
    } else if (entry.isFile() && entry.name.endsWith('.vue')) {
      files.push(entryPath);
    }
  }
}

function getVueFileRoots(config: BatfishConfig): string[] {
  if (!config.srcDir) return [];
  const roots = new Set<string>([path.resolve(config.srcDir)]);
  const cwd = path.resolve(process.cwd());
  if (isInsideDirectory(cwd, config.srcDir)) {
    roots.add(cwd);
  } else if (
    cwd !== path.resolve(config.srcDir) &&
    path.dirname(path.resolve(config.srcDir)) !== path.resolve(config.srcDir)
  ) {
    roots.add(path.dirname(path.resolve(config.srcDir)));
  }
  const excludedDirectories = [config.outDir, config.cacheDir]
    .filter(Boolean)
    .map((directory) => path.resolve(directory as string));
  return Array.from(roots).filter(
    (root) => !excludedDirectories.includes(path.resolve(root))
  );
}

function listVueFiles(config: BatfishConfig): string[] {
  const roots = getVueFileRoots(config);
  const excludedDirectories = [config.outDir, config.cacheDir]
    .filter(Boolean)
    .map((directory) => path.resolve(directory as string));
  const files: string[] = [];
  for (const root of roots) {
    collectVueFiles(root, files, roots, excludedDirectories);
  }
  return Array.from(new Set(files)).sort();
}

function loadProjectModule(config: BatfishConfig, name: string): any {
  const framework = createFrameworkCompiler(config);
  const vueLoaderPath = framework.resolveVueLoader();
  const vueLoaderRequire = createRequire(vueLoaderPath);
  try {
    return vueLoaderRequire(name);
  } catch (error) {
    const projectRequire = createRequire(
      path.join(config.srcDir || process.cwd(), 'package.json')
    );
    try {
      return projectRequire(name);
    } catch (projectError) {
      const fallbackRequire = createRequire(import.meta.url);
      return fallbackRequire(name);
    }
  }
}

function getPackageNameFromFile(filePath: string): string | undefined {
  let directory = path.dirname(filePath);
  while (true) {
    const packageJsonPath = path.join(directory, 'package.json');
    if (fs.existsSync(packageJsonPath)) {
      try {
        const packageJson = JSON.parse(
          fs.readFileSync(packageJsonPath, 'utf8')
        );
        return typeof packageJson.name === 'string'
          ? packageJson.name
          : undefined;
      } catch (error) {
        return undefined;
      }
    }
    const parent = path.dirname(directory);
    if (parent === directory) return undefined;
    directory = parent;
  }
}

function createVueScopeIdHasher(
  config: BatfishConfig
): (value: string) => string {
  const framework = createFrameworkCompiler(config);
  const vueLoaderPath = framework.resolveVueLoader();
  if (getPackageNameFromFile(vueLoaderPath) === 'rspack-vue-loader') {
    // Match rspack-vue-loader's id generation in `rspack-vue-loader/dist/index.js`.
    return (value: string) =>
      crypto.createHash('sha256').update(value).digest('hex').substring(0, 8);
  }
  // Match vue-loader's id generation in `vue-loader/dist/index.js`.
  const hashSum = loadProjectModule(config, 'hash-sum');
  if (typeof hashSum !== 'function') {
    throw new Error('Could not load hash-sum for Vue SFC style extraction.');
  }
  return hashSum;
}

function getVueFileScopeId(
  config: BatfishConfig,
  filename: string,
  source: string,
  hash: (value: string) => string
): string {
  const rawShortFilePath = path
    .relative(process.cwd(), filename)
    .replace(/^(\.\.[/\\])+/, '');
  const shortFilePath = slash(rawShortFilePath);
  return hash(
    config.production
      ? `${shortFilePath}\n${source.replace(/\r\n/g, '\n')}`
      : shortFilePath
  );
}

export function hasVueSfcStylesheets(config: BatfishConfig): boolean {
  if (!extractsVueSfcStyles(config)) return false;
  return listVueFiles(config).some((filename) => {
    try {
      const source = fs.readFileSync(filename, 'utf8');
      return /<style(?:\s|>)/i.test(source);
    } catch (error) {
      return false;
    }
  });
}

/**
 * Compile Vue SFC <style> blocks using the same scope id and transformation
 * as the active Vue loader (rspack-vue-loader or legacy vue-loader) so extracted
 * CSS matches the rendered `data-v-*` attributes.
 */
export function collectVueSfcStylesheets(
  config: BatfishConfig
): VueSfcStylesheet[] {
  if (!extractsVueSfcStyles(config)) return [];
  const vueFiles = listVueFiles(config);
  if (vueFiles.length === 0) return [];
  const compilerSfc = loadProjectModule(config, '@vue/compiler-sfc');
  const scopeIdHash = createVueScopeIdHasher(config);
  const stylesheets: VueSfcStylesheet[] = [];
  for (const filename of vueFiles) {
    const source = fs.readFileSync(filename, 'utf8');
    if (!/<style(?:\s|>)/i.test(source)) continue;
    const { descriptor, errors } = compilerSfc.parse(source, { filename });
    if (errors && errors.length > 0) {
      const first: any = errors[0];
      throw new Error(
        `Could not parse Vue component ${filename}: ${first?.message || first}`
      );
    }
    if (!descriptor.styles || descriptor.styles.length === 0) continue;
    const scopeId = `data-v-${getVueFileScopeId(
      config,
      filename,
      source,
      scopeIdHash
    )}`;
    descriptor.styles.forEach((style: any, index: number) => {
      if (style.module) return;
      if (style.lang && style.lang !== 'css') return;
      let styleSource = style.content;
      let styleFilename = filename;
      if (style.src) {
        styleFilename = path.resolve(path.dirname(filename), style.src);
        styleSource = fs.readFileSync(styleFilename, 'utf8');
      }
      if (!styleSource || !styleSource.trim()) return;
      const result = compilerSfc.compileStyle({
        source: styleSource,
        filename: styleFilename,
        id: scopeId,
        scoped: Boolean(style.scoped),
        trim: true,
        isProd: Boolean(config.production)
      });
      if (result.errors && result.errors.length > 0) {
        const first = result.errors[0] as any;
        throw new Error(
          `Could not compile style block ${index} in ${filename}: ${
            first?.message || first
          }`
        );
      }
      if (!result.code || !result.code.trim()) return;
      stylesheets.push({
        locator: `${filename}?vue&type=style&index=${index}`,
        from: styleFilename,
        css: result.code
      });
    });
  }
  return stylesheets;
}
