# ADR 0012: Asset registry path uniqueness

## Context

`batfishAssetRegistry` previously stored each registration under a fresh symbol
key, so registering the same output path twice produced duplicate entries. A
stale disposer could also delete a different registration if entries were later
keyed by path without identity checks.

## Decision

- Store assets in a `Map<string, AssetEntry>` keyed by the normalized
  output-relative path (backslashes converted to forward slashes).
- Registering an existing path replaces the previous entry while preserving
  insertion order.
- Each registration carries a symbol token. Its returned disposer removes the
  entry only if the stored token still matches, so stale disposers are no-ops
  and remain idempotent.
- `list(kind?)`, `clear()`, build-start clearing, and disposal behavior stay
  unchanged.

## Consequences

- Output assets are unique by path, matching the filesystem semantics of the
  output directory.
- Re-registering a public, client, or rendered file updates metadata instead of
  duplicating it, and old cleanup handles cannot remove newer entries.
- Rollback is local to `asset-registry.ts` and its test.
