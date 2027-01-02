# Architecture

Batfish is a TypeScript monorepo organized into focused workspace packages. The
published `@israyyo/batfish` package remains the public facade, while shared
types, the Rspack runtime layer, the core Node runtime, and the CLI can be
consumed and evolved independently.

## Package graph

```text
@israyyo/batfish-types
        ^          ^          ^
        |          |          |
        |   @israyyo/batfish-webpack
        |          ^          |
        |          |          |
        |   @israyyo/batfish-core
        |          ^     ^    |
        |          |     |    |
        |   @israyyo/batfish-cli
        |          ^     |    |
        |          |     |    |
      @israyyo/batfish (facade and CLI binary)
```

- `@israyyo/batfish-types` has no dependency on the other Batfish packages.
- `@israyyo/batfish-webpack` depends only on `@israyyo/batfish-types`.
- `@israyyo/batfish-core` depends on `@israyyo/batfish-types` and
  `@israyyo/batfish-webpack`.
- `@israyyo/batfish-cli` depends on `@israyyo/batfish-core` and
  `@israyyo/batfish-types`.
- `@israyyo/batfish` re-exports the core API, constants, enums, and Rspack, and
  ships the `batfish` binary.

## Workspace layout

| Package                            | Path                           | Responsibility                                                                                                                                                                     |
| ---------------------------------- | ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@israyyo/batfish-types`           | `packages/types`               | Enums, constants, events, configuration/page/service/compiler/CLI interfaces and type aliases.                                                                                     |
| `@israyyo/batfish-webpack`         | `packages/webpack`             | Rspack client and static-render entries, HTML rendering, public browser modules (`prefix-url`, `route-to`, `route-change-listeners`, `with-location`), and runtime path discovery. |
| `@israyyo/batfish-core`            | `packages/core`                | Config validation, Cordis services and command plugins, Rspack config builders, stylesheet pipeline, dev server, static build pipeline, and the Node API.                          |
| `@israyyo/batfish-cli`             | `packages/cli`                 | Argument parsing, lazy command loading, progress output, error rendering, and CLI documentation generation.                                                                        |
| `@israyyo/batfish-plugin-docs-api` | `packages/plugin-docs-api`     | Cordis plugin generating Markdown API reference pages from source JSDoc and `docs/documentation.yml`; also exports the generator helpers used by CLI checks.                       |
| `@israyyo/batfish`                 | repository root (`src`, `bin`) | Public facade (`start`, `build`, `serveStatic`, `writeBabelrc`, `createApp`, constants, enums, `rspack`) and generated CLI shim.                                                   |

## Type system

`packages/types/src` is the single source of truth for public types:

- `enums.ts` defines `BatfishCommand`, `BatfishTarget`, `BatfishEvent`,
  `BatfishLifecycleEvent`, and `BatfishErrorType`.
- `constants.ts` exports frozen runtime constants and the default `constants`
  object compatibility export.
- `events.ts` defines legacy `EventEmitter` and Cordis event maps plus progress
  snapshots.
- `config.ts` defines `SiteConfigInput` (user-facing options),
  `SiteConfig` (validated options with defaults), deprecated
  `BatfishConfigInput`/`BatfishConfig` compatibility aliases, tool namespace
  group types, plugin hooks, and `BatfishAppOptions`.
- `pages.ts` defines route, page data, page module, context, and HTML rendering
  shapes.
- `compiler.ts` defines Rspack compiler stats and asset manifests.
- `services.ts` defines Cordis service contracts and `BatfishApp`.
- `cli.ts` defines parsed CLI flags and definitions.

Core service classes implement the contracts from `services.ts`. Cordis
augmentation lives in `packages/types/src/services.ts` and binds those
contracts to `Context` properties and typed lifecycle events.

API reference pages are generated from JSDoc comments in the source files by
the `@israyyo/batfish-plugin-docs-api` (`packages/plugin-docs-api`)
Cordis service plugin, configured by [`docs/documentation.yml`](./documentation.yml)
with a mapboxgldocs-style table of contents. `docs-site/batfish.config.mts`
loads the plugin so `docs:build` and `docs:dev` generate pages before the site
reads them; the plugin injects `batfishConfig` and `batfishReporter`, validates
its options through Cordis `Config` schema validation, and emits
`batfish/docs-api/generated` after every pass. A companion
`docs-site-prepare` plugin listens to that event and prepares the site pages;
in development the docs service watches `documentation.yml` and listed source
files. The plugin emits [`docs/api/types.md`](./api/types.md),
[`docs/node-api.md`](./node-api.md), and
[`docs/batfish-modules.md`](./batfish-modules.md), and `scripts/generate-docs.ts`
provides the `pnpm run build-docs` / `lint-docs` CLI wrapper.

## Source layout

All source files use kebab-case filenames, with one clear responsibility per
module. Each package is grouped by feature domain, and larger domains are split
into narrow subdirectories so related code stays together.

```text
packages/core/src/
├── commands/                  # start, build, serve-static, write-babelrc entry points
├── config/                    # config validation, Babel config, browsers
│   └── postcss/               # PostCSS plugins, HTML filtering, URL rewriting
├── cordis/                    # Cordis composition root
│   ├── plugins/               # command plugins
│   ├── services/              # runtime service implementations
│   └── helpers/               # lazy module and watcher event helpers
├── build/
│   ├── cache/                 # build state, HTML cache, client artifact cache
│   ├── css/                   # stylesheet compilation and CSS inlining
│   ├── html/                  # HTML page generation and template cache fusion
│   ├── pages/                 # page discovery, route manifest, generated modules
│   └── output/                # sitemap, non-page files, output/temp cleanup
├── server/                    # dev server, port helpers, HTTP middleware
├── watch/                     # CSS, context, Rspack watchers and targeted reload
├── webpack/
│   ├── config/                # Rspack base/client/static config builders
│   ├── cache/                 # persistent cache fingerprint
│   ├── plugins/               # AssetsManifestPlugin
│   ├── loaders/               # md-tag and React Helmet PostCSS loaders
│   ├── stubs/                 # static render stubs
│   └── utils/                 # compilation, stats, asset path helpers
└── shared/
    ├── errors/                # error types, wrapping, formatting
    ├── fs/                    # filesystem, globbing, atomic writes
    ├── logging/               # logging and progress output
    ├── time/                  # task timing helpers
    ├── utils/                 # URL, concurrency, hashing, front matter helpers
    └── constants.ts           # runtime constants

