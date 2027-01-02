import path from 'path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import BatfishRspackBridge from '../../cordis/services/rspack';
import { merge } from 'webpack-merge';
import AssetsManifestPlugin from '../plugins/assets-manifest-plugin';
import resolveFrom from 'resolve-from';
import { createFrameworkCompiler } from '../../config/framework-compiler';
import createWebpackConfigBase from './create-webpack-config-base';
import constants from '../../shared/constants';
import joinUrlParts from '../../shared/utils/join-url-parts';
import { webpackRuntimePaths } from '@israyyo/batfish-webpack';
import type {
  BatfishConfig,
  BatfishContentContract,
  BatfishFrameworkContract
} from '@israyyo/batfish-types';

const require = createRequire(import.meta.url);

// We need the directory for the module instead of the filename to its main
// file.
function resolveModuleDirectoryFrom(src: any, name: any) {
  // pnpm nests modules under node_modules/.pnpm/<pkg>/node_modules/<pkg>.
  const parts = resolveFrom(src, name).split(/[\\/]/);
  const index = parts.lastIndexOf('node_modules');
  if (index === -1) return path.dirname(parts.join(path.sep));
  let end = index + 2;
  if (parts[end] && parts[end].startsWith('@')) end += 1;
  return parts.slice(0, end).join(path.sep);
}

function resolveVueRuntimeDirectory(batfishConfig: BatfishConfig): string {
  try {
    return resolveModuleDirectoryFrom(batfishConfig.srcDir, 'vue');
  } catch (error) {
    throw new Error(
      'Batfish Vue support requires the `vue` package. Install `vue` and `@vue/server-renderer` in your project.'
    );
  }
}

