# ADR 0031: PostCSS HTML selector module

## Context

`config/postcss/postcss-html-filter.ts` combined selector parsing and matching
with page filtering and direct CSS serialization. Selector descriptor caches,
pseudo stripping, page class/id/tag collection, requirement pre-checks, and
compiled complex-selector matching occupied more than half of the file and made
the filtering pipeline harder to scan or reuse.

## Decision

- Extract selector classification and matching into
  `packages/core/src/config/postcss/postcss-html-selector.ts`:
  - `collectPageInfo` builds per-page class/id/tag sets and element lists;
  - `getRuleSelectors` classifies rule selector lists with bounded caches;
  - `matchesDescriptor` handles simple, compound, and complex selector matches,
    including requirement pre-checks and cached per-page complex matches.
- Keep the PostCSS plugin wrapper, fast page filter, direct serializer, discard
  helpers, and source-map annotation handling in `postcss-html-filter.ts`; it
  imports the selector helpers instead of defining them inline.
- Add focused unit tests for page collection, selector classification and
  pseudo stripping, simple/compound/complex matching, result caching, and
  repeated rule selector descriptors.

## Consequences

- `postcss-html-filter.ts` drops from 758 to about 515 lines and keeps its
  public exports (`default` and `createCssHtmlFilter`) unchanged.
- Selector cache limits (10,000 entries), matching semantics, error messages,
  direct serialization path, and filtered CSS output remain identical.
