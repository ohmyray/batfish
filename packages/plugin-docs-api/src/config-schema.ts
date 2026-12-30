import type { DocsApiPluginOptions } from './plugin.ts';

/** Validation result shape compatible with Standard Schema V1. */
type DocsApiConfigValidation =
  | { value: DocsApiPluginOptions }
  | { issues: { message: string }[] };

const allowedOptions = new Set(['root', 'configPath', 'check', 'watch']);

/**
 * Standard Schema V1 schema used by Cordis to validate `docsApiPlugin` config
 * before the service is instantiated. Unknown keys and wrong value types are
 * reported through Cordis `ValidationError`s.
 */
export const docsApiConfigSchema = {
  '~standard': {
    version: 1 as const,
    vendor: 'batfish-plugin-docs-api',
    validate(value: unknown): DocsApiConfigValidation {
      if (value === undefined || value === null) return { value: {} };
      if (typeof value !== 'object' || Array.isArray(value)) {
        return {
          issues: [{ message: 'docsApiPlugin config must be an object' }]
        };
      }
      const input = value as Record<string, unknown>;
      for (const key of Object.keys(input)) {
        if (!allowedOptions.has(key)) {
          return {
            issues: [
              {
                message: `Unknown docsApiPlugin option "${key}"`
              }
            ]
          };
        }
      }
      const config: DocsApiPluginOptions = {};
      for (const key of ['root', 'configPath'] as const) {
        const entry = input[key];
        if (entry === undefined) continue;
        if (typeof entry !== 'string') {
          return {
            issues: [{ message: `docsApiPlugin "${key}" must be a string` }]
          };
        }
        config[key] = entry;
      }
      for (const key of ['check', 'watch'] as const) {
        const entry = input[key];
        if (entry === undefined) continue;
        if (typeof entry !== 'boolean') {
          return {
            issues: [{ message: `docsApiPlugin "${key}" must be a boolean` }]
          };
        }
        config[key] = entry;
      }
      return { value: config };
    }
  }
};
