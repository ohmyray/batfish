# ADR 0017: Render preparation helper

## Context

`BuildOrchestrator` still contained the nested branching for choosing between
restoring cached pages, restoring inline-CSS templates, or recompiling static
HTML, plus construction of the render options object. That decision logic is
independent from stage scheduling and was only covered indirectly through
build tests.

## Decision

- Add `cordis/helpers/build-render.ts` exporting
  `createRenderPreparation`.
- The helper takes optional page-cache options, route manifest entries,
  page/template completeness flags, inline-CSS policy, and deferral flag, and
  returns `{ skippedStaticCompilation, restoreTemplateCache, buildOptions? }`.
- `BuildOrchestrator` applies the result to progress/notifications, skips or
  runs `buildStatic`, and passes `buildOptions` to `batfishRender.render`.
- Existing restore precedence and notification text are preserved.

## Consequences

- Page/template cache restore decisions are unit-testable in five focused
  cases without orchestrating a build.
- `BuildOrchestrator` drops to about 421 lines and imports the shared
  `BatfishPageCacheOptions` type instead of duplicating its shape.
- Rollback is local: inline the branch and buildOptions construction back into
  the orchestrator and delete the helper and tests.
