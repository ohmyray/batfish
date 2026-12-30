import path from 'path';
import { createRequire } from 'node:module';
import BatfishRspackBridge from '../../cordis/services/rspack';
import { merge } from 'webpack-merge';
import AssetsManifestPlugin from '../plugins/assets-manifest-plugin';
import resolveFrom from 'resolve-from';
import createWebpackConfigBase from './create-webpack-config-base';
import constants from '../../shared/constants';
import { webpackRuntimePaths } from '@israyyo/batfish-webpack';
import type {
  BatfishConfig,
  BatfishContentContract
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

// Create a Webpack configuration for all the assets that will be loaded by the client.
function createWebpackConfigClient(
  batfishConfig: BatfishConfig,
  options?: any,
  content?: BatfishContentContract
) {
  // Resolve these peerDependencies from the pagesDirectory so we are sure
  // to get the same version that the pages are getting. Alias them below.
  const reactPath = resolveModuleDirectoryFrom(
    batfishConfig.pagesDirectory,
    'react'
  );
  const reactDomPath = resolveModuleDirectoryFrom(
    batfishConfig.pagesDirectory,
    'react-dom'
  );
  const reactHelmetPath = resolveModuleDirectoryFrom(
    batfishConfig.pagesDirectory,
    'react-helmet'
  );
  const baseOptions = { target: constants.TARGET_BROWSER };
  const basePromise = content
    ? createWebpackConfigBase(batfishConfig, baseOptions, content)
    : createWebpackConfigBase(batfishConfig, baseOptions);
  return basePromise.then((baseConfig: any) => {
    let vendorModules = [reactPath, reactDomPath, reactHelmetPath];
    if (!batfishConfig.spa) {
      vendorModules.push(
        require.resolve('@mapbox/scroll-restorer'),
        require.resolve('@mapbox/link-hijacker')
      );
    }
    if (batfishConfig.includePromisePolyfill) {
      vendorModules.unshift(require.resolve('es6-promise/auto'));
    }
    if (batfishConfig.vendorModules !== undefined) {
      vendorModules = vendorModules.concat(batfishConfig.vendorModules);
    }

    const clientPlugins = [
      // Emit a file with assets' paths.
      // This is used in build processes to grab built files, whose names
      // include hashes so cannot be known without this dictionary.
      new AssetsManifestPlugin({
        path: path.resolve(batfishConfig.outputDirectory),
        filename: 'assets.json',
        processOutput: (x: any) => JSON.stringify(x, null, 2)
      }),
      BatfishRspackBridge.definePlugin({
        'process.env.DEV_SERVER': (options && options.devServer) || false,
        'process.env.BATFISH_SPA': String(Boolean(batfishConfig.spa)),
        'process.env.BATFISH_STATIC_STUB': String(
          batfishConfig.webpackStaticStubReactComponent.length > 0
        )
      })
    ].concat(batfishConfig.webpackPlugins || []);

    // Modern browsers in Batfish's default browserslist include Promise and
    // Array iterator. Legacy Promise support remains controlled explicitly by
    // includePromisePolyfill instead of shipping duplicate polyfills.
    const appEntry: string[] = [];
    if (!batfishConfig.production && batfishConfig.inlineJs) {
      batfishConfig.inlineJs.forEach((jsData: any) => {
        appEntry.push(jsData.filename);
      });
    }

    if (batfishConfig.spa) {
      appEntry.push(webpackRuntimePaths.spaClientEntryPath);
    } else {
      appEntry.push(webpackRuntimePaths.clientEntryPath);
    }

    const clientConfig = {
      entry: {
        app: appEntry,
        vendor: vendorModules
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
          {
            react: reactPath,
            'react-dom': reactDomPath,
            'react-helmet': reactHelmetPath
          }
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

    let config = merge(baseConfig, clientConfig);
    if (batfishConfig.webpackConfigClientTransform) {
      config = batfishConfig.webpackConfigClientTransform(config);
    }
    return config;
  });
}

export default createWebpackConfigClient;
