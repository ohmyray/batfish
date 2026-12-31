# ADR 0018: Performance analysis plugin

## Context

Build performance was previously measured with ad-hoc scripts and manual log
parsing. Stage timings lived only in human-readable notifications, so plugins
could not inspect structured measurements, cache/skip outcomes were not
recorded, and slowest-stage analysis was manual.

## Decision

- Add a built-in `PerformancePlugin` (`batfishPerformance`) to the production
  plugin set and to the default built-in profile:
  - `beginBuild`, `startStage`, `measureStage`, `recordStage`, `finishBuild`,
    `getReport`, and `formatReport` form `BatfishPerformanceContract`.
  - The plugin stores stage records (`name`, `durationMs`, `status`,
    optional `metadata`), computes total stage time and the slowest stage, and
    formats a concise summary.
  - `finishBuild` publishes a typed `batfish/perf/report` event through
    `batfishEvents`. Observer failures are ignored so performance reporting
    cannot fail a build.
  - When `config.verbose` is enabled, the plugin also notifies the formatted
    report. Default builds keep their existing output unchanged.
- `BuildOrchestrator` injects `batfishPerformance`, starts a build context,
  and wraps stage boundaries with `measureStage` (or `startStage` for cache
  restore outcomes). Representative stages include `bundle-client`,
  `compile-static`, `css-compile`, `copy-assets`, `render-html`,
  `optimize-html`, `generate-sitemap`, and `save-build-state`; incremental
  cache restore/skip decisions use `cached` or `skipped` statuses.
- Failed measured stages are recorded with `failed` status before rethrowing.
  `finishBuild` is also finalized from the orchestrator error path.

## Consequences

- Performance analysis is a replaceable/observable Cordis plugin rather than
  ad-hoc measurement code, while build ordering remains in the orchestrator.
- `--verbose` builds expose a structured stage breakdown, and programmatic
  consumers can inject `batfishPerformance` or subscribe to
  `batfish/perf/report`.
- Instrumentation adds explicit stage boundaries to the orchestrator; stage
  categories are consistent and testable through the plugin service.
