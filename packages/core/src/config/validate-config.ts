import path from 'path';
import mkdirp from 'mkdirp';
import chalk from 'chalk';
import a from 'indefinite';
import isGlob from 'is-glob';
import isAbsoluteUrl from 'is-absolute-url';
import pathType from 'path-type';
import createLazyAutoprefixerPlugin from './postcss/lazy-autoprefixer';
import errorTypes from '../shared/errors/error-types';
import joinUrlParts from '../shared/utils/join-url-parts';
import getEnvBrowserslist from './get-env-browserslist';
import { isPlainObject } from '../shared/utils/helpers';
import { webpackRuntimePaths } from '@israyyo/batfish-webpack';
import { normalizeSitePlugins } from './site-plugins';
import { siteConfigSchema } from './site-config-schema';
import { getDefaultCacheDir, getDefaultOutDir } from './default-directories';
import type {
  BatfishConfigInput,
  BatfishValidationOptions,
  SiteConfig
} from '@israyyo/batfish-types';

const isArray = Array.isArray;
const isBoolean = (x: any) => typeof x === 'boolean';
const isFunction = (x: any) => typeof x === 'function';
const isNumber = (x: any) => typeof x === 'number';
const isObject = (x: any) =>
  x !== null && (typeof x === 'object' || typeof x === 'function');
const isString = (x: any) => typeof x === 'string';

// !!!
// Whenever you add a new configuration property,
// you'll need to add it to this schema.
const webpackConfigSchema = {
  loaders: {
    validator: isArrayOf(isPlainObject),
    description: 'array of Rspack Rule objects'
  },
  plugins: {
    validator: isArrayOf(isObject),
    description: 'array of Rspack plugins'
  },
  static: {
    nested: {
      // No good way to validate this, which is a Webpack Condition
      // so might be almost any type:
      // https://webpack.js.org/configuration/module/#condition
      ignore: {
        validator: () => true
      },
      stubComponents: {
        validator: isArrayOf(isAbsolutePath),
        description: 'array of absolute paths'
      }
    },
    description: 'object'
  },
  clientTransform: {
    validator: isFunction,
    description: 'function'
  },
  staticTransform: {
    validator: isFunction,
    description: 'function'
  },
  stats: {
    validator: isBoolean,
    description: 'boolean'
  }
};

const babelConfigSchema = {
  plugins: {
    validator: isArrayOf(isBabelSetting),
    description: 'array of absolute paths (require.resolve your plugins)'
  },
  presets: {
    validator: isArrayOf(isBabelSetting),
    description: 'array of absolute paths (require.resolve your presets)'
  },
  presetEnv: {
    validator: isPlainObject,
    description: 'object'
  },
  // No good way to validate exclude, which is a Webpack Condition
  // (see above).
  exclude: {
    validator: () => true
  },
  include: {
    validator: isArray
  }
};

const postcssConfigSchema = {
  plugins: {
    validator: (x: any) => isPostcssPlugin(x) || isArrayOf(isPostcssPlugin)(x),
    description: 'function, PostCSS plugin object, or array of these'
  }
};

const vueConfigSchema = {
  islands: {
    validator: isBoolean,
    description: 'boolean'
  }
};

const routerConfigSchema = {
  links: {
    validator: isBoolean,
    description: 'boolean'
  },
  prefetch: {
    validator: isBoolean,
    description: 'boolean'
  },
  progress: {
    validator: isBoolean,
    description: 'boolean'
  },
  scrollRestoration: {
    validator: isBoolean,
    description: 'boolean'
  }
};

const devtoolConfigSchema = {
  development: {
    validator: (x: any) => isString(x) || x === false,
    description: 'string or the boolean value false'
  },
  production: {
    validator: (x: any) => isString(x) || x === false,
    description: 'string or the boolean value false'
  }
};

const pagesConfigSchema = {
  include: {
    validator: isArrayOf(isString),
    description: 'array of page globs relative to the srcDir'
  },
  copy: {
    validator: isArrayOf((x: any) => !isAbsolutePath(x)),
    description: 'array of globs relative to the srcDir, not absolute paths'
  },
  ignore: {
    validator: isArrayOf((x: any) => !isAbsolutePath(x)),
    description: 'array of globs relative to the srcDir, not absolute paths'
  }
};

