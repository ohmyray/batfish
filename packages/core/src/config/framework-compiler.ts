import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import type {
  BatfishConfig,
  BatfishFrameworkContract
} from '@israyyo/batfish-types';

const require = createRequire(import.meta.url);

const VUE_LOADER_HINT =
  'Batfish Vue support requires `rspack-vue-loader` (or `vue-loader`) and `@vue/compiler-sfc`. Install them with `npm install -D rspack-vue-loader @vue/compiler-sfc` and install `vue` plus `@vue/server-renderer` in your project.';
const VUE_STYLE_HINT =
  'Batfish Vue SFC style support requires `vue-style-loader` and `css-loader`. Install them with `npm install -D vue-style-loader css-loader`.';
const VUE_JSX_HINT =
  'Batfish Vue JSX/TSX support requires `@vue/babel-plugin-jsx`. Install it with `npm install -D @vue/babel-plugin-jsx`.';
const VUE_MARKDOWN_HINT =
  'Batfish Vue Markdown pages require `markdown-it`. Install it with `npm install -D markdown-it`.';
const REACT_COMPILER_HINT =
  'Install React compiler dependencies with `npm install -D @babel/preset-react @babel/plugin-transform-react-jsx-self @babel/plugin-transform-react-jsx-source babel-plugin-transform-react-remove-prop-types @mapbox/babel-plugin-transform-jsxtreme-markdown @mapbox/jsxtreme-markdown-loader`.';
const REACT_REFRESH_HINT =
  'React Fast Refresh requires `@rspack/plugin-react-refresh` and `react-refresh`. Install them with `npm install -D @rspack/plugin-react-refresh react-refresh`.';

const VUE_COMPILER_PACKAGES = [
  '@vue/babel-plugin-jsx',
  '@vue/compiler-sfc',
  '@vue/server-renderer',
  'css-loader',
  'markdown-it',
  'rspack-vue-loader',
  'vue-loader',
  'vue-style-loader'
];
const REACT_COMPILER_PACKAGES = [
  '@babel/plugin-transform-react-jsx-self',
  '@babel/plugin-transform-react-jsx-source',
  '@babel/preset-react',
  '@mapbox/babel-plugin-transform-jsxtreme-markdown',
  '@mapbox/jsxtreme-markdown-loader',
  'babel-plugin-transform-react-remove-prop-types'
];
const REACT_REFRESH_PACKAGES = [
  '@rspack/plugin-react-refresh',
  'react-refresh'
];

export interface FrameworkCompilerOptions {
  /** Override dependency resolution, primarily for tests. */
  resolve?: (name: string, searchPaths: string[]) => string;
  /** Override module loading, primarily for tests. */
  load?: (resolvedPath: string) => any;
  /** Additional directories to search before project defaults. */
  searchPaths?: string[];
}

function defaultResolve(name: string, searchPaths: string[]): string {
  try {
    return require.resolve(name, { paths: searchPaths });
  } catch {
    return require.resolve(name);
  }
}

function findNearestPackageJson(filePath: string): string | undefined {
  let directory = path.dirname(filePath);
  while (path.basename(directory) !== 'node_modules') {
    const candidate = path.join(directory, 'package.json');
    if (fs.existsSync(candidate)) return candidate;
    const parent = path.dirname(directory);
    if (parent === directory) return undefined;
    directory = parent;
  }
  return undefined;
}

export function getFrameworkCompilerFingerprint(
  batfishConfig: BatfishConfig
): string {
  return createFrameworkCompiler(batfishConfig).getCacheFingerprint();
}

function getNodeModulesDirectoryFromFile(filePath: string): string {
  let directory = path.dirname(filePath);
  while (
    path.basename(directory) !== 'node_modules' &&
    path.dirname(directory) !== directory
  ) {
    directory = path.dirname(directory);
  }
  return path.basename(directory) === 'node_modules'
    ? directory
    : path.dirname(filePath);
}

