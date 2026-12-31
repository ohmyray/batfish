# ADR 0010: Public asset registration in BatfishAssets

## Context

`batfishAssetRegistry` tracked client bundles, stylesheets, rendered HTML,
and sitemap files, but files copied from the pages directory (for example
images, fonts, or documents) were not registered. Plugins querying output
assets could not discover public files, including files added or removed
during development.

## Decision

- `non-page-files.copy` returns the relative paths of copied files (excluding
  junk files and respecting `unprocessedPageFiles` and
  `ignoreWithinPagesDirectory`).
- `BatfishAssets.copy` registers copied paths in `batfishAssetRegistry` as
  `{ kind: 'public', source: 'batfishAssets', path }`, normalizing path
  separators to forward slashes.
- `BatfishAssets.watch` receives internal copy/delete hooks from the watcher,
  registers newly copied public files, and disposes the corresponding registry
  entry when a file is deleted.
- Registrations are cleared when a new build starts, when the watcher stops,
  and when the service is disposed. The public `BatfishAssetsContract` return
  types stay unchanged; mocked legacy `copy` implementations returning
  `undefined` remain supported.

## Consequences

- Build and development consumers can list all public output assets through
  the registry with the existing `list('public')` filter.
- Copy behavior with explicit globs now returns the actual copied file set,
  including matched non-page files, and remains compatible with existing
  snapshot/copy tests.
- Rollback is local: remove registration from `BatfishAssets` and restore the
  watcher hooks if public asset tracking is not needed.