// !!!
// Whenever you add a new configuration property,
// you'll need to add it to this schema.
const configSchema: Record<string, any> = {
  base: {
    validator: isString,
    description: 'string'
  },
  origin: {
    validator: isString,
    description: 'string'
  },
  assetsDir: {
    validator: isString,
    description: 'string'
  },
  appWrapper: {
    validator: isAbsolutePathToExistingFile,
    description: 'absolute path to an existing file'
  },
  styles: {
    validator: isArrayOf(isValidStylesheetItem),
    description:
      'array of absolute file paths or globs, absolute URLs, or arrays of these things'
  },
  browsers: {
    validator: (x: any) => isString(x) || isArrayOf(isString)(x),
    description: 'string or array of strings'
  },
  devBrowsers: {
    validator: (x: any) => isString(x) || isArrayOf(isString)(x) || x === false,
    description: 'string, array of strings, or false'
  },
  srcDir: {
    validator: isAbsolutePathToExistingDirectory,
    description: 'absolute path to an existing directory'
  },
  outDir: {
    validator: isAbsolutePath,
    description: 'absolute path'
  },
  cacheDir: {
    validator: isAbsolutePath,
    description: 'absolute path'
  },
  data: {
    validator: (x: any) =>
      isPlainObject(x) && Object.keys(x).every((key) => isFunction(x[key])),
    description: 'object whose values are functions'
  },
  vendor: {
    validator: isArrayOf(isString),
    description: 'array of strings'
  },
  framework: {
    validator: (x: any) => x === 'react' || x === 'vue',
    description: "'react' or 'vue'"
  },
  vue: {
    nested: vueConfigSchema,
    description: 'object'
  },
  router: {
    nested: routerConfigSchema,
    description: 'object'
  },
  webpack: {
    nested: webpackConfigSchema,
    description: 'object'
  },
  plugins: {
    validator: isArrayOf(isObject),
    description: 'array of Cordis plugins'
  },
  babel: {
    nested: babelConfigSchema,
    description: 'object'
  },
  postcss: {
    nested: postcssConfigSchema,
    description: 'object'
  },
  assetsInclude: {
    validator: (x: any) => isArrayOf(isString)(x) || isFunction(x),
    description: 'array of strings or a function'
  },
  markdown: {
    validator: isPlainObject,
    description: 'object'
  },
  pageCss: {
    validator: isBoolean,
    description: 'boolean'
  },
  inlineCss: {
    validator: isBoolean,
    description: 'boolean'
  },
  promisePolyfill: {
    validator: isBoolean,
    description: 'boolean'
  },
  inlineJs: {
    validator: isArrayOf((x: any) => {
      return (
        isAbsolutePathToExistingFile(x.filename) &&
        (x.uglify === undefined || isBoolean(x))
      );
    }),
    description:
      'array of objects with an absolute path for the "filename" prop, and an optional "boolean" uglify prop'
  },
  production: {
    validator: isBoolean,
    description: 'boolean'
  },
  devtool: {
    nested: devtoolConfigSchema,
    description: 'object'
  },
  emptyOutDir: {
    validator: isBoolean,
    description: 'boolean'
  },
  incremental: {
    validator: isBoolean,
    description: 'boolean'
  },
  pages: {
    nested: pagesConfigSchema,
    description: 'object'
  },
  host: {
    validator: (x: any) => isString(x) && x.trim().length > 0,
    description: 'non-empty string'
  },
  port: {
    validator: isNumber,
    description: 'number'
  },
  strictPort: {
    validator: isBoolean,
    description: 'boolean'
  },
  verbose: {
    validator: isBoolean,
    description: 'boolean'
  },
  spa: {
    validator: isBoolean,
    description: 'boolean'
  },
  sitemap: {
    validator: (x: any) => isBoolean(x) || isPlainObject(x),
    description: 'boolean or object'
  }
};