export function createFrameworkCompiler(
  batfishConfig: BatfishConfig,
  options: FrameworkCompilerOptions = {}
): BatfishFrameworkContract {
  const framework = batfishConfig.framework === 'vue' ? 'vue' : 'react';
  const isVueFramework = framework === 'vue';
  const usesVueCompiler = isVueFramework || Boolean(batfishConfig.vue?.islands);
  const searchPaths = Array.from(
    new Set(
      [
        ...(options.searchPaths || []),
        batfishConfig.srcDir,
        batfishConfig.outDir,
        process.cwd()
      ]
        .filter(Boolean)
        .map((directory) => path.resolve(directory as string))
    )
  );
  const resolve = options.resolve || defaultResolve;
  const load =
    options.load || ((resolvedPath: string) => require(resolvedPath));
  const resolved = new Map<string, string>();
  let cacheFingerprint: string | undefined;
  let refreshSupport:
    | {
        supported: boolean;
        pluginPath?: string;
        babelPluginPath?: string;
      }
    | undefined;

  function resolveOptional(name: string): string | undefined {
    try {
      return resolve(name, searchPaths);
    } catch {
      return undefined;
    }
  }

  function resolveDependency(name: string, installHint: string): string {
    const cached = resolved.get(name);
    if (cached) return cached;
    const value = resolveOptional(name);
    if (!value) {
      throw new Error(`Missing optional dependency "${name}". ${installHint}`);
    }
    resolved.set(name, value);
    return value;
  }

  function usesFastRefreshReactVersion(): boolean {
    let packageJsonPath: string | undefined = resolveOptional(
      'react-dom/package.json'
    );
    if (!packageJsonPath) {
      const reactDomEntry = resolveOptional('react-dom');
      if (reactDomEntry)
        packageJsonPath = findNearestPackageJson(reactDomEntry);
    }
    if (!packageJsonPath) return false;
    try {
      const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
      const match = /^(\d+)\.(\d+)/.exec(String(packageJson.version || ''));
      if (!match) return false;
      const major = Number(match[1]);
      const minor = Number(match[2]);
      return major > 16 || (major === 16 && minor >= 9);
    } catch {
      return false;
    }
  }

  function getReactRefreshSupport() {
    if (isVueFramework) return { supported: false };
    if (refreshSupport) return refreshSupport;
    if (!usesFastRefreshReactVersion()) {
      refreshSupport = { supported: false };
      return refreshSupport;
    }
    const pluginPath = resolveOptional('@rspack/plugin-react-refresh');
    const runtimePath = resolveOptional('react-refresh/runtime');
    if (!pluginPath || !runtimePath) {
      refreshSupport = { supported: false };
      return refreshSupport;
    }
    refreshSupport = {
      supported: true,
      pluginPath,
      babelPluginPath: resolveOptional('react-refresh/babel')
    };
    return refreshSupport;
  }

  const compiler: BatfishFrameworkContract = {
    framework,
    isVueFramework,
    usesVueCompiler,
    resolveVueLoader() {
      const cached = resolved.get('vue-loader');
      if (cached) return cached;
      const value =
        resolveOptional('rspack-vue-loader') || resolveOptional('vue-loader');
      if (!value) {
        throw new Error(
          `Missing optional dependency "rspack-vue-loader". ${VUE_LOADER_HINT}`
        );
      }
      resolved.set('vue-loader', value);
      return value;
    },
    loadVueLoaderPlugin() {
      const vueLoaderPath = compiler.resolveVueLoader();
      const vueLoaderModule = load(vueLoaderPath);
      const plugin =
        vueLoaderModule.VueLoaderPlugin ||
        (vueLoaderModule.default && vueLoaderModule.default.VueLoaderPlugin);
      if (typeof plugin !== 'function') {
        throw new Error('Could not load VueLoaderPlugin from the Vue loader.');
      }
      return plugin;
    },
    resolveVueStyleLoader() {
      return resolveDependency('vue-style-loader', VUE_STYLE_HINT);
    },
    resolveCssLoader() {
      return resolveDependency('css-loader', VUE_STYLE_HINT);
    },
    resolveVueBabelJsxPlugin() {
      return resolveDependency('@vue/babel-plugin-jsx', VUE_JSX_HINT);
    },
    resolveVueMarkdownIt() {
      return resolveDependency('markdown-it', VUE_MARKDOWN_HINT);
    },
    resolveReactBabelPreset() {
      return resolveDependency('@babel/preset-react', REACT_COMPILER_HINT);
    },
    resolveReactJsxSourcePlugin() {
      return resolveDependency(
        '@babel/plugin-transform-react-jsx-source',
        REACT_COMPILER_HINT
      );
    },
    resolveReactJsxSelfPlugin() {
      return resolveDependency(
        '@babel/plugin-transform-react-jsx-self',
        REACT_COMPILER_HINT
      );
    },
    resolveReactPropTypesPlugin() {
      return resolveDependency(
        'babel-plugin-transform-react-remove-prop-types',
        REACT_COMPILER_HINT
      );
    },
    resolveJsxtremeBabelPlugin() {
      return resolveDependency(
        '@mapbox/babel-plugin-transform-jsxtreme-markdown',
        REACT_COMPILER_HINT
      );
    },
    resolveJsxtremeMarkdownLoader() {
      return resolveDependency(
        '@mapbox/jsxtreme-markdown-loader',
        REACT_COMPILER_HINT
      );
    },
    supportsReactRefresh() {
      return getReactRefreshSupport().supported;
    },
    resolveReactRefreshPlugin() {
      const support = getReactRefreshSupport();
      if (!support.supported || !support.pluginPath) {
        throw new Error(
          `Missing optional dependency "@rspack/plugin-react-refresh". ${REACT_REFRESH_HINT}`
        );
      }
      return support.pluginPath;
    },
    resolveReactRefreshBabelPlugin() {
      const support = getReactRefreshSupport();
      if (!support.supported || !support.babelPluginPath) {
        throw new Error(
          `Missing optional dependency "react-refresh/babel". ${REACT_REFRESH_HINT}`
        );
      }
      return support.babelPluginPath;
    },
    getCacheFingerprint() {
      if (cacheFingerprint) return cacheFingerprint;
      const dependencyNames = Array.from(
        new Set([
          ...(isVueFramework
            ? []
            : [...REACT_COMPILER_PACKAGES, ...REACT_REFRESH_PACKAGES]),
          ...(usesVueCompiler ? VUE_COMPILER_PACKAGES : [])
        ])
      ).sort();
      const hash = crypto.createHash('sha256');
      hash.update('batfish-framework-compiler-v1');
      for (const name of dependencyNames) {
        hash.update(`\0${name}\0`);
        let resolvedPath: string | undefined;
        try {
          resolvedPath = resolve(name, searchPaths);
        } catch {
          resolvedPath = undefined;
        }
        if (!resolvedPath) {
          hash.update('missing');
          continue;
        }
        hash.update(resolvedPath);
        const packageJsonPath = findNearestPackageJson(resolvedPath);
        if (packageJsonPath) {
          try {
            hash.update(fs.readFileSync(packageJsonPath));
          } catch {
            hash.update('package-json-unreadable');
          }
        }
        try {
          hash.update(fs.readFileSync(resolvedPath));
        } catch {
          hash.update('entry-unreadable');
        }
      }
      cacheFingerprint = hash.digest('hex');
      return cacheFingerprint;
    },
    getLoaderSearchDirectories() {
      const loaderFiles = [
        require.resolve('babel-loader'),
        ...(isVueFramework ? [] : [compiler.resolveJsxtremeMarkdownLoader()]),
        require.resolve('file-loader'),
        require.resolve('ignore-loader')
      ];
      return Array.from(
        new Set(loaderFiles.map(getNodeModulesDirectoryFromFile))
      ).concat('node_modules');
    }
  };

  return compiler;
}
