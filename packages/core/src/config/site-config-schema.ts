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

const vueConfigSchema = z
  .object({
    islands: z.boolean().optional()
  })
  .strict();

const routerConfigSchema = z
  .object({
    links: z.boolean().optional(),
    prefetch: z.boolean().optional(),
    progress: z.boolean().optional(),
    scrollRestoration: z.boolean().optional()
  })
  .strict();

const devtoolConfigSchema = z
  .object({
    development: z.union([z.string(), z.literal(false)]).optional(),
    production: z.union([z.string(), z.literal(false)]).optional()
  })
  .strict();

const pagesConfigSchema = z
  .object({
    include: z.array(z.string()).optional(),
    copy: z.array(z.string()).optional(),
    ignore: z.array(z.string()).optional()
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
    base: z.string().optional(),
    origin: z.string().optional(),
    assetsDir: z.string().optional(),
    appWrapper: z.string().optional(),
    styles: z.array(z.unknown()).optional(),
    browsers: z.union([z.string(), z.array(z.string())]).optional(),
    devBrowsers: z
      .union([z.string(), z.array(z.string()), z.literal(false)])
      .optional(),
    srcDir: z.string().optional(),
    outDir: z.string().optional(),
    cacheDir: z.string().optional(),
    data: z.record(z.string(), z.unknown()).optional(),
    vendor: z.array(z.string()).optional(),
    framework: z.enum(['react', 'vue']).optional(),
    vue: vueConfigSchema.optional(),
    router: routerConfigSchema.optional(),
    webpack: webpackConfigSchema.optional(),
    plugins: z
      .union([z.array(z.unknown()), z.record(z.string(), z.unknown())])
      .optional(),
    babel: babelConfigSchema.optional(),
    postcss: postcssConfigSchema.optional(),
    assetsInclude: z.union([z.array(z.string()), z.unknown()]).optional(),
    markdown: z.record(z.string(), z.unknown()).optional(),
    pageCss: z.boolean().optional(),
    inlineCss: z.boolean().optional(),
    promisePolyfill: z.boolean().optional(),
    inlineJs: z
      .array(
        z.object({
          filename: z.string(),
          uglify: z.boolean().optional()
        })
      )
      .optional(),
    production: z.boolean().optional(),
    devtool: devtoolConfigSchema.optional(),
    emptyOutDir: z.boolean().optional(),
    incremental: z.boolean().optional(),
    pages: pagesConfigSchema.optional(),
    host: z.string().optional(),
    port: z.number().optional(),
    strictPort: z.boolean().optional(),
    verbose: z.boolean().optional(),
    spa: z.boolean().optional(),
    sitemap: z
      .union([z.boolean(), z.record(z.string(), z.unknown())])
      .optional()
  })
  .strict();

export type SiteConfigSchemaInput = z.infer<typeof siteConfigSchema>;