// Add defaults to a raw config object, and validate it.
// All options and defaults are documented in the README.
function validateConfig(
  rawConfig: BatfishConfigInput | null | undefined = {},
  projectDirectory?: string,
  options: BatfishValidationOptions = {}
): SiteConfig {
  rawConfig = rawConfig || {};
  projectDirectory = projectDirectory || process.cwd();
  const configErrors: any[] = [];
  if (!isPlainObject(rawConfig)) {
    throw new errorTypes.ConfigFatalError(
      'Your Batfish configuration module must export a function the returns a configuration object.'
    );
  }

  if (rawConfig.plugins !== undefined) {
    try {
      rawConfig = Object.assign({}, rawConfig, {
        plugins: normalizeSitePlugins(rawConfig.plugins)
      });
    } catch (error: any) {
      configErrors.push(error.message);
      rawConfig = Object.assign({}, rawConfig, { plugins: [] });
    }
  }

  // !!!
  // Any changes to these defaults require corresponding
  // changes to the documentation.
  const framework = rawConfig.framework || 'react';
  const defaults = {
    framework,
    vue: {
      islands: false
    },
    production: false,
    verbose: false,
    port: 8080,
    strictPort: false,
    assetsDir: 'assets',
    srcDir: path.join(projectDirectory, 'src/pages'),
    outDir: getDefaultOutDir(projectDirectory),
    cacheDir: getDefaultCacheDir(projectDirectory),
    appWrapper:
      framework === 'vue'
        ? webpackRuntimePaths.vueEmptyApplicationWrapperPath
        : webpackRuntimePaths.emptyApplicationWrapperPath,
    styles: [],
    router: {
      links: true,
      prefetch: true,
      progress: true,
      scrollRestoration: true
    },
    babel: {
      plugins: [],
      presets: [],
      // cf. https://github.com/facebook/create-react-app/pull/3741/files#r162787793
      exclude: /[/\\\\]node_modules[/\\\\]/,
      include: []
    },
    webpack: {
      static: {
        stubComponents: []
      },
      stats: false
    },
    base: '',
    browsers: ['> 5%', 'last 2 versions'],
    devBrowsers: [
      // Recent browsers supporting a lot of ES2015.
      'Edge >= 88',
      'Firefox >= 85',
      'Chrome >= 88',
      'Safari >= 14',
      'iOS >= 14.4'
    ],
    assetsInclude: [
      'jpeg',
      'jpg',
      'png',
      'gif',
      'webp',
      'mp4',
      'webm',
      'woff',
      'woff2'
    ],
    markdown: {},
    promisePolyfill: true,
    pageCss: true,
    inlineCss: true,
    devtool: {
      development: 'cheap-module-source-map',
      production: false
    },
    emptyOutDir: true,
    incremental: false,
    pages: {},
    spa: false,
    sitemap: true
  };

  const config: any = Object.assign({}, defaults, rawConfig);

  if (rawConfig.webpack !== undefined && !isPlainObject(rawConfig.webpack)) {
    config.webpack = rawConfig.webpack;
  } else {
    const rawWebpack = rawConfig.webpack || {};
    config.webpack = {
      ...defaults.webpack,
      ...rawWebpack,
      static:
        rawWebpack.static !== undefined && !isPlainObject(rawWebpack.static)
          ? rawWebpack.static
          : {
              ...defaults.webpack.static,
              ...(rawWebpack.static || {})
            }
    };
  }
  if (rawConfig.babel !== undefined && !isPlainObject(rawConfig.babel)) {
    config.babel = rawConfig.babel;
  } else {
    config.babel = { ...defaults.babel, ...(rawConfig.babel || {}) };
  }
  if (rawConfig.vue !== undefined && !isPlainObject(rawConfig.vue)) {
    config.vue = rawConfig.vue;
  } else {
    config.vue = { ...defaults.vue, ...(rawConfig.vue || {}) };
  }
  if (rawConfig.router !== undefined && !isPlainObject(rawConfig.router)) {
    config.router = rawConfig.router;
  } else {
    config.router = { ...defaults.router, ...(rawConfig.router || {}) };
  }
  if (rawConfig.devtool !== undefined && !isPlainObject(rawConfig.devtool)) {
    config.devtool = rawConfig.devtool;
  } else {
    config.devtool = { ...defaults.devtool, ...(rawConfig.devtool || {}) };
  }
  if (rawConfig.pages !== undefined && !isPlainObject(rawConfig.pages)) {
    config.pages = rawConfig.pages;
  } else {
    config.pages = { ...defaults.pages, ...(rawConfig.pages || {}) };
  }

  const envBrowserslist = getEnvBrowserslist(
    config.browsers,
    config.devBrowsers,
    config.production
  );
  const defaultPostcssPlugins = [createLazyAutoprefixerPlugin(envBrowserslist)];

  // Invoke transform function properties
  if (typeof config.assetsInclude === 'function') {
    config.assetsInclude = config.assetsInclude(defaults.assetsInclude);
  }

  // Apply postcss.plugins default. This depends on browsers.
  if (rawConfig.postcss !== undefined && !isPlainObject(rawConfig.postcss)) {
    config.postcss = rawConfig.postcss;
  } else {
    const rawPostcss = rawConfig.postcss || {};
    let postcssPlugins = rawPostcss.plugins;
    if (typeof postcssPlugins === 'function') {
      postcssPlugins = postcssPlugins(defaultPostcssPlugins);
    } else if (!postcssPlugins) {
      postcssPlugins = defaultPostcssPlugins;
    }
    config.postcss = { ...rawPostcss, plugins: postcssPlugins };
  }

  const validateProperties = (
    target: Record<string, any>,
    schema: Record<string, any>,
    prefix = ''
  ) => {
    Object.keys(target).forEach((propertyName: string) => {
      const propertyPath = `${prefix}${propertyName}`;
      const optionSchema = schema[propertyName];
      if (!optionSchema) {
        configErrors.push(
          `${chalk.yellow(propertyPath)} is not a valid configuration property.`
        );
        return;
      }
      const value = target[propertyName];
      if (value === undefined) {
        return;
      }
      if (optionSchema.nested) {
        if (!isPlainObject(value)) {
          configErrors.push(
            `${chalk.yellow(propertyPath)} must be ${a('object')}.`
          );
          return;
        }
        validateProperties(value, optionSchema.nested, `${propertyPath}.`);
      } else if (!optionSchema.validator(value)) {
        configErrors.push(
          `${chalk.yellow(propertyPath)} must be ${a(
            optionSchema.description
          )}.`
        );
      }
    });
  };

  validateProperties(config, configSchema);

  // Validate every stylesheet entry. URLs will be checked when they actually
  // are called. And it's ok if globs don't point to existing files yet.
  // So just check if absolute paths point to existing files.
  if (Array.isArray(config.styles)) {
    config.styles.flat().forEach((item: any) => {
      if (isAbsoluteUrl(item)) return;
      if (isGlob(item)) return;
      if (isExistingFile(item)) return;
      configErrors.push(
        `Stylesheet entry ${chalk.yellow(
          item
        )} does not point to an existing file.`
      );
    });
  }

  // Throw config errors.
  if (configErrors.length) {
    const error = new errorTypes.ConfigValidationError();
    error.messages = configErrors;
    throw error;
  }

  const schemaResult = siteConfigSchema.safeParse(rawConfig);
  if (!schemaResult.success) {
    const error = new errorTypes.ConfigValidationError();
    error.messages = schemaResult.error.issues.map((issue) => {
      const key = issue.path.join('.') || issue.code;
      return `${key}: ${issue.message}`;
    });
    throw error;
  }

  // Normalize URL parts.
  if (config.origin) {
    config.origin = config.origin.replace(/\/$/, '');
  }
  if (config.base && config.base !== '/') {
    config.base = config.base.replace(/\/$/, '');
    if (config.base[0] !== '/') {
      config.base = '/' + config.base;
    }
  }
  if (config.assetsDir[0] !== '/') {
    config.assetsDir = '/' + config.assetsDir;
  }

  if (config.pages?.include) {
    config.pages.include = config.pages.include
      .map((p: any) => {
        // Ensure all included page paths start with / or the base.
        if (config.base && !p.startsWith(config.base)) {
          return joinUrlParts(config.base, p);
        }
        if (p[0] === '/') return p;
        return `/${p}`;
      })
      .map((p: any) => {
        // Ensure all included page paths that do not end in wildcards
        // or extensions end with /
        if (path.extname(p)) return p;
        if (/\*$/.test(p)) return p;
        return `${p}/`;
      });
  }

  if (config.spa) {
    console.warn(
      'The SPA mode is being deprecated in favour of Underreact. Please visit https://github.com/ohmyray/underreact for more information.'
    );
    config.router.links = false;
    config.router.prefetch = false;
    config.router.progress = false;
    config.router.scrollRestoration = false;
  }

  if (options.prepareTemporaryDirectory !== false) {
    mkdirp.sync(config.cacheDir);
  }

  return config;
}

