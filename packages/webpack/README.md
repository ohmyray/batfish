# @israyyo/batfish-webpack

Rspack runtime entries, loaders, HTML rendering helpers, and public browser
modules used by Batfish.

## Installation

```bash
npm install @israyyo/batfish-webpack
```

## Responsibilities

- Resolves runtime entry paths through `webpackRuntimePaths` so core can build
  client and static-render Rspack configurations without knowing this package's
  build layout.
- Provides client and static-render entry modules, the default 404 page, and
  the default application wrapper.
- Provides the EJS HTML template and public browser modules copied to the root
  package's `modules/` directory (`prefix-url`, `route-to`,
  `route-change-listeners`, `with-location`).
- Exposes `renderInlineJsScripts` for production inline script rendering.

```ts
import { webpackRuntimePaths } from '@israyyo/batfish-webpack';

console.log(webpackRuntimePaths.staticRenderPagesPath);
```

## Source layout

- `src/app/components` — app shells, default 404 page, and the default
  application wrapper.
- `src/app/routing` — router, page transitions, and navigation helpers.
- `src/entries` — browser entries and the static-render entry.
- `src/render` — HTML/static rendering and inline script rendering helpers.
- `src/public` — public browser modules copied to the root package's `modules/`
  directory. These filenames are part of the public API.
- `src/templates` — EJS HTML template.
- `src/utils` — browser entry helpers.
- `src/runtime-paths.ts` — absolute runtime entry paths exposed to core.

## Development

Run `node ../../scripts/build.ts webpack` from the repository root to build this
package. The package relies on `@israyyo/batfish-types` being built first.
