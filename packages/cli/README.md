# @israyyo/batfish-cli

Command-line interface implementation for Batfish.

## Usage

The root `@israyyo/batfish` package exposes the `batfish` binary. This package
contains the CLI entry point, argument parser, and CLI documentation generator.

```bash
batfish --help
batfish build
batfish start --port 8080
```

Without `--config`, the CLI discovers `batfish.config.js`, `batfish.config.ts`,
`batfish.config.mts`, `batfish.config.mjs`, or `batfish.config.cjs` in
`process.cwd()`.

`parseCli` is exported for programmatic access to the same argument parsing
rules used by the executable:

```ts
import { parseCli } from '@israyyo/batfish-cli';

const cli = parseCli(['build', '--production', '--stats']);
```

## Development

Run `node ../../scripts/build.ts cli` from the repository root, then
`npm run write-cli-doc` from the root to refresh `docs/cli.md`. Command modules
from `@israyyo/batfish-core` are loaded lazily so `--help` and `--version` stay
fast.
