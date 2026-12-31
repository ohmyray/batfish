# ADR 0024: Lightning CSS stylesheet minification

## Context

Production stylesheet compilation ran CSSO through PostCSS for every local
stylesheet, and development CSS inlining also loaded `postcss-csso`. Loading
and running the JavaScript CSSO pipeline adds tens of milliseconds per build
and per inline stylesheet pass.

## Decision

- Add `packages/core/src/build/css/minify-css.ts`, which minifies CSS with the
  native Lightning CSS `transform({ minify: true })` API.
- Production stylesheet compilation uses Lightning CSS per source file before
  concatenation, and omits the PostCSS CSSO plugin for that path. Builds that
  emit stylesheet source maps keep the existing PostCSS CSSO path to preserve
  source-map composition.
- Development inline CSS uses the same `minifyCss` helper.
- If the Lightning CSS native binary cannot be loaded or fails, `minifyCss`
  falls back to the existing `postcss-csso` pipeline so unsupported platforms
  still build.
- Page-specific CSS processed through the `react-helmet-postcss-loader` keeps
  the existing PostCSS plugin chain by default.
- Bump the CSS build cache version to `v2` so previously cached CSSO output is
  not reused as Lightning CSS output.

## Consequences

- Removes CSSO load/minify cost from the production stylesheet and development
  inline CSS hot paths, with a smaller minified stylesheet in the docs-site
  smoke build (39,959 bytes vs 44,210 bytes for the built CSS asset).
- Minified CSS byte layout changes (for example property ordering and quote
  normalization) while remaining semantically equivalent; snapshots and the
  build cache version are updated accordingly.
- Native Lightning CSS platform packages are installed as normal optional
  dependencies through the core package dependency.
