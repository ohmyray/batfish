# ADR 0015: Compiled asset registration in BatfishAssets

## Context

`BuildOrchestrator` still contained a synchronous directory scan that
registered compiled client bundles and the stylesheet entry in
`batfishAssetRegistry`, and it imported `fs`/`path` only for that scan. This is
asset bookkeeping rather than build stage coordination.

## Decision

- Add `BatfishAssetsContract.registerCompiledAssets(options)` accepting
  `outputDirectory`, `assetsDirectory`, and an optional `cssFilename`.
- Move the synchronous directory walk, sorting, output-relative path
  normalization, and client/stylesheet registration into `BatfishAssets`.
- Keep registration synchronous to preserve build timing and the existing
  build-command test scheduling assumptions.
- `BuildOrchestrator` calls `ctx.batfishAssets.registerCompiledAssets` and no
  longer imports `fs`, `path`, or `toOutputRelativePath`.

## Consequences

- Compiled asset bookkeeping now lives beside public asset registration in the
  assets service, and the orchestrator (470 lines) focuses on stage order.
- Public contract gains a typed options interface and method; existing behavior
  is preserved.
- Rollback is local: restore the scan helper in the orchestrator and remove the
  contract method.
