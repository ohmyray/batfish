import path from 'node:path';
import { createRequire } from 'node:module';
import type {
  BatfishConfig,
  BatfishFrameworkContract
} from '@israyyo/batfish-types';

const require = createRequire(import.meta.url);

const VUE_LOADER_HINT =
  'Batfish Vue support requires `vue-loader` and `@vue/compiler-sfc`. Install them with `npm install -D vue-loader @vue/compiler-sfc` and install `vue` plus `@vue/server-renderer` in your project.';
const VUE_STYLE_HINT =
  'Batfish Vue SFC style support requires `vue-style-loader` and `css-loader`. Install them with `npm install -D vue-style-loader css-loader`.';
const VUE_JSX_HINT =
  'Batfish Vue JSX/TSX support requires `@vue/babel-plugin-jsx`. Install it with `npm install -D @vue/babel-plugin-jsx`.';
const VUE_MARKDOWN_HINT =
  'Batfish Vue Markdown pages require `markdown-it`. Install it with `npm install -D markdown-it`.';
const REACT_COMPILER_HINT =
  'Install React compiler dependencies with `npm install -D @babel/preset-react @babel/plugin-transform-react-jsx-self @babel/plugin-transform-react-jsx-source babel-plugin-transform-react-remove-prop-types @mapbox/babel-plugin-transform-jsxtreme-markdown @mapbox/jsxtreme-markdown-loader`.';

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

  function resolveDependency(name: string, installHint: string): string {
    const cached = resolved.get(name);
    if (cached) return cached;
    let value: string | undefined;
    try {
      value = resolve(name, searchPaths);
    } catch {
      value = undefined;
    }
    if (!value) {
      throw new Error(`Missing optional dependency "${name}". ${installHint}`);
    }
    resolved.set(name, value);
    return value;
  }

  const compiler: BatfishFrameworkContract = {
    framework,
    isVueFramework,
    usesVueCompiler,
    resolveVueLoader() {
      return resolveDependency('vue-loader', VUE_LOADER_HINT);
    },
    loadVueLoaderPlugin() {
      const vueLoaderPath = compiler.resolveVueLoader();
      const vueLoaderModule = load(vueLoaderPath);
      const plugin =
        vueLoaderModule.VueLoaderPlugin ||
        (vueLoaderModule.default && vueLoaderModule.default.VueLoaderPlugin);
      if (typeof plugin !== 'function') {
        throw new Error('Could not load VueLoaderPlugin from vue-loader.');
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
