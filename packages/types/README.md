# @israyyo/batfish-types

Shared TypeScript types, enums, constants, and event contracts for Batfish.

## Installation

```bash
npm install @israyyo/batfish-types
```

## Exports

- Runtime enums: `BatfishCommand`, `BatfishTarget`, `BatfishEvent`,
  `BatfishLifecycleEvent`, `BatfishErrorType`.
- Runtime constants: `constants` (default export and named export),
  `INLINE_CSS_MARKER`, `BATFISH_CSS_BASENAME`, `STATS_BASENAME`,
  `DATA_DIRECTORY`, `PAGE_EXT_GLOB`.
- Type-only exports for configuration, pages, compiler assets, Cordis service
  contracts, app handles, events, and CLI flags.

```ts
import {
  BatfishCommand,
  BatfishEvent,
  constants,
  type BatfishConfig,
  type BatfishConfigInput
} from '@israyyo/batfish-types';

const input: BatfishConfigInput = { production: true };
const command: BatfishCommand = BatfishCommand.Build;
```

The full generated API reference is in
[`docs/api/types.md`](../../docs/api/types.md).

## Development

Run `npm run build-docs` from the repository root after editing files under
`src`, or `node ../../scripts/build.ts types` to build this package only.
