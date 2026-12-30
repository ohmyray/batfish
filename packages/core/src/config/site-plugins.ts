import type {
  BatfishCordisPlugin,
  BatfishPluginEntry
} from '@israyyo/batfish-types';

export type SitePluginInput = BatfishCordisPlugin[] | Record<string, any>;

function isPlainObject(value: unknown): value is Record<string, any> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function isPluginEntry(entry: unknown): entry is BatfishPluginEntry {
  return Boolean(
    entry &&
      typeof entry === 'object' &&
      !('apply' in entry) &&
      !(entry instanceof Function) &&
      'plugin' in entry
  );
}

export function getSitePluginComponent(entry: unknown): any {
  return isPluginEntry(entry) ? entry.plugin : entry;
}

export function getSitePluginName(entry: unknown): string {
  if (!entry) return '';
  if (isPluginEntry(entry)) {
    return (
      (entry as any).name ||
      (entry.plugin as any)?.name ||
      (entry.plugin as any)?.displayName ||
      ''
    );
  }
  return (entry as any).name || (entry as any).displayName || '';
}

/**
 * Normalize the `plugins` config input from either an array of Cordis plugin
 * entries or a name-keyed record. Named records keep their per-plugin config
 * accessible through the non-enumerable `plugins[name]` property on the result.
 */
export function normalizeSitePlugins(
  input: SitePluginInput | undefined
): BatfishCordisPlugin[] {
  if (input === undefined) return [];
  if (Array.isArray(input)) {
    for (const entry of input) {
      if (
        !entry ||
        (typeof entry !== 'object' && typeof entry !== 'function')
      ) {
        throw new TypeError('plugins must be an array of Cordis plugins.');
      }
    }
    return input.slice();
  }
  if (!isPlainObject(input)) {
    throw new TypeError('plugins must be an array of Cordis plugins.');
  }
  const normalized: any[] = [];
  for (const [name, value] of Object.entries(input)) {
    if (isPluginEntry(value)) {
      const entry: any = {
        name,
        plugin: value.plugin,
        config: value.config
      };
      normalized.push(entry);
    } else if (value && typeof value === 'object' && 'plugin' in value) {
      normalized.push({ name, ...(value as any) });
    } else if (value && typeof value === 'object' && 'apply' in value) {
      normalized.push({ name, plugin: value, config: undefined });
    } else if (typeof value === 'function') {
      normalized.push({ name, plugin: value, config: undefined });
    } else {
      throw new TypeError('plugins must be an array of Cordis plugins.');
    }
  }
  const result = normalized as any[];
  for (const entry of result) {
    const name = entry.name;
    if (name) {
      Object.defineProperty(entry, 'name', {
        value: name,
        enumerable: false,
        configurable: true
      });
      Object.defineProperty(result, name, {
        value: { plugin: entry.plugin, config: entry.config },
        enumerable: false,
        configurable: true
      });
    }
  }
  return result;
}
