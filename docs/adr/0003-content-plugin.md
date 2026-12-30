# ADR 0003: ContentPlugin as the first migrated business service

## Context

P2 moved build coordination out of the kernel, but page discovery and context
module generation still lived as ad-hoc module state reachable through direct
imports. The Rspack config builders and the dev server each called content
functions independently, and content caches had no lifecycle tied to the
Cordis app or to a build start.

## Decision

- Add `ContentPlugin` as a built-in Cordis service plugin exposing the
  `batfishContent` token (`BatfishContentContract`).
- The plugin owns the `PagesDataCache`, `PageModuleContentCache`, and the
  in-flight context-module promise map. It exposes `writeContextModule` and
  `getPagesData`; these are the service calls consumers inject.
- Lifecycle is bound through `ctx.effect`: the plugin subscribes to
  `batfish/build/before` to reset per-build caches, and unmount removes the
  listener, clears caches, and disposes the service. `writeContextModule` emits
  `batfish/content/before` and `batfish/content/after` events for observers.
- `BatfishWebpack` and `BatfishServer` now declare `batfishContent` in their
  `static inject`, and pass the service into the webpack config builders and
  page-data reads respectively. The webpack config builders accept an optional
  content provider so direct unit calls keep the existing fallback path.
- Built-in plugins are mounted through `batfishPlugins.use` in the kernel's
  dependency-tier loader, so they are tracked and can be unmounted like user
  plugins.

## Consequences

The first inject -> effect -> unmount loop is covered by
`test/core/cordis/content-plugin.test.ts`: the service is resolved through
injection, context generation populates caches and emits lifecycle events,
`batfish/build/before` clears build caches, and disposing the plugin removes
`batfishContent` while clearing resources. `watch-context.ts` still calls the
content module directly and is intentionally left for the P4 dev/watch plugin
composition, where the watcher moves behind the same injected contract.
