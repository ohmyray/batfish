# ADR 0006: EventBus, RenderPlugin, and EcoPlugin

## Context

P5 added the page and output-asset registries, but the build orchestrator still
called the HTML renderer and sitemap generator directly and registered their
output assets itself. Plugins also had no awaitable broadcast channel for
extensible async lifecycle notifications: `ctx.emit` is synchronous and does
not wait for listeners to finish.

## Decision

- Add `BatfishEventBus` (`batfishEvents`) with the minimal contract
  `on(event, handler): Disposer` and `emit(event, ...args): Promise<void>`.
  `on` delegates to Cordis hooks and returns an idempotent disposer; `emit`
  uses Cordis parallel dispatch so async listeners are awaited and listener
  errors surface as an `AggregateError`. The bus is intentionally only for
  broadcasts; return-value calls stay on typed services.
- Extract the render stage into `RenderPlugin` (`batfishRender`). It injects
  `batfishHtml`, `batfishAssetRegistry`, and `batfishEvents`, invokes the HTML
  renderer with the optional incremental render options, registers rendered
  pages as `html` assets, and emits `batfish/render/before|after`. The
  existing `batfishHtml` service and `batfish/html/before|after` events remain
  as the low-level renderer compatibility layer.
- Extract sitemap generation into `EcoPlugin` (`batfishEco`). It delegates to
  `batfishOutput.generateSitemap`, registers the `sitemap.xml` asset, and emits
  `batfish/eco/before|after`. Failed generation does not register an asset.
- Built-in production/default composition becomes `[BatfishOutput,
  RenderPlugin, EcoPlugin, BatfishBuildOrchestrator]`. Development still mounts
  only `[HMRBridge, DevServerPlugin]`; dev page rendering continues to use the
  live server path.
- `BuildOrchestrator` injects `batfishRender` and `batfishEco` and no longer
  constructs HTML build arguments, registers HTML assets, or registers the
  sitemap asset. Compilation, incremental state, CSS inlining, and cleanup stay
  in the orchestrator until the remaining optimize stage is extracted.

## Consequences

- Render and sitemap plugins can be replaced, unmounted, or observed through
  typed lifecycle events without touching the orchestrator.
- The public `BatfishHtmlContract.build` now returns
  `BatfishHtmlBuildResult | undefined` and accepts optional `BatfishRenderOptions`;
  existing callers that ignore the result remain compatible.
- Rollback is local: remove the two plugins from the production profile and
  restore the direct `batfishHtml.build` / `batfishOutput.generateSitemap`
  calls and asset registrations in the orchestrator. No old service was
  deleted.
