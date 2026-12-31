import { isPlainObject } from '../shared/utils/helpers';

type LegacyConfigPath = readonly [legacyKey: string, path: readonly string[]];

const LEGACY_CONFIG_PATHS: readonly LegacyConfigPath[] = [
  ['webpackLoaders', ['webpack', 'loaders']],
  ['webpackPlugins', ['webpack', 'plugins']],
  ['webpackStaticIgnore', ['webpack', 'static', 'ignore']],
  ['webpackStaticStubReactComponent', ['webpack', 'static', 'stubComponents']],
  ['webpackConfigClientTransform', ['webpack', 'clientTransform']],
  ['webpackConfigStaticTransform', ['webpack', 'staticTransform']],
  ['webpackStats', ['webpack', 'stats']],
  ['babelPlugins', ['babel', 'plugins']],
  ['babelPresets', ['babel', 'presets']],
  ['babelPresetEnvOptions', ['babel', 'presetEnv']],
  ['babelExclude', ['babel', 'exclude']],
  ['babelInclude', ['babel', 'include']],
  ['postcssPlugins', ['postcss', 'plugins']],
  ['jsxtremeMarkdownOptions', ['markdownOptions']]
];

export interface NormalizedSiteConfigInput {
  config: Record<string, any>;
  errors: string[];
}

/**
 * Map legacy flat tool configuration keys onto the grouped `webpack`,
 * `babel`, and `postcss` namespaces. Conflicting canonical and legacy keys
 * are reported instead of silently picking one.
 */
export function normalizeSiteConfigInput(
  rawConfig: Record<string, any>
): NormalizedSiteConfigInput {
  const config: Record<string, any> = { ...rawConfig };
  const errors: string[] = [];

  for (const [legacyKey, path] of LEGACY_CONFIG_PATHS) {
    if (!Object.prototype.hasOwnProperty.call(config, legacyKey)) {
      continue;
    }
    const legacyValue = config[legacyKey];
    delete config[legacyKey];
    if (legacyValue === undefined) {
      continue;
    }

    let current = config;
    let blocked = false;
    for (let index = 0; index < path.length - 1; index++) {
      const segment = path[index];
      const parentPath = path.slice(0, index + 1).join('.');
      const existing = current[segment];
      if (existing === undefined) {
        current[segment] = {};
      } else if (!isPlainObject(existing)) {
        errors.push(
          `Cannot apply legacy option "${legacyKey}" because "${parentPath}" must be an object.`
        );
        blocked = true;
        break;
      } else {
        current[segment] = { ...existing };
      }
      current = current[segment];
    }
    if (blocked) {
      continue;
    }

    const leaf = path[path.length - 1];
    const canonicalPath = path.join('.');
    if (
      Object.prototype.hasOwnProperty.call(current, leaf) &&
      current[leaf] !== undefined
    ) {
      errors.push(
        `Configuration sets both "${canonicalPath}" and the legacy key "${legacyKey}". Keep only "${canonicalPath}".`
      );
      continue;
    }
    current[leaf] = legacyValue;
  }

  return { config, errors };
}
