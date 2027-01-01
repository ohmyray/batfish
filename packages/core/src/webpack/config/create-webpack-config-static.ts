import path from 'path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import BatfishRspackBridge from '../../cordis/services/rspack';
import { merge } from 'webpack-merge';
import { createFrameworkCompiler } from '../../config/framework-compiler';
import createWebpackConfigBase from './create-webpack-config-base';
import constants from '../../shared/constants';
import { escapeRegExp } from '../../shared/utils/helpers';
import { webpackRuntimePaths } from '@israyyo/batfish-webpack';
import type {
  BatfishConfig,
  BatfishContentContract,
  BatfishFrameworkContract
} from '@israyyo/batfish-types';

const require = createRequire(import.meta.url);
const currentDirectory = path.dirname(fileURLToPath(import.meta.url));
const reactComponentStubPath = path.join(
  currentDirectory,
  '../stubs/react-component.js'
);
const vueIslandSsrStubPath = path.join(
  currentDirectory,
  '../stubs/vue-island-ssr.js'
);
const externalPath = (name: string) =>
  pathToFileURL(require.resolve(name)).href;

// Create a Rspack configuration that compiles static-render-pages.mjs,
// a Node ESM module that will build HTML pages.
function createWebpackConfigStatic(
  batfishConfig: BatfishConfig,
  content?: BatfishContentContract,
  frameworkCompiler?: BatfishFrameworkContract
) {
  const framework = frameworkCompiler || createFrameworkCompiler(batfishConfig);
  const baseOptions = { target: constants.TARGET_NODE };
  const basePromise = frameworkCompiler
    ? createWebpackConfigBase(batfishConfig, baseOptions, content, framework)
    : content
    ? createWebpackConfigBase(batfishConfig, baseOptions, content)
    : createWebpackConfigBase(batfishConfig, baseOptions);
  const vueFramework = framework.isVueFramework;
  const vueCompilerEnabled = framework.usesVueCompiler;
  return basePromise.then((baseConfig: any) => {
    const staticConfig = {
      entry: {
        static: vueFramework
          ? webpackRuntimePaths.vueStaticRenderPagesPath
          : webpackRuntimePaths.staticRenderPagesPath
      },
      output: {
        filename: './static-render-pages.mjs',
        module: true,
        library: { type: 'module' },
        chunkFormat: 'module'
      },
      experiments: {
        outputModule: true
      },
      target: 'node',
      externals: {
        // These modules are required by static-render-pages and don't play
        // nice when Webpack tries to compile them, or we know they can be
        // loaded in Node. They are require.resolved when they are direct
        // dependencies of Batfish, and not when they are peer dependencies.
        ...(vueFramework
          ? {}
          : {
              react: 'react',
              'react-dom': 'react-dom',
              'react-dom/server': 'react-dom/server',
              'react-helmet': 'react-helmet'
            }),
        ...(vueCompilerEnabled
          ? {
              vue: 'vue',
              '@vue/server-renderer': '@vue/server-renderer'
            }
          : {}),
        'uglify-js': externalPath('uglify-js'),
        mkdirp: externalPath('mkdirp'),
        'source-map-support/register': externalPath(
          'source-map-support/register'
        ),
        pify: externalPath('pify'),
        '@mapbox/link-hijacker': externalPath('@mapbox/link-hijacker'),
        '@mapbox/scroll-restorer': externalPath('@mapbox/scroll-restorer'),
        '@mapbox/link-to-location': externalPath('@mapbox/link-to-location'),
        // Some libraries, like got, require('electron') within a conditional;
        // Webpack can't evaluate that so tries to bundle electron and can't find it.
        electron: 'electron'
      },
      plugins: [
        // Ensure that all files will be grouped into one file,
        // even if they would otherwise be split into separate chunks.
        // Separate chunks serve no purpose in the static build: we need all
        // the information at once.
        BatfishRspackBridge.limitChunkCountPlugin({ maxChunks: 1 }),
        ...(vueCompilerEnabled
          ? [
              BatfishRspackBridge.definePlugin({
                __VUE_OPTIONS_API__: true,
                __VUE_PROD_DEVTOOLS__: false,
                __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: String(
                  !batfishConfig.production
                )
              })
            ]
          : [
              BatfishRspackBridge.normalModuleReplacementPlugin(
                /(^|[\\/])vue-island-ssr$/,
                vueIslandSsrStubPath
              )
            ])
      ].concat(batfishConfig.webpack.plugins || []) as any[],
      // Don't hijack Node's globals: this code will execute in Node.
      node: {
        global: false,
        __filename: false,
        __dirname: false
      }
    };

    if (batfishConfig.webpack.static.ignore) {
      (staticConfig as any).module = {
        rules: [
          {
            test: batfishConfig.webpack.static.ignore,
            loader: 'ignore-loader'
          }
        ]
      };
    }

    batfishConfig.webpack.static.stubComponents.forEach((original: any) => {
      if (!staticConfig.plugins) staticConfig.plugins = [];
      staticConfig.plugins.push(
        BatfishRspackBridge.normalModuleReplacementPlugin(
          new RegExp(escapeRegExp(original)),
          reactComponentStubPath
        )
      );
    });

    let config = merge(baseConfig, staticConfig);
    if (batfishConfig.webpack.staticTransform) {
      config = batfishConfig.webpack.staticTransform(config);
    }
    return config;
  });
}

export default createWebpackConfigStatic;