// Create a Webpack configuration for all the assets that will be loaded by the client.
function createWebpackConfigClient(
  batfishConfig: BatfishConfig,
  options?: any,
  content?: BatfishContentContract,
  frameworkCompiler?: BatfishFrameworkContract
) {
  const framework = frameworkCompiler || createFrameworkCompiler(batfishConfig);
  const vueFramework = framework.isVueFramework;
  const vueEnabled = framework.usesVueCompiler;
  // Resolve peerDependencies from the srcDir so we are sure to get the same
  // version that the pages are getting. Alias them below.
  let reactPath: string | undefined;
  let reactDomPath: string | undefined;
  let reactDomClientPath: string | undefined;
  let reactHelmetPath: string | undefined;
  let vuePath: string | undefined;
  if (vueEnabled) {
    vuePath = resolveVueRuntimeDirectory(batfishConfig);
  }
  if (!vueFramework) {
    reactPath = resolveModuleDirectoryFrom(batfishConfig.srcDir, 'react');
    reactDomPath = resolveModuleDirectoryFrom(
      batfishConfig.srcDir,
      'react-dom'
    );
    try {
      reactDomClientPath = resolveFrom(
        batfishConfig.srcDir,
        'react-dom/client'
      );
    } catch {
      // React < 18 does not expose react-dom/client; use the runtime shim so
      // render-app-into-dom can fall back to ReactDOM.render/hydrate.
      reactDomClientPath = webpackRuntimePaths.legacyReactDomClientPath;
    }
    reactHelmetPath = resolveModuleDirectoryFrom(
      batfishConfig.srcDir,
      'react-helmet'
    );
  }
  const isDevServer = Boolean(
    options && options.devServer && !batfishConfig.production
  );
  const baseOptions = {
    target: constants.TARGET_BROWSER,
    devServer: isDevServer
  };
  const basePromise = frameworkCompiler
    ? createWebpackConfigBase(batfishConfig, baseOptions, content, framework)
    : content
    ? createWebpackConfigBase(batfishConfig, baseOptions, content)
    : createWebpackConfigBase(batfishConfig, baseOptions);
  return basePromise.then(async (baseConfig: any) => {
    let vendor: string[] = [];
    if (vueFramework) {
      vendor = [vuePath as string];
    } else {
      vendor = [
        reactPath as string,
        reactDomPath as string,
        reactHelmetPath as string
      ];
    }
    if (!batfishConfig.spa) {
      vendor.push(
        require.resolve('@mapbox/scroll-restorer'),
        require.resolve('@mapbox/link-hijacker')
      );
    }
    if (batfishConfig.promisePolyfill) {
      vendor.unshift(require.resolve('es6-promise/auto'));
    }
    if (batfishConfig.vendor !== undefined) {
      vendor = vendor.concat(batfishConfig.vendor);
    }

    const defineValues: Record<string, any> = {
      'process.env.DEV_SERVER': (options && options.devServer) || false,
      'process.env.BATFISH_SPA': String(Boolean(batfishConfig.spa)),
      'process.env.BATFISH_STATIC_STUB': String(
        batfishConfig.webpack.static.stubComponents.length > 0
      )
    };
    if (vueEnabled) {
      defineValues.__VUE_OPTIONS_API__ = true;
      defineValues.__VUE_PROD_DEVTOOLS__ = false;
      defineValues.__VUE_PROD_HYDRATION_MISMATCH_DETAILS__ = String(
        !batfishConfig.production
      );
    }

    const reactRefreshEnabled =
      isDevServer && !vueFramework && framework.supportsReactRefresh();
    const clientPlugins: any[] = [
      // Emit a file with assets' paths.
      // This is used in build processes to grab built files, whose names
      // include hashes so cannot be known without this dictionary.
      new AssetsManifestPlugin({
        path: path.resolve(batfishConfig.outDir),
        filename: 'assets.json',
        processOutput: (x: any) => JSON.stringify(x, null, 2)
      }),
      BatfishRspackBridge.definePlugin(defineValues)
    ];
    if (isDevServer) {
      clientPlugins.push(BatfishRspackBridge.hotModuleReplacementPlugin());
    }
    if (reactRefreshEnabled) {
      const pluginPath = framework.resolveReactRefreshPlugin();
      const pluginModule: any = await import(pathToFileURL(pluginPath).href);
      const ReactRefreshPlugin =
        pluginModule.ReactRefreshRspackPlugin ||
        (pluginModule.default && pluginModule.default.ReactRefreshRspackPlugin);
      if (typeof ReactRefreshPlugin !== 'function') {
        throw new Error(
          'Could not load ReactRefreshRspackPlugin from @rspack/plugin-react-refresh.'
        );
      }
      // Batfish already gates refresh on dev server plus non-production, so
      // keep the plugin aligned even when the shell sets NODE_ENV=production.
      clientPlugins.push(new ReactRefreshPlugin({ forceEnable: true }));
    }
    clientPlugins.push(...(batfishConfig.webpack.plugins || []));

    // Modern browsers in Batfish's default browsers include Promise and
    // Array iterator. Legacy Promise support remains controlled explicitly by
    // promisePolyfill instead of shipping duplicate polyfills.
    const appEntry: string[] = [];
    if (!batfishConfig.production && batfishConfig.inlineJs) {
      batfishConfig.inlineJs.forEach((jsData: any) => {
        appEntry.push(jsData.filename);
      });
    }

    if (vueFramework) {
      appEntry.push(
        batfishConfig.spa
          ? webpackRuntimePaths.vueSpaClientEntryPath
          : webpackRuntimePaths.vueClientEntryPath
      );
    } else if (batfishConfig.spa) {
      appEntry.push(webpackRuntimePaths.spaClientEntryPath);
    } else {
      appEntry.push(webpackRuntimePaths.clientEntryPath);
    }

    const alias: Record<string, string> = {};
    if (vueFramework) {
      alias.vue = vuePath as string;
    } else {
      alias.react = reactPath as string;
      alias['react-dom'] = reactDomPath as string;
      alias['react-dom/client'] = reactDomClientPath as string;
      alias['react-helmet'] = reactHelmetPath as string;
    }

    const clientConfig: any = {
      entry: {
        app: appEntry,
        vendor: vendor
      },
      output: {
        filename: !batfishConfig.production
          ? '[name].js'
          : '[name]-[chunkhash].js',
        chunkFilename: !batfishConfig.production
          ? '[name].chunk.js'
          : '[name]-[chunkhash].chunk.js'
      },
      resolve: {
        alias: Object.assign(
          {},
          baseConfig.resolve && baseConfig.resolve.alias,
          alias
        ),
        // Rspack 2 ignores Webpack 4's `node: { ...: 'empty' }` keys.
        fallback: {
          dgram: false,
          fs: false,
          net: false,
          tls: false,
          child_process: false
        }
      },
      target: 'web',
      plugins: clientPlugins,
      optimization: {
        moduleIds: 'hashed',
        // Keep the last successful dev assets when a rebuild fails so fixing
        // a syntax error can still apply through HMR instead of forcing a
        // full reload through a half-written hot-update chain.
        ...(isDevServer ? { emitOnErrors: false } : {}),
        runtimeChunk: {
          name: 'manifest'
        },
        splitChunks: {
          cacheGroups: {
            vendor: {
              chunks: 'initial',
              name: 'vendor',
              // Pull all initial node_modules modules into the vendor chunk
              // so shared dependencies (react, react-dom, ...) are not
              // duplicated across the app and vendor entry chunks.
              test: /[\\/]node_modules[\\/]/,
              enforce: true
            }
          }
        }
      }
    };
    if (isDevServer) {
      // Use Rspack's Rust file watcher in development for lower edit-to-HMR
      // latency and fewer unnecessary filesystem events. This stays scoped to
      // the dev server so production builds and custom pipelines are unaffected.
      clientConfig.experiments = {
        ...(clientConfig.experiments || {}),
        nativeWatcher: true
      };
      // Compile only the app shell up front. Page chunks and other dynamic
      // imports are built on demand when the browser requests them, and
      // delivered through the HMR runtime once ready.
      clientConfig.lazyCompilation = {
        entries: false,
        imports: true,
        prefix: joinUrlParts(
          batfishConfig.base || '/',
          batfishConfig.assetsDir || 'assets',
          '_rspack/lazy/trigger'
        )
      };
    }

    let config = merge(baseConfig, clientConfig);
    if (batfishConfig.webpack.clientTransform) {
      config = batfishConfig.webpack.clientTransform(config);
    }
    return config;
  });
}

export default createWebpackConfigClient;
