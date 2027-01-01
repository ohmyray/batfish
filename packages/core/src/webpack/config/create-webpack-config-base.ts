import fs from 'fs';
import path from 'path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import writeContextModule from '../../build/pages/write-context-module';
import joinUrlParts from '../../shared/utils/join-url-parts';
import constants from '../../shared/constants';
import { cloneDeep, escapeRegExp } from '../../shared/utils/helpers';
import getPostcssPlugins from '../../config/postcss/get-postcss-plugins';
import createBabelConfig from '../../config/create-babel-config';
import getEnvBrowserslist from '../../config/get-env-browserslist';
import { getWebpackPersistentCacheFingerprint } from '../cache/persistent-cache-fingerprint';
import { webpackRuntimePaths } from '@israyyo/batfish-webpack';
import { BatfishTarget } from '@israyyo/batfish-types';
import type {
  BatfishConfig,
  BatfishContentContract,
  BatfishOptions
} from '@israyyo/batfish-types';

const require = createRequire(import.meta.url);
const currentFilePath = fileURLToPath(import.meta.url);
const currentDirectory = path.dirname(currentFilePath);

// Tie the persistent cache to the package version so upgrading Batfish never
// reuses a cache created by an older release.
const packageVersion: string = JSON.parse(
  fs.readFileSync(path.join(currentDirectory, '../../../package.json'), 'utf8')
).version;

function getLoaderNodeModulesDirectory(loaderName: string): string {
  let directory = path.dirname(require.resolve(loaderName));
  while (
    path.basename(directory) !== 'node_modules' &&
    path.dirname(directory) !== directory
  ) {
    directory = path.dirname(directory);
  }
  return directory;
}

const loaderSearchDirectories = Array.from(
  new Set(
    [
      'babel-loader',
      '@mapbox/jsxtreme-markdown-loader',
      'file-loader',
      'ignore-loader'
    ].map(getLoaderNodeModulesDirectory)
  )
).concat('node_modules');

function resolveVueLoader(batfishConfig: BatfishConfig): string {
  const searchPaths = [batfishConfig.srcDir, process.cwd()];
  try {
    return require.resolve('vue-loader', { paths: searchPaths });
  } catch (error) {
    throw new Error(
      'Batfish Vue support requires `vue-loader` and `@vue/compiler-sfc`. Install them with `npm install -D vue-loader @vue/compiler-sfc` and install `vue` plus `@vue/server-renderer` in your project.'
    );
  }
}

function hasVueCompiler(batfishConfig: BatfishConfig): boolean {
  return (
    batfishConfig.framework === 'vue' || Boolean(batfishConfig.vue?.islands)
  );
}

function loadVueLoaderPlugin(vueLoaderPath: string): any {
  const vueLoaderModule = require(vueLoaderPath);
  const plugin =
    vueLoaderModule.VueLoaderPlugin ||
    (vueLoaderModule.default && vueLoaderModule.default.VueLoaderPlugin);
  if (typeof plugin !== 'function') {
    throw new Error('Could not load VueLoaderPlugin from vue-loader.');
  }
  return plugin;
}

// Cache per configuration identity so client and static targets don't share Babel settings.
const cachedConfigs = new Map<string, Promise<any>>();
const contextModulePromises = new Map<string, Promise<any>>();

function getContextModule(
  batfishConfig: BatfishConfig,
  content?: BatfishContentContract
) {
  if (content) {
    return content.writeContextModule(batfishConfig);
  }
  const key = [
    batfishConfig.srcDir,
    batfishConfig.outDir,
    batfishConfig.cacheDir,
    batfishConfig.base || '',
    batfishConfig.origin || '',
    batfishConfig.framework || 'react',
    String(Boolean(batfishConfig.vue?.islands))
  ].join('|');
  let promise = contextModulePromises.get(key);
  if (!promise) {
    promise = writeContextModule(batfishConfig).catch((error: any) => {
      contextModulePromises.delete(key);
      throw error;
    });
    contextModulePromises.set(key, promise);
  }
  return promise;
}

