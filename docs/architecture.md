# Architecture

Batfish is a TypeScript monorepo organized into focused workspace packages. The
published `@israyyo/batfish` package remains the public facade, while shared
types, the Rspack runtime layer, the core Node runtime, and the CLI can be
consumed and evolved independently.

## Package graph

```text
@israyyo/batfish-types
        ^          ^          ^
        |          |          |
        |   @israyyo/batfish-webpack
        |          ^          |
        |          |          |
        |   @israyyo/batfish-core
        |          ^     ^    |
        |          |     |    |
        |   @israyyo/batfish-cli
        |          ^     |    |
        |          |     |    |
      @israyyo/batfish (facade and CLI binary)
```

- `@israyyo/batfish-types` has no dependency on the other Batfish packages.
- `@israyyo/batfish-webpack` depends only on `@israyyo/batfish-types`.
- `@israyyo/batfish-core` depends on `@israyyo/batfish-types` and
  `@israyyo/batfish-webpack`.
- `@israyyo/batfish-cli` depends on `@israyyo/batfish-core` and
  `@israyyo/batfish-types`.
- `@israyyo/batfish` re-exports the core API, constants, enums, and Rspack, and
  ships the `batfish` binary.

## Workspace layout

| Package                    | Path                           | Responsibility                                                                                                                                                                     |
| -------------------------- | ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@israyyo/batfish-types`   | `packages/types`               | Enums, constants, events, configuration/page/service/compiler/CLI interfaces and type aliases.                                                                                     |
| `@israyyo/batfish-webpack` | `packages/webpack`             | Rspack client and static-render entries, HTML rendering, public browser modules (`prefix-url`, `route-to`, `route-change-listeners`, `with-location`), and runtime path discovery. |
| `@israyyo/batfish-core`    | `packages/core`                | Config validation, Cordis services and command plugins, Rspack config builders, stylesheet pipeline, dev server, static build pipeline, and the Node API.                          |
| `@israyyo/batfish-cli`     | `packages/cli`                 | Argument parsing, lazy command loading, progress output, error rendering, and CLI documentation generation.                                                                        |
| `@israyyo/batfish`         | repository root (`src`, `bin`) | Public facade (`start`, `build`, `serveStatic`, `writeBabelrc`, `createApp`, constants, enums, `rspack`) and generated CLI shim.                                                   |

## Type system

`packages/types/src` is the single source of truth for public types:

- `enums.ts` defines `BatfishCommand`, `BatfishTarget`, `BatfishEvent`,
  `BatfishLifecycleEvent`, and `BatfishErrorType`.
- `constants.ts` exports frozen runtime constants and the default `constants`
  object compatibility export.
- `events.ts` defines legacy `EventEmitter` and Cordis event maps plus progress
  snapshots.
- `config.ts` defines `BatfishConfigInput` (user-facing options),
  `BatfishConfig` (validated options with defaults), plugin hooks, and
  `BatfishAppOptions`.
- `pages.ts` defines route, page data, page module, context, and HTML rendering
  shapes.
- `compiler.ts` defines Rspack compiler stats and asset manifests.
- `services.ts` defines Cordis service contracts and `BatfishApp`.
- `cli.ts` defines parsed CLI flags and definitions.

Core service classes implement the contracts from `services.ts`. Cordis
augmentation lives in `packages/types/src/services.ts` and binds those
contracts to `Context` properties and typed lifecycle events.

The generated API reference for every enum, constant, interface, and type alias
is [`docs/api/types.md`](./api/types.md). It is produced from the TypeScript
source by `scripts/generate-docs.ts`.

## Source layout

All source files use kebab-case filenames, with one clear responsibility per
module. Internal packages are grouped by layer so related code stays together
instead of accumulating in a flat `src` directory.

```text
packages/core/src/
├── commands/          # start, build, serve-static, write-babelrc entry points
├── config/            # config validation, Babel/PostCSS/Rspack config helpers
├── webpack/           # Rspack config builders, loaders, static stubs
├── build/             # HTML generation, CSS inlining, sitemap, generated modules
├── server/            # dev server, port helpers, HTTP middleware
├── watch/             # CSS, context, and Rspack watchers
├── shared/            # constants, errors, logging, progress, shared helpers
└── cordis/            # Cordis plugins and service implementations

