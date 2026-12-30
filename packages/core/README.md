# @israyyo/batfish-core

Core Node runtime for Batfish: configuration validation, Cordis services and
command plugins, Rspack configuration builders, stylesheet compilation, dev
server, static site build pipeline, and the Node API.

## Installation

Most users install the facade package instead:

```bash
npm install @israyyo/batfish
```

The core package is also usable directly, including subpath exports for
command modules:

```ts
import batfish from '@israyyo/batfish-core';
import start from '@israyyo/batfish-core/start';
import build from '@israyyo/batfish-core/build';
import serveStatic from '@israyyo/batfish-core/serve-static';
import writeBabelrc from '@israyyo/batfish-core/write-babelrc';

const emitter = build({ production: true }, process.cwd());
emitter.on('done', () => console.log('Built'));
```

## Public API

- `createApp(options)` creates a Cordis application with Batfish services and
  command plugins.
- `createCommandEmitter(options)` exposes a command as an event emitter.
- `start`, `build`, `serveStatic`, and `writeBabelrc` run the corresponding
  commands.
- Subpath exports include `batfish-log`, `progress`, `constants`,
  `get-loggable-error-message`, and `render-pretty-error-stack`.

See [`docs/node-api.md`](../../docs/node-api.md) and
[`docs/architecture.md`](../../docs/architecture.md) for details.

## Source layout

- `src/commands` — `start`, `build`, `serve-static`, and `write-babelrc` entry
  points.
- `src/config` — configuration validation, Babel/browserslist helpers, and
  `postcss/` plugins used by the stylesheet and HTML pipelines.
- `src/cordis` — Cordis composition root, split into `plugins/`, `services/`,
  and `helpers/`.
- `src/build` — static build pipeline grouped into `cache/` (build state, HTML
  and client artifact caches), `css/` (stylesheet compilation and CSS
  inlining), `html/` (page rendering and template cache fusion), `pages/` (page
  discovery, route manifest, generated modules), and `output/` (sitemap,
  non-page files, output/temp cleanup).
- `src/webpack` — Rspack configuration builders in `config/`, cache
  fingerprinting in `cache/`, plugins in `plugins/`, loaders, static stubs, and
  compilation/asset helpers in `utils/`.
- `src/server` — dev server, port helpers, and HTTP middleware.
- `src/watch` — filesystem watchers for CSS, context modules, and Rspack, plus
  targeted reload helpers.
- `src/shared` — cross-cutting helpers grouped into `errors/`, `fs/`,
  `logging/`, `time/`, `utils/`, and the shared `constants.ts` entry.

## Development

Run `node ../../scripts/build.ts core` from the repository root. This package
depends on `@israyyo/batfish-types` and `@israyyo/batfish-webpack`.
