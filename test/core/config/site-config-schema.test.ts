import path from 'node:path';
import { Context } from 'cordis';
import { siteConfigSchema } from '../../../packages/core/src/config/site-config-schema';
import { normalizeSitePlugins } from '../../../packages/core/src/config/site-plugins';
import { loadSiteConfig } from '../../../packages/core/src/config/load-site-config';
import BatfishConfigService from '../../../packages/core/src/cordis/services/config';

const pagesDirectory = path.join(process.cwd(), 'test/core/config');

describe('SiteConfig Zod schema and named plugins', () => {
  test('validates top-level types and rejects unknown keys', () => {
    expect(siteConfigSchema.safeParse({ siteBasePath: '/docs' }).success).toBe(
      true
    );
    const unknown = siteConfigSchema.safeParse({ notAConfigKey: true });
    expect(unknown.success).toBe(false);
    const badType = siteConfigSchema.safeParse({ siteBasePath: 123 });
    expect(badType.success).toBe(false);
  });

  test('accepts grouped tool options and rejects unknown nested keys', () => {
    expect(
      siteConfigSchema.safeParse({
        webpack: {
          loaders: [{ test: /\\.txt$/ }],
          static: { stubComponents: ['/component.js'] },
          stats: true
        },
        babel: { plugins: ['/plugin.js'], presetEnv: { modules: false } },
        postcss: { plugins: [] },
        markdownOptions: { precompile: true }
      }).success
    ).toBe(true);
    expect(
      siteConfigSchema.safeParse({ webpack: { notAKey: true } }).success
    ).toBe(false);
    expect(siteConfigSchema.safeParse({ babel: { preset: [] } }).success).toBe(
      false
    );
    expect(
      siteConfigSchema.safeParse({ postcss: { plugin: [] } }).success
    ).toBe(false);
  });

  test('normalizes array and name-keyed plugins', () => {
    const component = function demo() {};
    const arrayEntries = normalizeSitePlugins([
      { plugin: component, config: { a: 1 } }
    ]);
    expect(arrayEntries).toHaveLength(1);
    const named = normalizeSitePlugins({
      demo: { plugin: component, config: { answer: 42 } }
    });
    expect(named).toHaveLength(1);
    expect((named as any).demo.config).toEqual({ answer: 42 });
    expect(Object.keys(named)).toEqual(['0']);
  });

  test('rejects non-object plugin entries', () => {
    expect(() => normalizeSitePlugins(['bad' as any])).toThrow(
      'plugins must be an array of Cordis plugins.'
    );
  });

  test('loads config through schema and exposes ConfigService contract', () => {
    const config = loadSiteConfig(
      {
        siteBasePath: '/docs',
        pagesDirectory,
        plugins: { demo: { plugin: function demo() {} } }
      },
      {
        projectDirectory: process.cwd(),
        validationOptions: { prepareTemporaryDirectory: false }
      }
    );
    expect(config.siteBasePath).toBe('/docs');
    expect(Array.isArray(config.plugins)).toBe(true);
    const ctx = new Context();
    const service = new BatfishConfigService(ctx, {
      rawConfig: {
        siteBasePath: '/docs',
        pagesDirectory,
        plugins: { demo: { plugin: function demo() {} } }
      },
      projectDirectory: process.cwd(),
      validationOptions: { prepareTemporaryDirectory: false }
    });
    expect(service.siteConfig).toBe(service.config);
    expect(service.get('siteBasePath')).toBe('/docs');
    expect(
      service.load(
        { siteBasePath: '/api', pagesDirectory },
        { validationOptions: { prepareTemporaryDirectory: false } }
      ).siteBasePath
    ).toBe('/api');
  });

  test('standard schema reports issues', async () => {
    const { createSiteConfigStandardSchema } = await import(
      '../../../packages/core/src/config/load-site-config'
    );
    const standard = createSiteConfigStandardSchema()['~standard'];
    const result = standard.validate({ siteBasePath: '/ok', pagesDirectory });
    expect('value' in result).toBe(true);
  });
});