// Create the base Webpack configuration, shared by both client and static builds.
function createWebpackConfigBase(
  batfishConfig: BatfishConfig,
  options: BatfishOptions = {},
  content?: BatfishContentContract
) {
  const cacheKey = [
    batfishConfig.srcDir,
    batfishConfig.outDir,
    batfishConfig.cacheDir,
    String(batfishConfig.production),
    batfishConfig.framework || 'react',
    String(Boolean(batfishConfig.vue?.islands)),
    options.target || ''
  ].join('|');
  const cached = cachedConfigs.get(cacheKey);
  if (cached) return cached;

  const configPromise = getContextModule(batfishConfig, content)
    .then((batfishContextPath: any) => {
      const vueFramework = batfishConfig.framework === 'vue';
      const usesVueCompiler = hasVueCompiler(batfishConfig);
      let vueLoaderPath: string | undefined;
      let VueLoaderPlugin: any;
      if (usesVueCompiler) {
        vueLoaderPath = resolveVueLoader(batfishConfig);
        VueLoaderPlugin = loadVueLoaderPlugin(vueLoaderPath);
      }

      const jsxtremeMarkdownOptions = cloneDeep(batfishConfig.markdown);
      // Rspack treats Windows drive prefixes in generated import strings as URI schemes.
      if (typeof jsxtremeMarkdownOptions.wrapper === 'string') {
        jsxtremeMarkdownOptions.wrapper =
          jsxtremeMarkdownOptions.wrapper.replace(/\\/g, '/');
      }
      if (
        typeof jsxtremeMarkdownOptions.getWrapper === 'function' &&
        !vueFramework
      ) {
        const getWrapper = jsxtremeMarkdownOptions.getWrapper;
        jsxtremeMarkdownOptions.getWrapper = (resource: any) => {
          const wrapper = getWrapper(resource);
          return typeof wrapper === 'string'
            ? wrapper.replace(/\\/g, '/')
            : wrapper;
        };
      }
      const prependJs = [...(jsxtremeMarkdownOptions.prependJs || [])];
      prependJs.push(
        `import { prefixUrl, prefixUrlAbsolute } from '@israyyo/batfish/modules/prefix-url';`
      );
      prependJs.push(
        `import { routeTo, routeToPrefixed } from '@israyyo/batfish/modules/route-to';`
      );
      jsxtremeMarkdownOptions.prependJs = prependJs;
      if (jsxtremeMarkdownOptions.headings === undefined) {
        jsxtremeMarkdownOptions.headings = true;
      }
      // babel-loader runs after jsxtreme-markdown-loader, so the loader's own
      // Babel precompile pass would only duplicate work with different targets.
      if (jsxtremeMarkdownOptions.precompile === undefined) {
        jsxtremeMarkdownOptions.precompile = false;
      }
      const vueMarkdownOptions = {
        wrapper:
          typeof batfishConfig.markdown.wrapper === 'string'
            ? batfishConfig.markdown.wrapper.replace(/\\/g, '/')
            : undefined,
        headings: batfishConfig.markdown.headings !== false
      };

      const fileLoaderTest = new RegExp(
        `\\.(${batfishConfig.assetsInclude.join('|')})$`
      );

      // Configs
      const babelConfig = createBabelConfig(batfishConfig, {
        target: options.target
      });
      const babelLoaderConfig = {
        loader: 'babel-loader',
        options: {
          cacheDirectory: true,
          presets: babelConfig.presets,
          plugins: babelConfig.plugins,
          babelrc: false,
          compact: true
        }
      };
      const hasCustomBabelConfig =
        batfishConfig.babel.plugins.length > 0 ||
        batfishConfig.babel.presets.length > 0 ||
        Object.keys(batfishConfig.babel.presetEnv || {}).length > 0;
      const envBrowserslist = getEnvBrowserslist(
        batfishConfig.browsers,
        batfishConfig.devBrowsers,
        batfishConfig.production
      );
      const swcTargets =
        options.target === BatfishTarget.Node
          ? `node ${process.versions.node.split('.')[0]}`
          : Array.isArray(envBrowserslist)
          ? envBrowserslist.join(', ')
          : envBrowserslist;
      const swcReactTransform = {
        runtime: 'classic',
        development: !batfishConfig.production
      };
      const markdownUsesMdTag = (jsxtremeMarkdownOptions.prependJs || []).some(
        (line: any) =>
          typeof line === 'string' &&
          line.includes('@israyyo/batfish/modules/md')
      );
      // Markdown output is plain JSX, so SWC can transpile it without Babel
      // unless the user relies on custom Babel behavior or templates.
      const canUseSwcForMarkdown =
        !hasCustomBabelConfig &&
        jsxtremeMarkdownOptions.precompile !== true &&
        !jsxtremeMarkdownOptions.template &&
        !markdownUsesMdTag;
      let markdownCodeLoader: any = babelLoaderConfig;
      if (canUseSwcForMarkdown) {
        markdownCodeLoader = {
          loader: 'builtin:swc-loader',
          options: {
            jsc: {
              parser: { syntax: 'ecmascript', jsx: true },
              transform: { react: swcReactTransform }
            },
            env: {
              targets: swcTargets
            }
          }
        };
      }
      let codeLoaderUse: any[] = [babelLoaderConfig];
      if (!hasCustomBabelConfig) {
        codeLoaderUse = [
          {
            loader: 'builtin:swc-loader',
            options: {
              detectSyntax: 'auto',
              jsc: {
                transform: { react: swcReactTransform }
              },
              env: {
                targets: swcTargets
              }
            }
          },
          {
            loader: path.join(
              currentDirectory,
              '../loaders/md-tag-fallback-loader.js'
            ),
            options: {
              presets: babelConfig.presets,
              plugins: babelConfig.plugins
            }
          }
        ];
      }

      // Create a `resource` to determine what gets compiled by Babel.
      // See https://webpack.js.org/configuration/module/#condition.
      const babelOrConditions = [
        { include: /@israyyo\/batfish\/(?!\/node_modules).*/ }
      ];
      if (batfishConfig.babel.include) {
        batfishConfig.babel.include.forEach((condition: any) => {
          if (typeof condition === 'string' && !path.isAbsolute(condition)) {
            babelOrConditions.push({
              include: new RegExp(`${condition}(?!/node_modules).*`)
            });
          } else {
            // Any condition other than a node_module name should be a
            // direct Webpack condition.
            babelOrConditions.push({ include: condition });
          }
        });
      }
      const babelResource = {
        or: [
          { test: /\.[jt]sx?$/, exclude: batfishConfig.babel.exclude },
          { and: [{ test: /\.[jt]sx?$/ }, { or: babelOrConditions }] }
        ]
      };

      const aliases: any = {};
      aliases['batfish-internal/context'] = batfishContextPath;
      aliases['batfish-internal/application-wrapper'] =
        batfishConfig.appWrapper;
      aliases['@israyyo/batfish/data'] = path.join(
        batfishConfig.cacheDir,
        constants.DATA_DIRECTORY
      );
      // Always resolve public modules from the webpack package so source
      // checkouts, workspace examples, and published installs behave alike.
      aliases['@israyyo/batfish/modules'] = webpackRuntimePaths.publicDirectory;

      let codeRules: any[];
      if (usesVueCompiler) {
        // VueLoaderPlugin clones JS rules for SFC script blocks and expects
        // plain `test`/`exclude` conditions rather than a custom nested
        // `resource` condition. Vue framework mode always uses Babel with
        // @vue/babel-plugin-jsx so .js/.jsx/.ts/.tsx and SFC scripts all share
        // the Vue JSX transform.
        codeRules = [
          {
            test: /\.[jt]sx?$/,
            exclude: batfishConfig.babel.exclude,
            use: vueFramework ? [babelLoaderConfig] : codeLoaderUse
          }
        ];
      } else {
        codeRules = [
          {
            resource: babelResource,
            use: codeLoaderUse
          }
        ];
      }
      let moduleRules: any[] = [
        ...codeRules,
        vueFramework
          ? {
              test: new RegExp(escapeRegExp(batfishConfig.srcDir) + '.*\\.md$'),
              loader: 'vue-markdown-loader',
              options: vueMarkdownOptions
            }
          : {
              test: new RegExp(escapeRegExp(batfishConfig.srcDir) + '.*\\.md$'),
              use: [
                markdownCodeLoader,
                {
                  loader: '@mapbox/jsxtreme-markdown-loader',
                  options: jsxtremeMarkdownOptions
                }
              ]
            },
        // Static assets are copied into assets/ with an added hash,
        // and when you require() them you'll get the proper
        // filename (with hash).
        {
          test: fileLoaderTest,
          loader: 'file-loader',
          options: {
            hash: 'sha512',
            digest: 'hex',
            name: batfishConfig.production
              ? '[name]-[hash].[ext]'
              : '[name].[ext]'
          }
        }
      ];
      if (usesVueCompiler) {
        moduleRules.unshift({
          test: /\.vue$/,
          loader: vueLoaderPath
        });
        // Vue SFC <style> blocks are injected by vue-style-loader in the
        // browser. During static rendering styles are ignored because the
        // server renderer only needs the component render functions.
        moduleRules.push(
          options.target === BatfishTarget.Node
            ? {
                test: /\.css$/,
                loader: 'ignore-loader'
              }
            : {
                test: /\.css$/,
                use: [
                  {
                    loader: require.resolve('vue-style-loader')
                  },
                  {
                    loader: require.resolve('css-loader'),
                    options: { esModule: false }
                  }
                ]
              }
        );
      } else if (batfishConfig.pageCss) {
        moduleRules.push({
          test: new RegExp(escapeRegExp(batfishConfig.srcDir) + '.*\\.css$'),
          use: [
            babelLoaderConfig,
            {
              loader: 'react-helmet-postcss-loader',
              options: { postcssPlugins: getPostcssPlugins(batfishConfig) }
            }
          ]
        });
      }
      if (batfishConfig.webpack.loaders) {
        moduleRules = moduleRules.concat(batfishConfig.webpack.loaders);
      }

      const config = {
        mode: batfishConfig.production ? 'production' : 'development',
        output: {
          path: batfishConfig.outDir,
          publicPath: joinUrlParts(
            batfishConfig.base,
            batfishConfig.assetsDir,
            ''
          ),
          pathinfo: false,
          filename: '[name].js'
        },
        performance: {
          hints: batfishConfig.verbose ? 'warning' : false
        },
        resolveLoader: {
          // Register local loaders.
          alias: {
            'react-helmet-postcss-loader': path.join(
              currentDirectory,
              '../loaders/react-helmet-postcss-loader.js'
            ),
            'vue-markdown-loader': path.join(
              currentDirectory,
              '../loaders/vue-markdown-loader.js'
            )
          },
          // Loader names need to be strings, and to allow them to be looked
          // up within Batfish's module dependencies, not just the project's,
          // we need this.
          modules: loaderSearchDirectories
        },
        resolve: {
          extensions: usesVueCompiler
            ? ['.js', '.jsx', '.ts', '.tsx', '.vue', '.json']
            : ['.js', '.jsx', '.ts', '.tsx', '.json'],
          alias: aliases
        },
        module: {
          rules: moduleRules
        },
        plugins: usesVueCompiler ? [new VueLoaderPlugin()] : [],
        // Designate sourcemap type.
        devtool: !batfishConfig.production
          ? batfishConfig.devtool.development
          : batfishConfig.devtool.production,
        // Persist builds in both modes so restarting the dev server can reuse
        // the previous compilation. Include the mode and a runtime source
        // fingerprint in the version so dev/production caches stay isolated
        // and local source changes never reuse stale compilation output.
        cache: {
          type: 'persistent',
          name: options.target || 'default',
          version: `${packageVersion}-${
            batfishConfig.production ? 'production' : 'development'
          }-${getWebpackPersistentCacheFingerprint()}`,
          buildDependencies: [currentFilePath],
          storage: {
            type: 'filesystem',
            directory: path.join(batfishConfig.cacheDir, 'rspack')
          }
        },
        // Don't attempt to continue if there are any errors during
        // production build.
        bail: batfishConfig.production
      };

      return config;
    })
    .catch((error: any) => {
      cachedConfigs.delete(cacheKey);
      throw error;
    });
  cachedConfigs.set(cacheKey, configPromise);
  return configPromise;
}

// For tests.
createWebpackConfigBase._clearCache = () => {
  cachedConfigs.clear();
  contextModulePromises.clear();
};

export default createWebpackConfigBase;
