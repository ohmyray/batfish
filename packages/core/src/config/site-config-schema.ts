import { z } from 'zod';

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
    webpackLoaders: z.array(z.record(z.string(), z.unknown())).optional(),
    webpackPlugins: z.array(z.unknown()).optional(),
    plugins: z
      .union([z.array(z.unknown()), z.record(z.string(), z.unknown())])
      .optional(),
    webpackStaticIgnore: z.unknown().optional(),
    webpackStaticStubReactComponent: z.array(z.string()).optional(),
    babelPlugins: z.array(z.unknown()).optional(),
    babelPresets: z.array(z.unknown()).optional(),
    babelPresetEnvOptions: z.record(z.string(), z.unknown()).optional(),
    babelExclude: z.unknown().optional(),
    babelInclude: z.array(z.unknown()).optional(),
    postcssPlugins: z.unknown().optional(),
    fileLoaderExtensions: z
      .union([z.array(z.string()), z.unknown()])
      .optional(),
    jsxtremeMarkdownOptions: z.record(z.string(), z.unknown()).optional(),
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
    webpackConfigClientTransform: z.unknown().optional(),
    webpackConfigStaticTransform: z.unknown().optional(),
    port: z.number().optional(),
    verbose: z.boolean().optional(),
    spa: z.boolean().optional(),
    sitemap: z
      .union([z.boolean(), z.record(z.string(), z.unknown())])
      .optional(),
    webpackStats: z.boolean().optional(),
    includePages: z.array(z.string()).optional()
  })
  .strict();

export type SiteConfigSchemaInput = z.infer<typeof siteConfigSchema>;
