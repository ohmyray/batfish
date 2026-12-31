# ADR 0032: Grouped tool configuration options

> Note: the canonical naming was further refined and all legacy flat-key compatibility aliases and normalization were removed in [ADR 0033](./0033-short-canonical-config-names.md).

## Context

Batfish exposed tool-specific options as flat top-level properties whose names
repeated the tool prefix: `webpackLoaders`, `webpackPlugins`,
`webpackStaticIgnore`, `webpackStaticStubReactComponent`,
`webpackConfigClientTransform`, `webpackConfigStaticTransform`, `webpackStats`,
`babelPlugins`, `babelPresets`, `babelPresetEnvOptions`, `babelExclude`,
`babelInclude`, and `postcssPlugins`. The exported Markdown option also kept
the legacy vendor name `jsxtremeMarkdownOptions`. The repeated prefixes made
configuration verbose and hard to scan.

## Decision

- Group Webpack options under `webpack`:
  - `webpackLoaders` → `webpack.loaders`
  - `webpackPlugins` → `webpack.plugins`
  - `webpackStaticIgnore` → `webpack.static.ignore`
  - `webpackStaticStubReactComponent` → `webpack.static.stubComponents`
  - `webpackConfigClientTransform` → `webpack.clientTransform`
  - `webpackConfigStaticTransform` → `webpack.staticTransform`
  - `webpackStats` → `webpack.stats`
- Group Babel options under `babel`:
  - `babelPlugins` → `babel.plugins`
  - `babelPresets` → `babel.presets`
  - `babelPresetEnvOptions` → `babel.presetEnv`
  - `babelExclude` → `babel.exclude`
  - `babelInclude` → `babel.include`
- Group PostCSS options under `postcss`:
  - `postcssPlugins` → `postcss.plugins`
- Rename `jsxtremeMarkdownOptions` to `markdownOptions` without nesting it.
- Keep canonical resolved interfaces as `SiteConfig` and `SiteConfigInput`;
  retain `BatfishConfig` and `BatfishConfigInput` as deprecated aliases, and
  keep the legacy flat keys in `LegacySiteConfigInput` with `@deprecated` JSDoc.
- Accept legacy flat keys at load time through `normalizeSiteConfigInput`,
  which rewrites them to grouped paths before schema validation. Setting the
  same option in both grouped and legacy form is a configuration error, as is
  applying a legacy key when its parent path is not an object. Undefined legacy
  keys are ignored.
- Validate grouped options with strict nested Zod schemas and deep-merge
  user-provided groups with grouped defaults so partial groups retain sibling
  defaults.

## Consequences

- New configurations use shorter, namespace-grouped names while existing
  projects continue to work through the compatibility layer.
- `validateConfig` resolves to `SiteConfig`, and `site-config-schema.ts`
  rejects unknown keys inside grouped objects.
- Runtime consumers, CLI `--stats`, examples, docs, and docs-site read the
  grouped fields; tests cover mapping, conflict errors, invalid parent paths,
  partial-group defaults, legacy equivalence, and nested unknown-key rejection.
