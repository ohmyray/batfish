# @israyyo/batfish-plugin-docs-api

Cordis service plugin for Batfish that generates Markdown API reference pages
from section source JSDoc comments, using a `documentation.yml` table of
contents.

## Usage

Register the plugin in `batfish.config`:

```ts
import type { BatfishConfigInput } from '@israyyo/batfish';
import { docsApiPlugin } from '@israyyo/batfish-plugin-docs-api';

export default function config(): BatfishConfigInput {
  return {
    plugins: [
      {
        plugin: docsApiPlugin,
        config: {
          root: process.cwd()
        }
      }
    ]
  };
}
```

The plugin is implemented as a Cordis `Service` registered as
`batfishDocsApi`. It injects `batfishConfig` and `batfishReporter`, validates
its options through Cordis's `Config` Standard Schema support before
activation, and runs before the Batfish command so generated pages are ready
when the site reads its pages directory. During `batfish start`, it watches
`docs/documentation.yml` and the listed source files, regenerating on change.
Watcher cleanup is owned by the service through its `Service.init` disposer.

Options:

- `root`: repository root; defaults to the Batfish project directory.
- `configPath`: path to `documentation.yml`; defaults to `docs/documentation.yml`.
- `check`: fail when generated pages are stale instead of writing them.
- `watch`: override development watching (defaults to `true` for `start`).

Unknown options and invalid value types are rejected by Cordis with a
validation error before the service starts.

Each generation pass emits `batfish/docs-api/generated` with
`{ root, configPath, changed, result }`. Other plugins can consume the output
without callbacks:

```ts
const preparePlugin = {
  name: 'prepare-docs',
  inject: ['batfishDocsApi'],
  apply(ctx) {
    const sync = () => preparePages(ctx.batfishDocsApi.lastResult);
    sync();
    ctx.on('batfish/docs-api/generated', sync);
  }
};
```

You can also inject `batfishDocsApi` and call `generate()` to force a pass or
read `lastResult`.

The package also exports the generator helpers (`generateDocs`,
`buildDocFiles`, `parseJsDoc`, `formatMarkdownText`,
`extractExportsFromSource`, and `loadDocumentationConfig`) for CLI and test
usage.
