'use strict';

import { clone, escapeRegExp } from 'lodash-es';
import path from 'path';
import writeContextModule from './write-context-module';
import joinUrlParts from './join-url-parts';
import constants from './constants';
import getPostcssPlugins from './get-postcss-plugins';
import createBabelConfig from './create-babel-config';

// Cache it to ensure we don't do unnecessary work within one process.
let cachedConfig: any;

// Create the base Webpack configuration, shared by both client and static builds.
function createWebpackConfigBase(batfishConfig: BatfishConfig, options: BatfishOptions = {}) {
  if (cachedConfig) return Promise.resolve(cachedConfig);
  const dirname = path.dirname(batfishConfig.pagesDirectory);

  const isExample =
    dirname.startsWith(path.join(__dirname, '../../examples')) ||
    dirname.startsWith(path.join(__dirname, '../../test/stress'));

  return writeContextModule(batfishConfig).then((batfishContextPath: any) => {
    const jsxtremeMarkdownOptions = clone(
      batfishConfig.jsxtremeMarkdownOptions
    );
    // Rspack treats Windows drive prefixes in generated import strings as URI schemes.
    if (typeof jsxtremeMarkdownOptions.wrapper === 'string') {
      jsxtremeMarkdownOptions.wrapper = jsxtremeMarkdownOptions.wrapper.replace(
        /\\/g,
        '/'
      );
    }
    if (typeof jsxtremeMarkdownOptions.getWrapper === 'function') {
      const getWrapper = jsxtremeMarkdownOptions.getWrapper;
      jsxtremeMarkdownOptions.getWrapper = (resource: any) => {
        const wrapper = getWrapper(resource);
        return typeof wrapper === 'string'
          ? wrapper.replace(/\\/g, '/')
          : wrapper;
      };
    }
    const prependJs = jsxtremeMarkdownOptions.prependJs || [];
    prependJs.push(
      `import { prefixUrl, prefixUrlAbsolute } from '@ohmyrayyo/batfish/modules/prefix-url';`
    );
    prependJs.push(
      `import { routeTo, routeToPrefixed } from '@ohmyrayyo/batfish/modules/route-to';`
    );
    jsxtremeMarkdownOptions.prependJs = prependJs;
    if (jsxtremeMarkdownOptions.headings === undefined) {
      jsxtremeMarkdownOptions.headings = true;
    }

    const fileLoaderTest = new RegExp(
      `\\.(${batfishConfig.fileLoaderExtensions.join('|')})$`
    );

    // Configs
    const babelConfig = createBabelConfig(batfishConfig, {
      target: options.target
    });
    const babelLoaderConfig = {
      loader: 'babel-loader',
      options: {
        cacheDirectory: !batfishConfig.production,
        presets: babelConfig.presets,
        plugins: babelConfig.plugins,
        babelrc: false,
        compact: true
      }
    };

    // Create a `resource` to determine what gets compiled by Babel.
    // See https://webpack.js.org/configuration/module/#condition.
    const babelOrConditions = [
      { include: /@mapbox\/batfish\/(?!\/node_modules).*/ }
    ];
    if (batfishConfig.babelInclude) {
      batfishConfig.babelInclude.forEach((condition: any) => {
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
        { test: /\.[jt]sx?$/, exclude: batfishConfig.babelExclude },
        { and: [{ test: /\.[jt]sx?$/ }, { or: babelOrConditions }] }
      ]
    };

    const aliases: any = {};
    aliases['batfish-internal/context'] = batfishContextPath;
    aliases['batfish-internal/application-wrapper'] =
      batfishConfig.applicationWrapperPath;
    aliases['@ohmyrayyo/batfish/data'] = path.join(
      batfishConfig.temporaryDirectory,
      constants.DATA_DIRECTORY
    );
    if (isExample) {
      // Not necessary for dependents, but necessary for examples
      aliases['@ohmyrayyo/batfish/modules'] = path.join(
        __dirname,
        '../webpack/public'
      );
    }

    let moduleRules = [
      {
        resource: babelResource,
        use: [babelLoaderConfig]
      },
      {
        test: new RegExp(
          escapeRegExp(batfishConfig.pagesDirectory) + '.*\\.md$'
        ),
        use: [
          babelLoaderConfig,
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
    if (batfishConfig.pageSpecificCss) {
      moduleRules.push({
        test: new RegExp(
          escapeRegExp(batfishConfig.pagesDirectory) + '.*\\.css$'
        ),
        use: [
          babelLoaderConfig,
          {
            loader: 'react-helmet-postcss-loader',
            options: { postcssPlugins: getPostcssPlugins(batfishConfig) }
          }
        ]
      });
    }
    if (batfishConfig.webpackLoaders) {
      moduleRules = moduleRules.concat(batfishConfig.webpackLoaders);
    }

    const config = {
      mode: batfishConfig.production ? 'production' : 'development',
      output: {
        path: batfishConfig.outputDirectory,
        publicPath: joinUrlParts(
          batfishConfig.siteBasePath,
          batfishConfig.publicAssetsPath,
          ''
        ),
        pathinfo: !batfishConfig.production,
        filename: '[name].js'
      },
      performance: {
        hints: batfishConfig.verbose ? 'warning' : false
      },
      resolveLoader: {
        // Register local loaders.
        alias: {
          'react-helmet-postcss-loader': path.join(
            __dirname,
            './react-helmet-postcss-loader.js'
          )
        },
        // Loader names need to be strings, and to allow them to be looked
        // up within Batfish's module dependencies, not just the project's,
        // we need this.
        modules: [path.join(__dirname, '../../node_modules'), 'node_modules']
      },
      resolve: {
        extensions: ['.js', '.jsx', '.ts', '.tsx', '.json'],
        alias: aliases
      },
      module: {
        rules: moduleRules
      },
      plugins: [],
      // Designate sourcemap type.
      devtool: !batfishConfig.production
        ? batfishConfig.developmentDevtool
        : batfishConfig.productionDevtool,
      cache: !batfishConfig.production,
      // Don't attempt to continue if there are any errors during
      // production build.
      bail: batfishConfig.production
    };

    cachedConfig = config;
    return config;
  });
}

// For tests.
createWebpackConfigBase._clearCache = () => {
  cachedConfig = null;
};

export default createWebpackConfigBase;
