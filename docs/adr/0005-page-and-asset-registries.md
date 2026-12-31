# ADR 0005: PageRegistry and AssetRegistry services

## Context

P3 and P4 separated content, development, and production orchestration into
built-in plugins, but two extension points from the target architecture were
still implicit:

- Page discovery only lived inside `ContentPlugin`; third-party plugins could
  not contribute or override discovered pages without patching core files.
- Build output paths were known only to the service that wrote them; plugins
  had no typed way to inspect produced client assets, stylesheets, HTML pages,
  or the sitemap.

Both are synchronous/return-value interactions, so they belong in Cordis
services rather than events.

## Decision

- Add `BatfishPageRegistry` (`batfishPages`) as a core service:
  - `registerStrategy(name, strategy)` registers a discovery strategy in map
    order and returns an idempotent disposer.
  - `discover(config, options)` awaits strategies in registration order and
    merges their `Record<path, BatfishPageData>` results; a later strategy can
    add pages or override an earlier one.
  - `ContentPlugin` injects `batfishPages` and registers the built-in
    `filesystem` strategy inside `ctx.effect`, so unmounting the plugin removes
    the strategy and clears its caches.
  - `ContentPlugin.writeContextModule` and `getPagesData` resolve pages through
    `batfishPages.discover`; `writeContextModule` accepts a `discoverPages`
    callback while preserving its direct-call fallback for tests and legacy
    callers.
- Add `BatfishAssetRegistry` (`batfishAssetRegistry`) as a core service:
  - `register(asset)` stores a normalized output-relative path plus kind,
    source, and optional route; it returns an idempotent disposer.
  - `list(kind?)` returns copies filtered by asset kind; `clear()` empties the
    registry.
  - The service clears on `batfish/build/before` through `ctx.effect` and
    clears again on disposal.
  - `BatfishBuildOrchestrator` injects `batfishAssetRegistry` and records
    scanned files under the assets directory (`stylesheet` for the compiled CSS
    and `client` for the remaining files), rendered HTML pages with their route,
    and `sitemap.xml` after sitemap generation. The registry is informational:
    it does not change output paths or build ordering.

## Consequences

Plugins can now extend page discovery by registering a strategy through
`ctx.effect(() => ctx.batfishPages.registerStrategy(...))`, and can inspect
build outputs with `ctx.batfishAssetRegistry.list()` after a build. Both
registries are mounted by the kernel in every command profile because they
hold no business logic and are cheap; command-specific orchestration remains in
the production and development plugin sets.

The AssetRegistry currently records outputs produced by the standard build
pipeline. Public files copied from the pages directory and dynamically served
development files are not registered yet; they can be added by their owning
services without changing the registry contract.
