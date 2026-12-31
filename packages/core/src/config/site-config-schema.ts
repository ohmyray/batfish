import { z } from 'zod';

const webpackStaticConfigSchema = z
  .object({
    ignore: z.unknown().optional(),
    stubComponents: z.array(z.string()).optional()
  })
  .strict();

const webpackConfigSchema = z
  .object({
    loaders: z.array(z.record(z.string(), z.unknown())).optional(),
    plugins: z.array(z.unknown()).optional(),
    static: webpackStaticConfigSchema.optional(),
    clientTransform: z.unknown().optional(),
    staticTransform: z.unknown().optional(),
    stats: z.boolean().optional()
  })
  .strict();

const babelConfigSchema = z
  .object({
    plugins: z.array(z.unknown()).optional(),
    presets: z.array(z.unknown()).optional(),
    presetEnv: z.record(z.string(), z.unknown()).optional(),
    exclude: z.unknown().optional(),
    include: z.array(z.unknown()).optional()
  })
  .strict();

const postcssConfigSchema = z
  .object({
    plugins: z.unknown().optional()
  })
  .strict();

/**
 * Zod schema for the top-level SiteConfig input surface.
 *
 * Detailed filesystem and domain validation stays in `validateConfig`; this
 * schema defines the canonical key set and catches structural/type mistakes
 * early, including unknown configuration properties.
 */
export const siteConfigSchema = z
  .object({
    siteBasePath: z.string().optional(),
    siteOrigin: z.string().optional(),
    publicAssetsPath: z.string().optional(),
    applicationWrapperPath: z.string().optional(),
    stylesheets: z.array(z.unknown()).optional(),
    browserslist: z.union([z.string(), z.array(z.string())]).optional(),
    devBrowserslist: z
      .union([z.string(), z.array(z.string()), z.literal(false)])
      .optional(),
    pagesDirectory: z.string().optional(),
    outputDirectory: z.string().optional(),
    temporaryDirectory: z.string().optional(),
    dataSelectors: z.record(z.string(), z.unknown()).optional(),
    vendorModules: z.array(z.string()).optional(),
    hijackLinks: z.boolean().optional(),
    prefetchLinks: z.boolean().optional(),
    routeProgress: z.boolean().optional(),
    manageScrollRestoration: z.boolean().optional(),
    webpack: webpackConfigSchema.optional(),
    plugins: z
      .union([z.array(z.unknown()), z.record(z.string(), z.unknown())])
      .optional(),
    babel: babelConfigSchema.optional(),
    postcss: postcssConfigSchema.optional(),
    fileLoaderExtensions: z
      .union([z.array(z.string()), z.unknown()])
      .optional(),
    markdownOptions: z.record(z.string(), z.unknown()).optional(),
    pageSpecificCss: z.boolean().optional(),
    staticHtmlInlineDeferCss: z.boolean().optional(),
    includePromisePolyfill: z.boolean().optional(),
    inlineJs: z
      .array(
        z.object({
          filename: z.string(),
          uglify: z.boolean().optional()
        })
      )
      .optional(),
    production: z.boolean().optional(),
    developmentDevtool: z.union([z.string(), z.literal(false)]).optional(),
    productionDevtool: z.union([z.string(), z.literal(false)]).optional(),
    clearOutputDirectory: z.boolean().optional(),
    incremental: z.boolean().optional(),
    unprocessedPageFiles: z.array(z.string()).optional(),
    ignoreWithinPagesDirectory: z.array(z.string()).optional(),
    port: z.number().optional(),
    verbose: z.boolean().optional(),
    spa: z.boolean().optional(),
    sitemap: z
      .union([z.boolean(), z.record(z.string(), z.unknown())])
      .optional(),
    includePages: z.array(z.string()).optional()
  })
  .strict();

export type SiteConfigSchemaInput = z.infer<typeof siteConfigSchema>;
