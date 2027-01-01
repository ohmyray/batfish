# ADR 0004: Dev/Prod plugin composition with HMRBridge

## Context

P3 moved content handling into `ContentPlugin`, but development still ran
through a monolithic start plugin that wired the dev server, watcher callbacks,
and live reload directly. The webpack watcher also bypassed the runtime's
services: it imported the config builder, Rspack bridge, and context watcher
directly, and the page watcher kept its own caches. That made dev builds use a
different content path from production builds and risked stale live reload
state when compilations arrive quickly.

## Decision

- Entry-layer command composition now selects plugin sets instead of the
  kernel branching on command or environment:
  - production (`build` and the programmatic default):
    `[BatfishOutput, BatfishBuildOrchestrator]`;
  - development (`start`): `[HMRBridge, DevServerPlugin]`;
  - `serve-static` and `write-babelrc`: no extra orchestration plugins.
  `ContentPlugin` stays a shared built-in plugin mounted by the kernel.
- `DevServerPlugin` (`batfishDevServer`) owns the start pipeline previously in
  `start.ts`. `start.ts` is now a thin command plugin that injects
  `batfishDevServer` and calls `start()`.
- `HMRBridge` (`batfishHmr`) is a development-only service that:
  - attaches the dev server and forwards `batfish/reload` events to it;
  - serializes compilation notifications through a promise queue;
  - computes targeted reload events (`readDevReloadState` /
    `createTargetedReloadEvent`) and emits them through `batfish/reload`;
  - removes its listener, queue, and server reference when its fiber is
    disposed.
  `DevServerPlugin` attaches the server after startup, and the HMR baseline is
  retained even if a compilation finishes before attachment.
- `BatfishWatcher` now injects `batfishWebpack`, `batfishRspack`, and
  `batfishContent` and passes them as dependencies into `watchWebpack`, so
  development config creation goes through `BatfishWebpack`, compiler
  watching/html plugin creation goes through `BatfishRspackBridge`, and page
  context watching goes through `ContentPlugin.watchContext`. The direct
  imports remain only as fallbacks for legacy unit callers of `watchWebpack`.
- `ContentPlugin.watchContext` uses `ContentPlugin`'s own pages/page-module
  caches and registers the chokidar stop handle through `ctx.effect`.
- `DevServerPlugin` starts CSS and non-page-file watchers through
  `BatfishStylesheets.watch` and `BatfishAssets.watch`. `watchCss` accepts an
  injected compile function so CSS recompiles flow through
  `BatfishStylesheets.compile` (including its `batfish/css/before|after`
  events) instead of importing the compiler directly.
- `BatfishOutput` (`batfishOutput`) is the production-only plugin that owns
  final output tasks (`generateSitemap`, `cleanUpTempFiles`). The build
  orchestrator injects it instead of calling those services directly.

## Consequences

Build and dev no longer share orchestration code paths. A production app does
not mount `HMRBridge` or `DevServerPlugin`; a dev app does not mount
`BatfishBuildOrchestrator` or `BatfishOutput`. The real docs-api dev server was
verified against SSE live reload: editing `src/pages/index.tsx` emitted
`{"type":"reload","routes":["/docs-api/"]}`, and editing
`src/pages/api/notifications.md` emitted
`{"type":"reload","routes":["/docs-api/api/notifications/"]}` after the
`ContentPlugin` context watcher rewrote the context module. Editing
`src/styles.css` emitted `{"type":"css"}` and recompiled CSS in 18ms. Page
source files are watched by `watchContext` instead of Rspack so a deleted page
cannot race Rspack's watcher into importing a missing module; each
add/change/unlink rewrites the context or page module, and changed page
modules carry a `?batfish-watch=<version>` import query so Rspack re-reads the
page without watching the pages directory directly. Stopping the app closes
the dev server, watchers, and HMR listeners. `DevServerPlugin`
also owns the returned watcher/HMR cleanup handles: unmounting that plugin
alone stops the dev server, closes all watchers, and detaches `HMRBridge`
without waiting for full-app disposal. Watcher stop handles are once-guarded
and dev-server shutdown is idempotent, so later service-fiber disposal does
not stop resources twice.

## Update

Page-source watching, `?batfish-watch` module queries, and reload-only live updates described above were superseded by [ADR 0034](./0034-real-hmr-and-lazy-compilation.md), which adds Rspack HMR and lazy compilation while keeping `HMRBridge` as the dev-server/lazy-middleware coordinator.
