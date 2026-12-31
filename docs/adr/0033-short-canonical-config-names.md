# ADR 0033: Short canonical config names and grouped namespaces

## Context

ADR 0032 grouped tool-specific options under `webpack`, `babel`, and
`postcss`, but most top-level names still carried legacy Batfish wording and
verbose suffixes: `siteBasePath`, `siteOrigin`, `publicAssetsPath`,
`applicationWrapperPath`, `pagesDirectory`, `outputDirectory`,
`temporaryDirectory`, `stylesheets`, `browserslist`, `devBrowserslist`,
`dataSelectors`, `vendorModules`, `fileLoaderExtensions`, `markdownOptions`,
`pageSpecificCss`, `staticHtmlInlineDeferCss`, `includePromisePolyfill`,
`clearOutputDirectory`, `developmentDevtool`, `productionDevtool`,
`unprocessedPageFiles`, `ignoreWithinPagesDirectory`, `includePages`,
`hijackLinks`, `prefetchLinks`, `routeProgress`, and
`manageScrollRestoration`. These names diverged from the short top-level
names and namespaces used by VitePress, Vite, and Rspack.

## Decision

- Adopt short VitePress/Vite-style top-level names:
  - `siteBasePath` → `base`
  - `siteOrigin` → `origin`
  - `publicAssetsPath` → `assetsDir`
  - `applicationWrapperPath` → `appWrapper`
  - `stylesheets` → `styles`
  - `browserslist` → `browsers`
  - `devBrowserslist` → `devBrowsers`
  - `pagesDirectory` → `srcDir`
  - `outputDirectory` → `outDir`
  - `temporaryDirectory` → `cacheDir`
  - `dataSelectors` → `data`
  - `vendorModules` → `vendor`
  - `fileLoaderExtensions` → `assetsInclude`
  - `markdownOptions` → `markdown`
  - `pageSpecificCss` → `pageCss`
  - `staticHtmlInlineDeferCss` → `inlineCss`
  - `includePromisePolyfill` → `promisePolyfill`
  - `clearOutputDirectory` → `emptyOutDir`
- Group related behavioral options instead of prefixing each key:
  - `router.links` (`hijackLinks`), `router.prefetch` (`prefetchLinks`),
    `router.progress` (`routeProgress`), and `router.scrollRestoration`
    (`manageScrollRestoration`)
  - `pages.copy` (`unprocessedPageFiles`), `pages.include` (`includePages`),
    and `pages.ignore` (`ignoreWithinPagesDirectory`)
  - `devtool.development` (`developmentDevtool`) and `devtool.production`
    (`productionDevtool`)
- Keep `webpack.*`, `babel.*`, and `postcss.*` groups from ADR 0032.
- Remove the old flat names entirely: delete `LegacySiteConfigInput` and the
  `normalize-config-input` compatibility layer. Configuration is validated
  only against the canonical key set, so old keys fail fast as unknown
  configuration properties. The `writeBabelrc` legacy `outputDirectory` alias
  is removed as well.
- Resolve `router` and `devtool` with grouped defaults and make `pages` an
  optional-field group that always exists after validation, so runtime
  consumers read `config.router.links`, `config.devtool.production`, and
  `config.pages.copy` without fallback checks. `BatfishSelectedConfig` mirrors
  `base`, `origin`, and `router`.
- Align Node/service output naming with `outDir` for consistency with the
  canonical `outDir` field.

## Consequences

- The documented configuration surface is substantially shorter and follows
  familiar VitePress/Vite/Rspack conventions. Existing projects must migrate
  to the canonical names because the old keys are no longer accepted.
- `SiteConfigInput` and the generated API reference expose the canonical
  short names and new group interfaces (`BatfishRouterConfig`,
  `BatfishDevtoolConfig`, `BatfishPagesConfig` and their input variants).
- Tests cover partial group defaults, strict nested schema validation, and
  unknown-key rejection; docs, examples, docs-site snippets, and quick
  searches use the new names.
