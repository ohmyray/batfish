import validateConfig from './validate-config';
import type {
  BatfishConfig,
  BatfishConfigInput,
  BatfishValidationOptions
} from '@israyyo/batfish-types';

export interface LoadSiteConfigOptions {
  projectDirectory?: string;
  validationOptions?: BatfishValidationOptions;
}

/**
 * Validate a raw SiteConfig through Batfish's configuration validation
 * (including the Zod SiteConfig key/type schema).
 */
export function loadSiteConfig(
  rawConfig: BatfishConfigInput | null | undefined = {},
  options: LoadSiteConfigOptions = {}
): BatfishConfig {
  const raw = rawConfig || {};
  return options.validationOptions
    ? validateConfig(raw, options.projectDirectory, options.validationOptions)
    : validateConfig(raw, options.projectDirectory as any);
}

export function createSiteConfigStandardSchema() {
  return {
    '~standard': {
      version: 1 as const,
      vendor: 'batfish',
      validate(value: unknown) {
        try {
          const config = loadSiteConfig(value as BatfishConfigInput, {
            validationOptions: { prepareTemporaryDirectory: false }
          });
          return { value: config };
        } catch (error: any) {
          return {
            issues: (error?.messages || [String(error)]).map(
              (message: string) => ({
                message
              })
            )
          };
        }
      }
    }
  };
}
