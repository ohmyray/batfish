# ADR 0009: Page cache planning in RenderPlugin

## Context

`BuildOrchestrator` still contained the incremental HTML page-cache planning
block: reading `assets.json`, reading the route manifest, computing route and
template cache keys, checking cache completeness, and pruning stale entries.
That logic is tightly coupled to render semantics and `html-cache`, but the
orchestrator should coordinate stages rather than own HTML cache details.

## Decision

- Extend `BatfishRenderContract` with `planPageCache(input)`. The input carries
  the config, CSS filename, client chunk hashes, assets directory, inline-CSS
  decision, and whether static compilation can be deferred.
- `RenderPlugin.planPageCache` performs the planning previously inlined in the
  orchestrator and returns a typed `BatfishPageCachePlan`:
  `pageCache` (optional cache directory/keys/template settings), `routes`,
  `pageCacheComplete`, and `templateCacheComplete`.
- `BuildOrchestrator` delegates the whole block to `batfishRender.planPageCache`
  and no longer imports `html-cache` or reads `assets.json`. Existing
  `html-cache` exports remain unchanged for backward compatibility.

## Consequences

- Cache planning can be tested and evolved with the render stage without
  expanding orchestrator branches.
- The behavior is preserved: same call order, same pruning order, and same
  fallback when `assets.json` is missing or unreadable.
- Rollback is local: restore the planning block in the orchestrator and remove
  `planPageCache` from the render contract.