export default validateConfig;

function isAbsolutePath(value: any) {
  if (!isString(value)) {
    return false;
  }
  return path.isAbsolute(value);
}

function isArrayOf(itemCheck: any) {
  return (value: any) => Array.isArray(value) && value.every(itemCheck);
}

function isExistingFile(value: any) {
  if (!isString(value)) {
    return false;
  }
  return pathType.isFileSync(value);
}

function isExistingDirectory(value: any) {
  if (!isString(value)) {
    return false;
  }
  return pathType.isDirectorySync(value);
}

function isValidStylesheetItem(value: any) {
  if (Array.isArray(value)) {
    return value.every(isValidStylesheetItem);
  }
  if (!isString(value)) return false;
  return isAbsoluteUrl(value) || isAbsolutePath(value);
}

function isAbsolutePathToExistingFile(value: any) {
  return isAbsolutePath(value) && isExistingFile(value);
}

function isAbsolutePathToExistingDirectory(value: any) {
  return isAbsolutePath(value) && isExistingDirectory(value);
}

function isPostcssPlugin(value: any) {
  // PostCSS 7 plugins were functions; PostCSS 8 plugins are objects with a
  // postcssPlugin name (but legacy function plugins are still accepted).
  return (
    isFunction(value) || (isPlainObject(value) && isString(value.postcssPlugin))
  );
}

function isBabelSetting(value: any) {
  return isAbsolutePath(value) || isFunction(value);
}
