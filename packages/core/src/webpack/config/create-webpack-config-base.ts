import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'node:url';
import writeContextModule from '../../build/pages/write-context-module';
import joinUrlParts from '../../shared/utils/join-url-parts';
import { slash } from '../../shared/utils/normalize-path';
import constants from '../../shared/constants';
import { cloneDeep, escapeRegExp } from '../../shared/utils/helpers';
import getPostcssPlugins from '../../config/postcss/get-postcss-plugins';
import createBabelConfig from '../../config/create-babel-config';
import { createFrameworkCompiler } from '../../config/framework-compiler';
import getEnvBrowserslist from '../../config/get-env-browserslist';
import { getWebpackPersistentCacheFingerprint } from '../cache/persistent-cache-fingerprint';
import { getConfigEnvFingerprint } from '../../config/env-fingerprint';
import { webpackRuntimePaths } from '@israyyo/batfish-webpack';
import { BatfishTarget } from '@israyyo/batfish-types';
import type {
  BatfishConfig,
  BatfishContentContract,
  BatfishFrameworkContract,
  BatfishOptions
} from '@israyyo/batfish-types';

const currentFilePath = fileURLToPath(import.meta.url);
const currentDirectory = path.dirname(currentFilePath);

// Tie the persistent cache to the package version so upgrading Batfish never
// reuses a cache created by an older release.
const packageVersion: string = JSON.parse(
  fs.readFileSync(path.join(currentDirectory, '../../../package.json'), 'utf8')
).version;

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
  content?: BatfishContentContract,
  frameworkCompiler?: BatfishFrameworkContract
) {
  const cacheKey = [
    batfishConfig.srcDir,
    batfishConfig.outDir,
    batfishConfig.cacheDir,
    String(batfishConfig.production),
    batfishConfig.framework || 'react',
    String(Boolean(batfishConfig.vue?.islands)),
    options.target || '',
    String(Boolean(options.devServer)),
    getConfigEnvFingerprint(batfishConfig)
  ].join('|');
  const cached = cachedConfigs.get(cacheKey);
  if (cached) return cached;

  const framework = frameworkCompiler || createFrameworkCompiler(batfishConfig);
  const configPromise = getContextModule(batfishConfig, content)
    .then((batfishContextPath: any) => {
      const vueFramework = framework.isVueFramework;
      const usesVueCompiler = framework.usesVueCompiler;
      const reactRefreshEnabled =
        Boolean(options.devServer) &&
        !batfishConfig.production &&
        !vueFramework &&
        framework.supportsReactRefresh();
      let vueLoaderPath: string | undefined;
      let VueLoaderPlugin: any;
      if (usesVueCompiler) {
        vueLoaderPath = framework.resolveVueLoader();
        VueLoaderPlugin = framework.loadVueLoaderPlugin();
      }

      const jsxtremeMarkdownOptions = cloneDeep(batfishConfig.markdown);
      // Rspack treats Windows drive prefixes in generated import strings as URI schemes.
      if (typeof jsxtremeMarkdownOptions.wrapper === 'string') {
        jsxtremeMarkdownOptions.wrapper = slash(
          jsxtremeMarkdownOptions.wrapper
        );
      }
      if (
        typeof jsxtremeMarkdownOptions.getWrapper === 'function' &&
        !vueFramework
      ) {
        const getWrapper = jsxtremeMarkdownOptions.getWrapper;
        jsxtremeMarkdownOptions.getWrapper = (resource: any) => {
          const wrapper = getWrapper(resource);
          return typeof wrapper === 'string' ? slash(wrapper) : wrapper;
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
      const vueMarkdownOptions: Record<string, any> = {
        wrapper:
          typeof batfishConfig.markdown.wrapper === 'string'
            ? slash(batfishConfig.markdown.wrapper)
            : undefined,
        headings: batfishConfig.markdown.headings !== false
      };
      if (vueFramework) {
        vueMarkdownOptions.markdownItPath = framework.resolveVueMarkdownIt();
      }

      const fileLoaderTest = new RegExp(
        `\\.(${batfishConfig.assetsInclude.join('|')})$`
      );

      // Configs
      const babelConfig = createBabelConfig(
        batfishConfig,
        {
          target: options.target
        },
        framework
      );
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
      let codeBabelLoaderConfig = babelLoaderConfig;
      if (reactRefreshEnabled) {
        codeBabelLoaderConfig = {
          loader: 'babel-loader',
          options: {
            ...babelLoaderConfig.options,
            plugins: [
              ...babelConfig.plugins,
              framework.resolveReactRefreshBabelPlugin()
            ]
          }
        };
      }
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
      const swcRefreshReactTransform = reactRefreshEnabled
        ? { ...swcReactTransform, refresh: true }
        : swcReactTransform;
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
      let codeLoaderUse: any[] = [codeBabelLoaderConfig];
      if (!hasCustomBabelConfig) {
        codeLoaderUse = [
          {
            loader: 'builtin:swc-loader',
            options: {
              detectSyntax: 'auto',
              jsc: {
                transform: { react: swcRefreshReactTransform }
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
                    loader: framework.resolveVueStyleLoader()
                  },
                  {
                    loader: framework.resolveCssLoader(),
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
          modules: framework.getLoaderSearchDirectories()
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
          version: [
            packageVersion,
            batfishConfig.production ? 'production' : 'development',
            getWebpackPersistentCacheFingerprint(),
            getConfigEnvFingerprint(batfishConfig),
            framework.getCacheFingerprint()
          ]
            .filter(Boolean)
            .join('-'),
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
