# ADR 0021: Render outcome normalization helper

## Context

`BuildOrchestrator` carried a group of mutable render-result variables and
branches for optional page-cache metadata, reused-page counts, notification
wording, and CSS-inline eligibility. The branching was only indirectly covered
by full build tests.

## Decision

- Extend `cordis/helpers/build-render.ts` with `createRenderOutcome`.
- The helper normalizes an optional `BatfishHtmlBuildResult` into render
  fields, reused-page count and notification text, `hasRenderedPages`, and
  `willInlineCss`, while accepting page-cache metadata only when a page cache
  was planned.
- `BuildOrchestrator` returns the `batfishRender.render` result from its
  measured `render-html` task, calls the helper once, then consumes the
  normalized outcome for notifications, progress, and `batfishOptimize.optimize`.

## Consequences

- Render result edge cases (missing result, partial arrays, clamped reused
  counts, plural/singular messages, page-cache metadata gating) are covered by
  focused unit tests.
- `BuildOrchestrator` removes seven mutable render-result variables and drops
  to about 442 lines.
- Existing notification order, progress completion, optimization options, and
  incremental cache behavior are unchanged.