packages/webpack/src/
├── app/
│   ├── components/            # app shells, default 404 page, application wrapper
│   └── routing/               # router, page transitions, navigation helpers
├── entries/                   # browser and static-render Rspack entry modules
├── render/                    # HTML/static rendering and inline script rendering
├── public/                    # stable public browser modules (`@israyyo/batfish/modules/*`)
├── templates/                 # EJS HTML template
├── utils/                     # browser entry helpers
└── runtime-paths.ts           # absolute runtime entry paths exposed to core

test/
├── core/{build,commands,config,cordis,server,shared,watch,webpack}/
├── webpack/{app,public,render}/
├── cli/
├── docs-site/
├── fixtures/
└── test-util/
```

Package-root imports stay stable, and `@israyyo/batfish-core` keeps explicit
export-map entries for its documented legacy subpaths (`start`, `build`,
`serve-static`, `write-babelrc`, `batfish-log`, `progress`, `constants`,
`get-loggable-error-message`, `render-pretty-error-stack`) even though the
compiled files now live in grouped folders under `dist`.

## Build and declarations

`pnpm run build` runs `scripts/build.ts` in dependency order:

1. Babel compiles each package and the root facade from TypeScript/TSX to
   native ESM in `dist` (`babel.build.json` with `modules: false`). Root and
   workspace `package.json` files declare `"type": "module"`. Source relative
   imports stay extensionless; the build rewrites relative specifiers in the
   emitted JavaScript and `.d.ts` files to append `.js`, satisfying Node.js
   ESM resolution without a bundler.
2. TypeScript 7 emits `.d.ts` declarations for each package into its `dist`
   directory using per-package `tsconfig.build.json` files.
3. `packages/cli/dist/bin-shim.js` is copied to `bin/batfish.js` with executable
   permissions.
4. Compiled public browser modules are copied from
   `packages/webpack/dist/public` into the root `modules` directory for
   compatibility with `@israyyo/batfish/modules/*` imports.
5. The root facade is compiled to `dist/index.js` with `dist/index.d.ts`.

Generated page modules and data modules are written as ESM, and the static
renderer is emitted as `static-render-pages.mjs` with Rspack's module output
and loaded with a cache-busting dynamic `import()`. A few synchronous optional
dependencies that are still CommonJS-only are loaded lazily through
`createRequire(import.meta.url)` instead of changing their lazy-loading
behavior.

`packages/types` is built first so downstream declaration builds resolve
`@israyyo/batfish-types` from its emitted `dist/index.d.ts` through workspace
links.

## Runtime orchestration

- `@israyyo/batfish-core` exposes Cordis command plugins for `build`, `start`,
  `serve-static`, and `write-babelrc`. `createApp()` composes services and
  config/option plugins in dependency tiers derived from static `inject`
  metadata, mounting user and command plugins through the `batfishPlugins`
  service so Cordis fibers own their activation and cleanup;
  `createCommandEmitter()` bridges Cordis lifecycle events to the legacy
  `EventEmitter` API and links the emitter back to its app (`app`, `ctx`,
  `dispose`). Each app uses an isolated root `Context`, so multiple sites or
  tests can run concurrently without sharing services or disposal state.
- Services cover configuration (`batfishConfig`), plugin lifecycle
  (`batfishPlugins`), logging (`batfishReporter`), temporary workspaces
  (`batfishWorkspace`), Rspack compilation (`batfishWebpack`), styles
  (`batfishStylesheets`), generated pages and context modules
  (`batfishAssets`), HTML rendering (`batfishHtml`), page discovery and output
  asset registries (`batfishPages`, `batfishAssetRegistry`), async lifecycle
  broadcasts (`batfishEvents`), render, optimize, and eco stages
  (`batfishRender`, `batfishOptimize`, `batfishEco`), incremental build
  caches (`batfishBuildCache`), HTTP servers (`batfishServer`), file watching
  (`batfishWatcher`), and `.babelrc` generation (`batfishBabelrc`). `batfishPlugins` exposes `use`, `list`, `get`,
  `update`, `restart`, and `dispose`, and emits `batfish/plugins/change` with
  live fiber state descriptors. Plugins and services can declare Cordis
  `Config` Standard Schema validation; Cordis validates configuration before
  activation. Services own watcher/server cleanup via `ctx.effect()` and
  communicate through reporter/Cordis events (`batfish/reload`,
  `batfish/watch/first-compile`, and phase hooks such as
  `batfish/webpack/client-config`, `batfish/css/before`, `batfish/html/before`).
- `@israyyo/batfish-webpack` owns the runtime files referenced by generated
  Rspack configurations. Core obtains their absolute paths through
  `webpackRuntimePaths`, so core never hardcodes the webpack package build
  layout.
- `@israyyo/batfish-cli` runs as native ESM, loads configuration files with
  dynamic `import()`, and loads command modules lazily through
  `@israyyo/batfish-core` subpath exports to keep startup and `--help` fast.

## Development workflow

```bash
pnpm install
pnpm run lint
pnpm test
pnpm run build
pnpm run build-docs
```

When changing public types or enums:

1. Update the source under `packages/types/src` with JSDoc comments.
2. Run `pnpm run build-docs` to regenerate `docs/api/types.md`.
3. Run `pnpm run lint`, `pnpm test`, and `pnpm run build`.
4. Keep all five workspace package versions and the root facade version in sync.

## Publishing order

The workspace packages are versioned together. Publish in dependency order:

```bash
pnpm --filter @israyyo/batfish-types publish
pnpm --filter @israyyo/batfish-webpack publish
pnpm --filter @israyyo/batfish-plugin-docs-api publish
pnpm --filter @israyyo/batfish-core publish
pnpm --filter @israyyo/batfish-cli publish
pnpm publish
```

The root package depends on exact versions of the workspace packages, so publish
the dependency packages before the root facade.

## Automated release

The `Release` GitHub Actions workflow (`.github/workflows/release.yml`) publishes
a release when a version tag is pushed:

```bash
# Update all package versions and CHANGELOG.md first
git tag v3.0.0
git push origin v3.0.0
```

The workflow verifies that the tag matches the root package version, runs tests
and the build, publishes all six packages to npm in dependency order, and creates
a GitHub Release. Add an npm token with publish access to the `@israyyo` scope as
the repository secret `NPM_TOKEN` in GitHub Actions settings.

## Glossary and architecture decisions

- [Glossary](./glossary.md)
- [ADR 0001: RspackBridge compiler hook tap lifecycle](./adr/0001-rspack-bridge-tap-untap.md)
- [ADR 0002: BuildOrchestrator as a built-in plugin](./adr/0002-build-orchestrator-builtin-plugin.md)
- [ADR 0003: ContentPlugin as the first migrated business service](./adr/0003-content-plugin.md)
- [ADR 0004: Dev/Prod plugin composition with HMRBridge](./adr/0004-dev-prod-plugin-composition-and-hmr-bridge.md)
- [ADR 0005: PageRegistry and AssetRegistry services](./adr/0005-page-and-asset-registries.md)

## Kernel and BuildOrchestrator (P2)

The composition root is split into two layers:

- `packages/core/src/cordis/kernel.ts` — minimal kernel that creates the Cordis
  context, validates `SiteConfig`, mounts core services and built-in plugins,
  and exposes `runtime.start()`. It has no command-specific branches.
- `packages/core/src/cordis/command-registry.ts` — entry-layer command mapping
  and defaults (for example `build` production mode).

`BatfishBuildOrchestrator` (`batfishBuildOrchestrator`) is mounted as a
built-in plugin. The `batfish-build` command plugin only injects it and calls
`run()`. See [ADR 0002](./adr/0002-build-orchestrator-builtin-plugin.md).

## ContentPlugin (P3)

`ContentPlugin` (`batfishContent`) is the first business service built-in
plugin. It owns page discovery/context-module caches, resets build caches on
`batfish/build/before`, and clears listeners/resources when its fiber is
disposed. `BatfishWebpack` and `BatfishServer` inject `batfishContent`; webpack
config builders fall back to direct content calls only when used outside the
runtime. See [ADR 0003](./adr/0003-content-plugin.md).

## Dev/Prod composition and HMRBridge (P4)

The entry layer selects plugin sets per command: production mounts
`BatfishOutput` + `BatfishBuildOrchestrator`, while development mounts
`HMRBridge` + `DevServerPlugin`. `ContentPlugin` is shared. `HMRBridge`
serializes compilation notifications, computes targeted reload events, forwards
`batfish/reload` to the attached dev server, and cleans up on unmount.
`BatfishWatcher` passes `batfishWebpack`, `batfishRspack`, and `batfishContent`
into the watcher so development uses the same content and Rspack contracts as
production. See [ADR 0004](./adr/0004-dev-prod-plugin-composition-and-hmr-bridge.md).

## Registry services (P5)

Two core services provide return-value extension points without adding
business logic to the kernel:

- `batfishPages` (`BatfishPageRegistry`) stores page discovery strategies.
  `ContentPlugin` registers the built-in `filesystem` strategy inside its
  Cordis effect; plugins can register additional strategies in registration
  order to add or override pages, and `ContentPlugin` resolves context modules
  and `getPagesData` through the registry.
- `batfishAssetRegistry` (`BatfishAssetRegistry`) records build outputs by
  kind (`client`, `stylesheet`, `html`, `sitemap`, and future kinds). The
  production `BatfishBuildOrchestrator` registers scanned asset-directory
  files, rendered HTML pages with routes, and the generated sitemap; the
  registry clears on `batfish/build/before` and on disposal.

See [ADR 0005](./adr/0005-page-and-asset-registries.md).

## Event bus and render/eco plugins (P6)

- `batfishEvents` (`BatfishEventBus`) is a thin Cordis-backed event bus for
  extensible async lifecycle broadcasts. `on(event, handler)` returns an
  idempotent disposer, and `emit(event, ...args)` dispatches through Cordis
  `parallel` so every listener is awaited. Calls that need typed return values
  continue to use services; the bus is only for broadcast notifications.
- `RenderPlugin` provides `batfishRender`. It plans incremental page caches
  (`planPageCache`), wraps `batfishHtml.build`, normalizes optional render
  metadata, registers rendered HTML pages in `batfishAssetRegistry`, and emits
  `batfish/render/before|after` through the event bus. The underlying `batfishHtml` service and its
  `batfish/html/before|after` events remain for compatibility.
- `EcoPlugin` provides `batfishEco`. It generates the sitemap through
  `batfishOutput.generateSitemap`, registers the `sitemap.xml` asset, and emits
  `batfish/eco/before|after`.
- Production/default built-in composition is `[BatfishOutput, RenderPlugin,
OptimizePlugin, EcoPlugin, BatfishBuildOrchestrator]`; the development
  profile is unchanged.
  `BuildOrchestrator` delegates rendering to `batfishRender` and sitemap output
  to `batfishEco` instead of registering HTML/sitemap assets itself. See
  [ADR 0006](./adr/0006-event-bus-and-render-eco-plugins.md).

## Optimize stage plugin (P7)

- `OptimizePlugin` provides `batfishOptimize`. It owns post-render HTML
  optimizations: CSS inlining for rendered files and finalizing the incremental
  HTML page cache, emitting `batfish/optimize/before|after` through the event
  bus. See [ADR 0007](./adr/0007-optimize-plugin.md).
- `BuildOrchestrator` no longer calls `batfishHtml.inlineCss` or
  `html-cache.finalizeRenderedHtml` directly. It passes render metadata to
  `batfishOptimize.optimize` and keeps progress reporting and incremental build
  state in the orchestrator.

## Hybrid orchestration and build cache service (P8)

- The architecture uses a hybrid model: stage services handle ordered work
  that needs return values and error propagation, while `batfishEvents` only
  broadcasts lifecycle notifications for observation. See
  [ADR 0008](./adr/0008-hybrid-orchestration-and-build-cache.md).
- `batfishBuildCache` (`BatfishBuildCache`) owns partial build state checks and
  persistence plus cached client artifact save/restore. `BuildOrchestrator` no
  longer dynamically imports `build-state` or `client-artifact-cache`; it
  supplies build metadata and receives a normalized state-check summary.

## Page cache planning in RenderPlugin (P9)

- `RenderPlugin.planPageCache(input)` now owns reading `assets.json`, route
  manifest lookup, page-cache key computation, template-cache planning,
  completeness checks, and stale-cache pruning. It returns a typed
  `BatfishPageCachePlan` to the orchestrator. See
  [ADR 0009](./adr/0009-page-cache-planning-in-render-plugin.md).
- `BuildOrchestrator` no longer imports `html-cache` or reads `assets.json`
  directly; it passes build metadata to `batfishRender.planPageCache` and uses
  the returned plan for static compilation deferral and render options.

## Public asset registration in BatfishAssets (P10)

- `non-page-files.copy` returns the list of copied relative paths (including
  `pages.copy` and excluding junk files).
- `BatfishAssets.copy` registers those files in `batfishAssetRegistry` with
  `kind: 'public'` and `source: 'batfishAssets'`; `BatfishAssets.watch`
  registers files copied during development and removes entries when files are
  deleted. Registrations are cleared on `batfish/build/before` and when the
  service or watcher is disposed. See
  [ADR 0010](./adr/0010-public-asset-registration.md).

## Typed event signatures (P11)

- `BatfishCordisEventSignatures` in `packages/types/src/events.ts` is the
  single source of truth for lifecycle event signatures. The Cordis `Events`
  augmentation extends it, and `batfishEvents` uses it to infer handler
  parameter types for known events while still accepting extension event names
  with `any[]` arguments. See
  [ADR 0011](./adr/0011-typed-event-signatures.md).

## Asset registry path uniqueness (P12)

- `batfishAssetRegistry` stores assets keyed by normalized output-relative path.
  Registering the same path replaces the previous entry, and a disposer only
  removes its own registration if it is still current. See
  [ADR 0012](./adr/0012-asset-registry-path-uniqueness.md).

## Derived Cordis event payload map (P13)

- `BatfishCordisEventMap` is now derived from
  `BatfishCordisEventSignatures` as a mapped type over all event names. See
  [ADR 0013](./adr/0013-derived-cordis-event-payload-map.md).

## Extracted build progress tracker (P14)

- `cordis/helpers/build-progress.ts` now owns weighted progress weights,
  percentage clamping, completion reporting, and `logTask` start/finish timing
  notifications used by `BuildOrchestrator`. See
  [ADR 0014](./adr/0014-build-progress-tracker-helper.md).

## Compiled asset registration in BatfishAssets (P15)

- `BatfishAssets.registerCompiledAssets` owns scanning the compiled assets
  directory and registering client bundles and the stylesheet entry in
  `batfishAssetRegistry`. `BuildOrchestrator` no longer imports `fs`/`path` or
  scans output files directly. See
  [ADR 0015](./adr/0015-compiled-asset-registration-in-assets-service.md).

## Incremental build plan and dependency helpers (P16)

- `cordis/helpers/build-incremental.ts` now houses incremental state
  normalization (`createIncrementalBuildPlan`) and compiler dependency
  collection (`collectCompilerDependencies`). `BuildOrchestrator` delegates the
  incremental fast-path flags and client artifact cache key selection to the
  helper. See
  [ADR 0016](./adr/0016-build-incremental-helpers.md).

## Render preparation helper (P17)

- `cordis/helpers/build-render.ts` owns deciding whether static compilation
  can be skipped and assembling the page-cache restore options passed to
  `batfishRender.render`. `BuildOrchestrator` consumes the helper result and
  stays focused on stage execution. See
  [ADR 0017](./adr/0017-build-render-preparation-helper.md).

## Performance analysis plugin (P18)

- `PerformancePlugin` (`batfishPerformance`) records build stages, statuses,
  and metadata, computes the slowest stage, and emits `batfish/perf/report`.
  `BuildOrchestrator` reports stage boundaries through the typed service;
  verbose builds print the formatted performance summary while default output
  is unchanged. See
  [ADR 0018](./adr/0018-performance-analysis-plugin.md).

## Client bundle task helpers (P19)

- `cordis/helpers/build-client.ts` now owns browser bundle compilation
  (including preload ordering, stats persistence, incremental artifact saving)
  and cached client artifact restore fallback with performance stage statuses.
  `BuildOrchestrator` delegates both paths to these helpers. See
  [ADR 0019](./adr/0019-build-client-helpers.md).

## Build compilation helpers (P20)

- `cordis/helpers/build-compilation.ts` owns static bundle and stylesheet
  compilation with their `compile-static` / `css-compile` performance stages.
  `BuildOrchestrator` now keeps only notifications, dependency collection, and
  progress coordination around those tasks. See
  [ADR 0020](./adr/0020-build-compilation-helpers.md).

## Render outcome helper (P21)

- `cordis/helpers/build-render.ts` now also exports `createRenderOutcome`,
  which normalizes optional render results, reused-page notifications, and
  CSS-inline eligibility. `BuildOrchestrator` consumes this outcome after the
  measured `render-html` task. See
  [ADR 0021](./adr/0021-render-outcome-helper.md).

## Post-compilation output stages helper (P22)

- `cordis/helpers/build-output-stages.ts` now executes the ordered render,
  optimize/CSS-inline, optional sitemap, temp cleanup, and incremental
  build-state persistence stages, preserving their progress and performance
  boundaries. `BuildOrchestrator` delegates this block after compilation. See
  [ADR 0022](./adr/0022-build-output-stages-helper.md).

## Build compilation stages helper (P23)

- `cordis/helpers/build-compilation-stages.ts` now owns the compilation stage
  group: preload scheduling, client compile/cache restore, static/CSS
  compilation, asset copy/registration, page-cache planning, and deferred
  static handling. `BuildOrchestrator` delegates this group and remains a thin
  lifecycle/incremental coordinator. See
  [ADR 0023](./adr/0023-build-compilation-stages-helper.md).

## Lightning CSS stylesheet minification (P24)

- `cordis/helpers`-adjacent build CSS pipeline now uses
  `build/css/minify-css.ts`: Lightning CSS minifies production styles per
  source file before concatenation and development inline CSS, with
  `postcss-csso` retained as the source-map and native-binary fallback.
  `getPostcssPlugins(config, { minify: false })` omits CSSO when Lightning CSS
  owns minification. See
  [ADR 0024](./adr/0024-lightningcss-stylesheet-minification.md).

## Build lifecycle helper (P25)

- `cordis/helpers/build-lifecycle.ts` owns the remaining orchestration
  lifecycle: performance/progress setup, incremental state and up-to-date fast
  path, stage-helper invocation, and final event/notification/error handling.
  `BuildOrchestrator` is now a thin Cordis service adapter. See
  [ADR 0025](./adr/0025-build-lifecycle-helper.md).

## Cordis built-in component manifest (P26)

- `cordis/components.ts` is the single manifest for core service classes,
  shared/development/production plugin profiles, command entry plugins, and the
  public class re-export surface. `kernel.ts`, `command-registry.ts`, and
  `cordis/index.ts` consume it instead of duplicating composition lists. See
  [ADR 0026](./adr/0026-cordis-component-manifest.md).

## Dev server lifecycle helper (P27)

- `cordis/helpers/dev-server-lifecycle.ts` owns the development startup
  lifecycle: parallel port check/CSS/assets/webpack startup, dev server and HMR
  attachment, watcher registration, first-compile readiness gating, and
  idempotent cleanup. `DevServerPlugin` is reduced to a Cordis service adapter.
  See [ADR 0027](./adr/0027-dev-server-lifecycle-helper.md).

## CSS build cache module (P28)

- `build/css/css-build-cache.ts` now owns incremental CSS cache eligibility,
  key calculation, restore/save, and pruning; `compile-stylesheets.ts` keeps
  the compile/concatenate/write pipeline and delegates cache handling. See
  [ADR 0028](./adr/0028-css-build-cache-module.md).

## HTML cache keys module (P29)

- `build/cache/html-cache-keys.ts` owns cache key computation, cache root and
  page/template directory paths, placeholders, and CSS URL placeholder policy;
  `html-cache.ts` keeps page/template storage, restoration, finalization, and
  pruning while re-exporting the key API. See
  [ADR 0029](./adr/0029-html-cache-keys-module.md).

## Remote stylesheet module (P30)

- `build/css/remote-stylesheet.ts` owns remote stylesheet disk/in-memory
  caches, Cache-Control freshness, conditional HTTP downloads, and error
  reporting; `compile-stylesheets.ts` keeps compilation and concatenation and
  delegates remote fetching. See
  [ADR 0030](./adr/0030-remote-stylesheet-module.md).

## PostCSS HTML selector module (P31)

- `config/postcss/postcss-html-selector.ts` owns page class/id/tag collection,
  selector descriptor classification and caching, pseudo stripping, and
  simple/compound/complex selector matching; `postcss-html-filter.ts` keeps
  PostCSS plugin integration, direct serialization, discard semantics, and
  source-map annotation handling. See
  [ADR 0031](./adr/0031-postcss-html-selector-module.md).

## Grouped tool configuration options (P32)

- Tool options are grouped under `webpack`, `babel`, and `postcss`
  (`webpack.loaders`, `webpack.plugins`, `webpack.static.ignore`,
  `webpack.static.stubComponents`, `webpack.clientTransform`,
  `webpack.staticTransform`, `webpack.stats`, `babel.plugins`,
  `babel.presets`, `babel.presetEnv`, `babel.exclude`, `babel.include`, and
  `postcss.plugins`), while `jsxtremeMarkdownOptions` becomes
  `markdown`.
- `site-config-schema.ts` validates the nested groups strictly;
  `validate-config.ts` merges partial groups with grouped defaults. See
  [ADR 0032](./adr/0032-grouped-tool-config-options.md).

## Short canonical configuration names (P33)

- Top-level configuration names are shortened to VitePress/Vite/Rspack-style
  names (`base`, `origin`, `assetsDir`, `appWrapper`, `styles`, `browsers`,
  `devBrowsers`, `srcDir`, `outDir`, `cacheDir`, `data`, `vendor`,
  `assetsInclude`, `markdown`, `pageCss`, `inlineCss`, `promisePolyfill`,
  `emptyOutDir`), and related switches are grouped under `router`, `pages`,
  and `devtool`.
- The former flat names and the `normalize-config-input.ts` compatibility
  layer are removed; configuration is validated only against the canonical
  key set, so unknown old keys fail fast. See
  [ADR 0033](./adr/0033-short-canonical-config-names.md).

## Real HMR and lazy compilation (P34)

- Development client builds enable Rspack `HotModuleReplacementPlugin` and
  top-level `lazyCompilation` (imports only, base-aware trigger prefix).
  `HMRBridge.attachCompiler(compiler)` installs the lazy middleware on the dev
  server through `use(middleware)` before SSE/base/static handling, and compares
  route signatures to emit `hmr` or `reload` SSE events.
- Generated page modules and all four client entries use
  `import.meta.webpackHot` self-acceptance (strict ESM safe), with
  `setupBatfishHmr()` exposing `window.__batfishHmrHandler` for SSE-driven
  `hot.check(true)` and current-route refresh. React and Vue roots are reused
  across refreshes, while syntax errors keep the last good UI via
  `optimization.emitOnErrors: false`.
- React dev-server builds enable `@rspack/plugin-react-refresh` plus the SWC
  `jsc.transform.react.refresh` transform (or `react-refresh/babel` for custom
  Babel configs) when React >= 16.9 and the optional Fast Refresh packages are
  available through `batfishFramework`; state is preserved across page and
  component edits in standard and SPA modes. See
  [ADR 0034](./adr/0034-real-hmr-and-lazy-compilation.md).
