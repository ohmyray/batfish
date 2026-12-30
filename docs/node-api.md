# Node API

Programmatic Batfish APIs for starting, building, serving, and configuring sites from Node.js. Command helpers accept an optional `BatfishConfigInput` configuration object (see [Configuration](./configuration.md)) and an optional absolute `projectDirectory` used to resolve project defaults such as [`pagesDirectory`](./configuration.md#pagesdirectory). `writeBabelrc` accepts its own output options instead of `projectDirectory` as the second argument.

*This page is generated from TypeScript source JSDoc comments by `npm run build-docs`. Do not edit it by hand; update the source comments and regenerate it.*

## Command helpers

Command entry points exported by `@israyyo/batfish-core` and the `@israyyo/batfish` facade.

### `start`

Start a Batfish development server with live reload.

Returns a legacy `EventEmitter` that emits `notification` events with human-readable log messages and `error` events when startup fails. The returned emitter is also linked to the backing Cordis application through `app`, `ctx` (an alias for `app.ctx`), and `dispose()` (an alias for `app.dispose()`).

```ts
start(
  rawConfig: BatfishConfigInput = {},
  projectDirectory?: string
): BatfishCommandEmitter
```

**Parameters**

- `rawConfig` — Batfish configuration input. Defaults to `{}`.
- `projectDirectory` — Absolute path to the project root. Defaults to `process.cwd()`.

**Returns** `BatfishCommandEmitter` — A command emitter linked to the backing Cordis application.

**Example**

```ts
import batfish from '@israyyo/batfish';

const server = batfish.start({ port: 3000 });
server.on('notification', (message) => console.log(message));
server.on('error', (error) => console.error(error));
```

### `build`

Build the production static site.

Returns a legacy `EventEmitter` that emits `done` when the build finishes, `notification` events with human-readable log messages, and `error` events when compilation fails. Like `start()`, the emitter exposes `app`, `ctx`, and `dispose()` for the backing Cordis application.

```ts
build(
  rawConfig: BatfishConfigInput = {},
  projectDirectory?: string
): BatfishCommandEmitter
```

**Parameters**

- `rawConfig` — Batfish configuration input. Defaults to `{}`.
- `projectDirectory` — Absolute path to the project root. Defaults to `process.cwd()`.

**Returns** `BatfishCommandEmitter` — A command emitter linked to the backing Cordis application.

**Example**

```ts
import batfish from '@israyyo/batfish';

const build = batfish.build({ production: true });
build.on('done', () => console.log('Site built'));
build.on('error', (error) => console.error(error));
```

### `serveStatic`

Serve a previously built static site.

Returns a legacy `EventEmitter` that emits `notification` events with log messages and `error` events when the server cannot start. Like `start()`, the emitter exposes `app`, `ctx`, and `dispose()` for the backing Cordis application.

```ts
serveStatic(
  rawConfig: BatfishConfigInput = {},
  projectDirectory?: string
): BatfishCommandEmitter
```

**Parameters**

- `rawConfig` — Batfish configuration input. Defaults to `{}`.
- `projectDirectory` — Absolute path to the project root. Defaults to `process.cwd()`.

**Returns** `BatfishCommandEmitter` — A command emitter linked to the backing Cordis application.

**Example**

```ts
import batfish from '@israyyo/batfish';

const server = batfish.serveStatic({ port: 3000 });
server.on('notification', (message) => console.log(message));
```

### `writeBabelrc`

Write a `.babelrc` file from Batfish's Babel defaults and your Batfish configuration.

This is useful when another process, such as Vitest, also needs to compile the source files you write for Batfish. `writeBabelrc` initializes its Cordis services asynchronously, so await the returned promise.

```ts
writeBabelrc(
  rawConfig: BatfishConfigInput = {},
  options: BatfishWriteBabelrcOptions &
    Pick<BatfishOptions, 'projectDirectory'> = {}
): Promise<string>
```

**Parameters**

- `rawConfig` — Batfish configuration input. Defaults to `{}`.
- `options` — Output and target options merged with `projectDirectory`.
- `options.outputDirectory` — Directory that receives `.babelrc`. Defaults to the configuration directory.
- `options.projectDirectory` — Absolute path to the project root used for config defaults.
- `options.target` — Compilation target. Defaults to `'node'`.

**Returns** `Promise<string>` — Resolves with the path of the written `.babelrc` file.

**Example**

```ts
import batfish from '@israyyo/batfish';

const babelrcPath = await batfish.writeBabelrc(
  { production: false },
  { outputDirectory: process.cwd(), target: 'node' }
);
console.log(babelrcPath);
```

## Cordis application

Compose Batfish services and lifecycle plugins programmatically.

### `createApp`

Create a Batfish Cordis application directly.

The returned app exposes the root Cordis `ctx`, the legacy `emitter`, the validated `configService`, a `ready` promise that resolves after services, user plugins, and the command plugin are ready, and `dispose()`. Configured and programmatic plugins are mounted through the `batfishPlugins` service, which tracks their Cordis fibers and supports `update`, `restart`, and `dispose` at runtime.

Use this API when you want to compose Cordis plugins, subscribe to typed lifecycle events, or manage the lifecycle of a development server programmatically. Command helpers such as `start()` and `build()` return an emitter whose `app`, `ctx`, and `dispose()` properties expose the same Cordis application.

```ts
createApp(options: BatfishAppOptions): BatfishApp
```

**Parameters**

- `options` — Command, configuration input, plugins, and command options for the application.

**Returns** `BatfishApp` — A Cordis application handle with Batfish services and lifecycle helpers.

**Example**

```ts
import batfish from '@israyyo/batfish';

const app = batfish.createApp({
  command: 'build',
  rawConfig: { production: true },
  plugins: [
    {
      name: 'log-config',
      inject: ['batfishConfig'],
      apply(ctx) {
        console.log(ctx.batfishConfig.outputDirectory);
      }
    }
  ]
});
await app.ready;
await app.dispose();
```

### `createCommandEmitter`

Create a command emitter linked to a backing Cordis application.

Errors thrown while creating the application are emitted as an `error` event on the returned emitter instead of being thrown synchronously, giving callers a chance to attach listeners first.

```ts
createCommandEmitter(
  options: BatfishAppOptions
): BatfishCommandEmitter
```

**Parameters**

- `options` — Command, configuration input, plugins, and command options for the application.

**Returns** `BatfishCommandEmitter` — A legacy EventEmitter augmented with `app`, `ctx`, and `dispose()`.

**Example**

```ts
import { createCommandEmitter } from '@israyyo/batfish';

const emitter = createCommandEmitter({
  command: 'build',
  rawConfig: {}
});
emitter.on('done', () => console.log('Build complete'));
```

## CLI helpers

Argument parsing and configuration path resolution from `@israyyo/batfish-cli`.

### `parseCli`

Parse process-style CLI arguments into positional input and typed flags.

Supports `--flag value`, `--flag=value`, boolean `--no-flag` negation, grouped short flags, `--` argument terminators, and unknown flags kept on the returned `flags` object.

```ts
parseCli(argv: string[]): BatfishParsedCliArgs
```

**Parameters**

- `argv` — Argument list without the executable and script path.

**Returns** `BatfishParsedCliArgs` — Positional input and parsed flags.

**Example**

```ts
parseCli(['build', '--stats', '-p8080']);
// -> { input: ['build'], flags: { stats: true, port: 8080, ... } }
```

### `DEFAULT_CONFIG_FILENAMES`

Configuration filenames checked in order when `--config` is omitted.

```ts
DEFAULT_CONFIG_FILENAMES = [
  'batfish.config.js',
  'batfish.config.ts',
  'batfish.config.mts',
  'batfish.config.mjs',
  'batfish.config.cjs'
]
```

### `resolveConfigPath`

Resolve an explicit configuration path, or discover the first default configuration file in `cwd`.

```ts
resolveConfigPath(
  explicitConfig: string | undefined,
  cwd: string = process.cwd()
): string
```

**Parameters**

- `explicitConfig` — Path supplied via `--config`, if any.
- `cwd` — Directory searched for default configuration files. Defaults to `process.cwd()`.

**Returns** `string` — Absolute path to the resolved configuration file.