packages/webpack/src/
├── app/               # router, page transition, app components, wrapper
├── entries/           # browser and static-render Rspack entry modules
├── render/            # HTML/static rendering and inline script rendering
├── public/            # stable public browser modules (`@israyyo/batfish/modules/*`)
├── templates/         # EJS HTML template
└── runtime-paths.ts   # absolute runtime entry paths exposed to core
```

Package-root imports stay stable, and `@israyyo/batfish-core` keeps explicit
export-map entries for its documented legacy subpaths (`start`, `build`,
`serve-static`, `write-babelrc`, `batfish-log`, `progress`, `constants`,
`get-loggable-error-message`, `render-pretty-error-stack`) even though the
compiled files now live in grouped folders under `dist`.

## Build and declarations

`npm run build` runs `scripts/build.ts` in dependency order:

1. Babel compiles each package and the root facade from TypeScript/TSX to
   CommonJS in `dist` (`babel.build.json`). Default-only modules are flattened
   with `babel-plugin-add-module-exports` to preserve the existing Node
   `require()` API.
2. TypeScript 7 emits `.d.ts` declarations for each package into its `dist`
   directory using per-package `tsconfig.build.json` files.
3. `packages/cli/dist/bin-shim.js` is copied to `bin/batfish.js` with executable
   permissions.
4. Compiled public browser modules are copied from
   `packages/webpack/dist/public` into the root `modules` directory for
   compatibility with `@israyyo/batfish/modules/*` imports.
5. The root facade is compiled to `dist/index.js` with `dist/index.d.ts`.

`packages/types` is built first so downstream declaration builds resolve
`@israyyo/batfish-types` from its emitted `dist/index.d.ts` through workspace
links.

## Runtime orchestration

- `@israyyo/batfish-core` exposes Cordis command plugins for `build`, `start`,
  `serve-static`, and `write-babelrc`. `createApp()` composes services and
  command plugins in dependency tiers derived from static `inject` metadata;
  `createCommandEmitter()` bridges Cordis lifecycle events to the legacy
  `EventEmitter` API and links the emitter back to its app (`app`, `ctx`,
  `dispose`). Each app uses an isolated root `Context`, so multiple sites or
  tests can run concurrently without sharing services or disposal state.
- Services cover configuration (`batfishConfig`), logging (`batfishReporter`),
  temporary workspaces (`batfishWorkspace`), Rspack compilation
  (`batfishWebpack`), stylesheets (`batfishStylesheets`), generated pages and
  context modules (`batfishAssets`), HTML rendering (`batfishHtml`), HTTP
  servers (`batfishServer`), file watching (`batfishWatcher`), and `.babelrc`
  generation (`batfishBabelrc`). Services own watcher/server cleanup via
  `ctx.effect()` and communicate through reporter/Cordis events
  (`batfish/reload`, `batfish/watch/first-compile`, and phase hooks such as
  `batfish/webpack/client-config`, `batfish/css/before`, `batfish/html/before`).
- `@israyyo/batfish-webpack` owns the runtime files referenced by generated
  Rspack configurations. Core obtains their absolute paths through
  `webpackRuntimePaths`, so core never hardcodes the webpack package build
  layout.
- `@israyyo/batfish-cli` loads command modules lazily through
  `@israyyo/batfish-core` subpath exports to keep startup and `--help` fast.

## Development workflow

```bash
npm install
npm run lint
npm test
npm run build
npm run build-docs
```

When changing public types or enums:

1. Update the source under `packages/types/src` with JSDoc comments.
2. Run `npm run build-docs` to regenerate `docs/api/types.md`.
3. Run `npm run lint`, `npm test`, and `npm run build`.
4. Keep all four workspace package versions and the root facade version in sync.

## Publishing order

The workspace packages are versioned together. Publish in dependency order:

```bash
npm publish -w @israyyo/batfish-types
npm publish -w @israyyo/batfish-webpack
npm publish -w @israyyo/batfish-core
npm publish -w @israyyo/batfish-cli
npm publish
```

The root package depends on exact versions of the workspace packages, so publish
the dependency packages before the root facade.
