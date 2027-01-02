# Batfish Types API

Reference for `@israyyo/batfish-types`. The default export is the frozen `constants` object. All enums and constants are available from the package root, and every interface or type alias is exported as a type-only export.

*This page is generated from TypeScript source JSDoc comments by `npm run build-docs`. Do not edit it by hand; update the source comments and regenerate it.*

## Enumerations

Runtime enums shared by the CLI, Node API, Cordis runtime, and type package.

### `BatfishCommand`

CLI commands supported by the Batfish executable.

| Member | Value | Description |
| --- | --- | --- |
| `Start` | `'start'` | Start the development server with live reload. |
| `Build` | `'build'` | Build the production static site. |
| `ServeStatic` | `'serve-static'` | Serve the already-built static site. |
| `WriteBabelrc` | `'write-babelrc'` | Write a `.babelrc` file from Batfish's Babel defaults. |

### `BatfishTarget`

Compilation targets understood by Batfish's Babel and Rspack configuration.

| Member | Value | Description |
| --- | --- | --- |
| `Node` | `'node'` | Target Node.js for static HTML rendering bundles. |
| `Browser` | `'browser'` | Target browsers for the client application bundle. |

### `BatfishEvent`

Legacy `EventEmitter` event names emitted by the public Node API and CLI.

| Member | Value | Description |
| --- | --- | --- |
| `Error` | `'error'` | Emitted when a command fails. The listener receives an `Error`. |
| `Notification` | `'notification'` | Emitted for log messages produced by a command. |
| `Progress` | `'progress'` | Emitted with a `BatfishProgress` update while building. |
| `Done` | `'done'` | Emitted when a build completes successfully. |

### `BatfishLifecycleEvent`

Cordis lifecycle and transport event names emitted by the Batfish runtime.

These names are also used to register typed Cordis listeners via `ctx.on`.

| Member | Value | Description |
| --- | --- | --- |
| `Notification` | `'batfish/notification'` | A string notification intended for the CLI/log output. |
| `Progress` | `'batfish/progress'` | A progress update with percent, label, and completion state. |
| `Error` | `'batfish/error'` | An error raised during configuration, plugin loading, or execution. |
| `Done` | `'batfish/done'` | A command completed successfully. |
| `BuildBefore` | `'batfish/build/before'` | Fired after configuration and services are ready and before build work starts. |
| `BuildAfter` | `'batfish/build/after'` | Fired after the static site has been written and cleaned up. |
| `StartReady` | `'batfish/start/ready'` | Fired when the development server is ready to serve the first compiled bundle. |
| `ServerListening` | `'batfish/server/listening'` | Fired when a static or development HTTP server begins listening. |
| `WriteBabelrc` | `'batfish/write-babelrc'` | Fired after `write-babelrc` writes the generated configuration file. |

### `BatfishErrorType`

Canonical names used by the constructors in Batfish's `errorTypes` registry.

| Member | Value | Description |
| --- | --- | --- |
| `ConfigFatalError` | `'ConfigFatalError'` | Fatal configuration problem that prevents a command from running. |
| `ConfigValidationError` | `'ConfigValidationErrors'` | One or more configuration fields failed schema validation. |
| `WebpackFatalError` | `'WebpackFatalError'` | Rspack failed before producing usable compilation output. |
| `WebpackCompilationError` | `'WebpackCompilationError'` | Rspack reported compilation errors. |
| `WebpackNodeParseError` | `'WebpackNodeParseError'` | A page failed while being parsed or compiled for Node rendering. |
| `WebpackNodeExecutionError` | `'WebpackNodeExecutionError'` | Generated static rendering code threw while executing in Node. |
| `CssCompilationError` | `'CssCompilationError'` | PostCSS or stylesheet gathering failed. |
| `FrontMatterError` | `'FrontMatterError'` | YAML/TOML/JSON front matter could not be parsed. |

## Constants

Runtime constants and legacy constant names exported by Batfish.

### `INLINE_CSS_MARKER`

Placeholder in HTML where Batfish injects inlined CSS.

Value: `'<!-- INLINE CSS HERE, BATFISH -->'`

### `BATFISH_CSS_BASENAME`

Bundled stylesheet filename produced by Batfish.

Value: `'batfish-styles.css'`

### `STATS_BASENAME`

Webpack stats filename when `webpack.stats` is enabled.

Value: `'stats.json'`

### `DATA_DIRECTORY`

Subdirectory of the temporary directory used for generated data modules.

Value: `'data'`

### `PAGE_EXT_GLOB`

Glob fragment matching all page source extensions.

Value: `'{js,jsx,ts,tsx,md}'`

### `VUE_PAGE_EXT_GLOB`

Page source extensions enabled when Vue is the renderer.

Value: `'{js,jsx,ts,tsx,md,vue}'`

### `getPageExtGlob`

```ts
getPageExtGlob(framework?: string): string
```

### `constants`

Frozen collection of Batfish constants kept for backwards compatibility.

New code can import the individual constants or the enums directly.

```ts
constants = Object.freeze({
  INLINE_CSS_MARKER,
  BATFISH_CSS_BASENAME,
  STATS_BASENAME,
  DATA_DIRECTORY,
  EVENT_ERROR: BatfishEvent.Error,
  EVENT_NOTIFICATION: BatfishEvent.Notification,
  EVENT_PROGRESS: BatfishEvent.Progress,
  EVENT_DONE: BatfishEvent.Done,
  TARGET_NODE: BatfishTarget.Node,
  TARGET_BROWSER: BatfishTarget.Browser,
  PAGE_EXT_GLOB
})
```

### `BatfishConstants`

Type of the frozen `constants` object.

```ts
type BatfishConstants = typeof constants;
```

## Events and Progress

Event payload maps, handlers, and progress snapshots.

### `BatfishPluginsChangeEvent`

Live plugin registry change notification for `batfish/plugins/change`.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `action` | `'added' \| 'updated' \| 'removed'` | Whether the plugin was added, changed state/config, or removed. |
| `plugin` | `BatfishPluginDescriptor` | Descriptor snapshot at the time of the change. |

### `BatfishNotificationHandler`

Callback invoked for each human-readable log message.

```ts
type BatfishNotificationHandler = (message: string) => void;
```

### `BatfishErrorHandler`

Callback invoked when a Batfish command encounters an error.

```ts
type BatfishErrorHandler = (error: unknown) => void;
```

### `BatfishProgress`

Progress snapshot reported while a build or development startup runs.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `percent` | `number` | Completion percentage from 0 to 100. |
| `label` | `string` | Short description of the current phase. |
| `done?` | `boolean` | Whether this update represents final completion. |

### `BatfishLegacyEventMap`

Payload map for legacy `EventEmitter` events emitted by the Node API.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `error` | `unknown` |  |
| `notification` | `string` |  |
| `progress` | `BatfishProgress` |  |
| `done` | `undefined` |  |

### `BatfishCordisEventSignatures`

Signatures for typed Cordis lifecycle events emitted by the Batfish runtime. This is the single source of truth used by Cordis context augmentation and the typed `batfishEvents` event bus.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `'batfish/notification'` | `'batfish/notification'(message: string): void` |  |
| `'batfish/progress'` | `'batfish/progress'(update: BatfishProgress): void` |  |
| `'batfish/error'` | `'batfish/error'(error: unknown): void` |  |
| `'batfish/done'` | `'batfish/done'(): void` |  |
| `'batfish/content/before'` | `'batfish/content/before'(config: BatfishConfig): void` |  |
| `'batfish/content/after'` | `'batfish/content/after'(config: BatfishConfig): void` |  |
| `'batfish/build/before'` | `'batfish/build/before'(config: BatfishConfig): void` |  |
| `'batfish/build/after'` | `'batfish/build/after'(config: BatfishConfig): void` |  |
| `'batfish/start/ready'` | `'batfish/start/ready'(port: number): void` |  |
| `'batfish/start/error'` | `'batfish/start/error'(error: unknown): void` |  |
| `'batfish/server/listening'` | `'batfish/server/listening'(port: number): void` |  |
| `'batfish/write-babelrc'` | `'batfish/write-babelrc'(filepath: string): void` |  |
| `'batfish/plugins/change'` | `'batfish/plugins/change'(event: BatfishPluginsChangeEvent): void` |  |
| `'batfish/reload'` | `'batfish/reload'(event: BatfishReloadEvent): void` |  |
| `'batfish/watch/first-compile'` | `'batfish/watch/first-compile'(): void` |  |
| `'batfish/webpack/client-config'` | `'batfish/webpack/client-config'( config: any, batfishConfig: BatfishConfig ): void` |  |
| `'batfish/webpack/static-config'` | `'batfish/webpack/static-config'( config: any, batfishConfig: BatfishConfig ): void` |  |
| `'batfish/css/before'` | `'batfish/css/before'(batfishConfig: BatfishConfig): void` |  |
| `'batfish/css/after'` | `'batfish/css/after'( filename: string \| undefined, batfishConfig: BatfishConfig ): void` |  |
| `'batfish/html/before'` | `'batfish/html/before'(batfishConfig: BatfishConfig): void` |  |
| `'batfish/html/after'` | `'batfish/html/after'(batfishConfig: BatfishConfig): void` |  |
| `'batfish/render/before'` | `'batfish/render/before'( batfishConfig: BatfishConfig, cssFilename?: string ): void` |  |
| `'batfish/render/after'` | `'batfish/render/after'( batfishConfig: BatfishConfig, result?: BatfishHtmlBuildResult ): void` |  |
| `'batfish/eco/before'` | `'batfish/eco/before'(batfishConfig: BatfishConfig): void` |  |
| `'batfish/eco/after'` | `'batfish/eco/after'(batfishConfig: BatfishConfig): void` |  |
| `'batfish/optimize/before'` | `'batfish/optimize/before'(options: BatfishOptimizeOptions): void` |  |
| `'batfish/optimize/after'` | `'batfish/optimize/after'( options: BatfishOptimizeOptions, result?: BatfishOptimizeResult ): void` |  |
| `'batfish/perf/report'` | `'batfish/perf/report'(report: BatfishPerformanceReport): void` |  |

### `BatfishEventName`

Event name union for known Batfish lifecycle events.

```ts
type BatfishEventName = keyof BatfishCordisEventSignatures;
```

### `BatfishEventArgs`

Resolved argument tuple for a known lifecycle event, or `any[]` for extensions.

```ts
type BatfishEventArgs<E extends string> = E extends BatfishEventName
  ? Parameters<BatfishCordisEventSignatures[E]>
  : any[];
```

### `BatfishEventHandler`

Handler type inferred from a known lifecycle event's signature.

```ts
type BatfishEventHandler<E extends string> = (
  ...args: BatfishEventArgs<E>
) => any;
```

### `BatfishCordisEventMap`

Payload map for typed Cordis events emitted by the Batfish runtime. Derived from `BatfishCordisEventSignatures`: each event maps to its first argument, or `undefined` when the event has no arguments. Multi-argument events should use `BatfishCordisEventSignatures` / `BatfishEventArgs` for the full tuple.

```ts
type BatfishCordisEventMap = {
  [E in BatfishEventName]: BatfishCordisEventFirstArgument<
    BatfishCordisEventSignatures[E]
  >;
};
```

## Configuration

Input and resolved configuration shapes, plugin hooks, and app options.

### `BatfishOptions`

Shared command and helper options accepted by Batfish Node APIs.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `target?` | `BatfishTarget \| string` | Compilation target used when creating Babel/Rspack configuration. |
| `outDir?` | `string` | Destination directory for generated files. |
| `projectDirectory?` | `string` | Root directory used to resolve project defaults. |
| `pushState?` | `boolean` | Whether client routing should push new history entries. |
| `scrollToTop?` | `boolean` | Whether client navigation should restore scroll position. |
| `onError?` | `BatfishErrorHandler` | Error callback used by watchers and legacy helpers. |
| `onNotification?` | `BatfishNotificationHandler` | Notification callback used by watchers and legacy helpers. |
| `onFirstCompile?` | `() => void` | Callback invoked after the first development compilation finishes. |
| `[key: string]: any` | `[key: string]: any` |  |

### `BatfishValidationOptions`

Options passed when validating and preparing a Batfish configuration.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `prepareTemporaryDirectory?` | `boolean` | Skip creating and clearing the temporary directory during validation. |

### `BatfishDevCompileError`

A single development compilation error shown in the browser overlay.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `message` | `string` | Human-readable error message, possibly including a code frame. |
| `file?` | `string` | Module identifier or source path associated with the error. |
| `code?` | `string` | Rspack error code when available. |

### `BatfishReloadEvent`

Live-reload instruction emitted by development watchers.

```ts
type BatfishReloadEvent =
  | {
      type: 'reload';
      path?: string;
      /** Page paths that should refresh. Omit to reload all open pages. */
      routes?: string[];
    }
  | {
      type: 'asset';
      /** Copied non-page asset path, relative to the source directory. */
      path: string;
      /** Whether the asset was created/modified or deleted. */
      action: 'change' | 'unlink';
    }
  | { type: 'css'; path?: string }
  | {
      type: 'hmr';
      /** Compilation hash associated with the hot update. */
      hash: string;
      /** Page paths to reload if the client cannot apply the hot update. */
      routes?: string[];
    }
  | {
      type: 'overlay';
      /** Compilation errors to display; an empty list clears the overlay. */
      errors: BatfishDevCompileError[];
    };
```

### `BatfishDevServerMiddleware`

Connect-style middleware accepted by the development server.

```ts
type BatfishDevServerMiddleware = (
  req: any,
  res: any,
  next: (error?: any) => void
) => void;
```

### `BatfishDevServer`

Handle for the lightweight development server with live reload.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `port` | `number` |  |
| `reload` | `reload(event: BatfishReloadEvent): void` |  |
| `markReady?` | `markReady?(hash?: string): void` | Mark the initial successful compilation as settled so reconnecting browser pages can safely reload against emitted assets and HTML. Later calls refresh the current compilation hash without re-emitting readiness. |
| `use?` | `use?(middleware: BatfishDevServerMiddleware): (() => void) \| void` | Register middleware ahead of the built-in static handlers. |
| `exit` | `exit(): void` |  |

### `BatfishWatcherOptions`

Options accepted by watcher and listener helpers.

Extends `BatfishOptions`.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `onError` | `BatfishErrorHandler` |  |
| `onNotification` | `BatfishNotificationHandler` |  |
| `onReload?` | `(event: BatfishReloadEvent) => void` | Notify the development server that the browser should refresh. |

### `BatfishStylesheet`

A stylesheet entry accepted by `styles`; arrays may be nested.

```ts
type BatfishStylesheet = string | BatfishStylesheet[];
```

### `BatfishBabelSetting`

A Babel plugin or preset entry accepted by Batfish configuration.

```ts
type BatfishBabelSetting = string | ((...args: any[]) => any);
```

### `BatfishPostcssPluginObject`

A PostCSS plugin function or PostCSS 8 plugin object.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `postcssPlugin` | `string` |  |
| `[key: string]: any` | `[key: string]: any` |  |

### `BatfishPostcssPlugin`

A PostCSS plugin accepted by `postcss.plugins`.

```ts
type BatfishPostcssPlugin =
  | BatfishPostcssPluginObject
  | ((...args: any[]) => any);
```

### `BatfishPostcssPluginsInput`

Function or array accepted by `postcss.plugins`.

```ts
type BatfishPostcssPluginsInput =
  | BatfishPostcssPlugin
  | BatfishPostcssPlugin[]
  | ((defaultPlugins: any[]) => BatfishPostcssPlugin[]);
```

### `BatfishInlineJsEntry`

A script inlined into the generated static HTML document.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `filename` | `string` | Absolute path to the JavaScript file to inline. |
| `uglify?` | `boolean` | Set to `false` to skip UglifyJS minification. |

### `BatfishSitemapAlternate`

One hreflang alternate entry emitted for a sitemap URL.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `hreflang` | `string` | BCP 47 language tag such as `en`, `zh-CN`, or `x-default`. |
| `href` | `string` | Absolute URL of the alternate page. |

### `BatfishSitemapAlternateResolver`

Return alternate-language URLs for a site-relative output path. The pathname has no leading slash or `base`, e.g. `''`, `'configuration/'`, or `'zh/configuration/'`.

```ts
type BatfishSitemapAlternateResolver = (
  pathname: string
) => BatfishSitemapAlternate[] | undefined;
```

### `BatfishSitemapOptions`

Options controlling sitemap generation.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `ignoreFile?` | `string` | Path to a JS module exporting paths/folders to ignore. |
| `alternates?` | `BatfishSitemapAlternateResolver` | Resolver for `<xhtml:link rel="alternate" hreflang="…">` entries. |

### `BatfishWebpackConfigClientTransform`

Transform hook for the generated client Rspack configuration.

```ts
type BatfishWebpackConfigClientTransform = (config: any) => any;
```

### `BatfishWebpackConfigStaticTransform`

Transform hook for the generated static-rendering Rspack configuration.

```ts
type BatfishWebpackConfigStaticTransform = (config: any) => any;
```

### `BatfishPluginEntry`

A Cordis plugin component or an entry pairing a component with config.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `name?` | `string` | Optional plugin name used to look up named configuration. |
| `plugin` | `Component` | Cordis component (function, class, or object with `apply`). |
| `config?` | `any` | Optional configuration passed to the plugin's `apply(ctx, config)`. |

### `BatfishCordisPlugin`

Plugin value accepted by the `plugins` configuration option.

```ts
type BatfishCordisPlugin = Component | BatfishPluginEntry;
```

### `SiteConfigPluginsInput`

Input accepted for `plugins`: array entries or a name-keyed record.

```ts
type SiteConfigPluginsInput =
  | BatfishCordisPlugin[]
  | Record<string, any>;
```

### `SiteConfigPlugins`

Normalized plugin list with named config slices available by plugin name.

```ts
type SiteConfigPlugins = BatfishCordisPlugin[] & Record<string, any>;
```

### `BatfishWebpackStaticConfigInput`

Rspack static-build extensions accepted under `webpack.static`.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `ignore?` | `any` | Rspack condition for modules ignored in the static build. |
| `stubComponents?` | `string[]` | Absolute paths of React components stubbed in the static build. |

### `BatfishWebpackConfigInput`

Rspack build extensions accepted under `webpack`.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `loaders?` | `Record<string, any>[]` | Additional Rspack module rules. |
| `plugins?` | `any[]` | Additional Rspack plugins applied to client and static builds. |
| `static?` | `BatfishWebpackStaticConfigInput` | Static-build-specific Rspack extensions. |
| `clientTransform?` | `BatfishWebpackConfigClientTransform` | Transform the client Rspack configuration before returning it. |
| `staticTransform?` | `BatfishWebpackConfigStaticTransform` | Transform the static Rspack configuration before returning it. |
| `stats?` | `boolean` | Whether to emit Rspack stats output. |

### `BatfishWebpackConfig`

Resolved Rspack build extensions.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `loaders?` | `Record<string, any>[]` |  |
| `plugins?` | `any[]` |  |
| `static` | `{ ignore?: any; stubComponents: string[]; }` |  |
| `clientTransform?` | `BatfishWebpackConfigClientTransform` |  |
| `staticTransform?` | `BatfishWebpackConfigStaticTransform` |  |
| `stats` | `boolean` |  |

### `BatfishBabelConfigInput`

Babel loader extensions accepted under `babel`.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `plugins?` | `BatfishBabelSetting[]` | Extra Babel plugins (absolute paths or functions). |
| `presets?` | `BatfishBabelSetting[]` | Extra Babel presets (absolute paths or functions). |
| `presetEnv?` | `Record<string, any>` | Options forwarded to `@babel/preset-env`. |
| `exclude?` | `any` | Rspack condition for files excluded from Babel/SWC loading. |
| `include?` | `any[]` | Rspack conditions for files included in Babel/SWC loading. |

### `BatfishBabelConfig`

Resolved Babel loader extensions.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `plugins` | `BatfishBabelSetting[]` |  |
| `presets` | `BatfishBabelSetting[]` |  |
| `presetEnv?` | `Record<string, any>` |  |
| `exclude` | `any` |  |
| `include` | `any[]` |  |

### `BatfishPostcssConfigInput`

PostCSS extensions accepted under `postcss`.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `plugins?` | `BatfishPostcssPluginsInput` | PostCSS plugins, or a function receiving default plugins. |

### `BatfishPostcssConfig`

Resolved PostCSS extensions.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `plugins` | `BatfishPostcssPlugin[]` |  |

### `BatfishFramework`

UI framework used to render pages.

```ts
type BatfishFramework = 'react' | 'vue';
```

### `BatfishVueConfigInput`

Vue-specific extensions accepted under `vue`.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `islands?` | `boolean` | Compile `.vue` SFCs for use as Vue islands inside React pages. |

### `BatfishVueConfig`

Resolved Vue-specific extension settings.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `islands` | `boolean` |  |

### `BatfishRouterConfigInput`

Client-side router behavior accepted under `router`.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `links?` | `boolean` | Whether internal links are intercepted for client-side navigation. |
| `prefetch?` | `boolean` | Whether internal links prefetch their page chunk on hover, focus, or touch. |
| `progress?` | `boolean` | Whether a slim progress bar is shown during slow route transitions. |
| `scrollRestoration?` | `boolean` | Whether Batfish manages browser scroll restoration on navigation. |

### `BatfishRouterConfig`

Resolved client-side router behavior.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `links` | `boolean` |  |
| `prefetch` | `boolean` |  |
| `progress` | `boolean` |  |
| `scrollRestoration` | `boolean` |  |

### `BatfishDevtoolConfigInput`

Rspack devtool settings accepted under `devtool`.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `development?` | `string \| false` | Devtool value for development builds; `false` disables source maps. |
| `production?` | `string \| false` | Devtool value for production builds; `false` disables source maps. |

### `BatfishDevtoolConfig`

Resolved Rspack devtool settings.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `development` | `string \| false` |  |
| `production` | `string \| false` |  |

### `BatfishPagesConfigInput`

Files under `srcDir` handled as pages, copied verbatim, or ignored.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `include?` | `string[]` | Page globs to include in the build. |
| `copy?` | `string[]` | Page globs copied to the output verbatim instead of compiled as pages. |
| `ignore?` | `string[]` | Globs for files inside `srcDir` that should not be copied to the output. |

### `BatfishPagesConfig`

Resolved page matching and copying options.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `include?` | `string[]` |  |
| `copy?` | `string[]` |  |
| `ignore?` | `string[]` |  |

### `SiteConfigInput`

Raw configuration object accepted from `batfish.config.js` or Node API callers.

Every property is optional; `validateConfig` applies defaults and validates it.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `base?` | `string` | Root-relative base path where the site will be deployed. |
| `origin?` | `string` | Origin where the site will be deployed. |
| `assetsDir?` | `string` | Folder name for generated static assets. |
| `appWrapper?` | `string` | Absolute path to a component wrapping the root application. |
| `styles?` | `BatfishStylesheet[]` | Stylesheet URLs, absolute paths, or globs, possibly nested arrays. |
| `browsers?` | `string \| string[]` | Browserslist query or list used for production/client builds. |
| `devBrowsers?` | `string \| string[] \| false` | Browserslist query, list, or `false` for development builds. |
| `srcDir?` | `string` | Absolute path to the pages source directory. |
| `outDir?` | `string` | Absolute path to the static build output directory. |
| `cacheDir?` | `string` | Absolute path to the temporary working directory. |
| `data?` | `Record<string, (siteData: BatfishSiteData) => unknown>` | Map of data selector ids to functions returning JSON-serializable data. |
| `vendor?` | `string[]` | Extra modules to include in the client vendor bundle. |
| `framework?` | `BatfishFramework` | UI framework used to render pages. Defaults to `react`. |
| `vue?` | `BatfishVueConfigInput` | Vue-specific options such as React-page Vue islands. |
| `router?` | `BatfishRouterConfigInput` | Client-side router behavior grouped by purpose. |
| `webpack?` | `BatfishWebpackConfigInput` | Rspack build extensions grouped by purpose. |
| `plugins?` | `SiteConfigPluginsInput` | Extra Cordis plugins loaded before a Batfish command runs. |
| `babel?` | `BatfishBabelConfigInput` | Babel loader extensions grouped by purpose. |
| `postcss?` | `BatfishPostcssConfigInput` | PostCSS extensions grouped by purpose. |
| `assetsInclude?` | `string[] \| ((defaults: string[]) => string[])` | File extensions handled by file-loader, or a function transforming defaults. |
| `markdown?` | `Record<string, any>` | Options for `@mapbox/jsxtreme-markdown-loader`. |
| `pageCss?` | `boolean` | Whether CSS imported from pages is handled per-page. |
| `inlineCss?` | `boolean` | Whether static HTML inlines required CSS and defers the rest. |
| `promisePolyfill?` | `boolean` | Whether to include the Promise polyfill in client entries. |
| `inlineJs?` | `BatfishInlineJsEntry[]` | JavaScript files to inline into generated static HTML. |
| `production?` | `boolean` | Whether to build with production optimizations. |
| `devtool?` | `BatfishDevtoolConfigInput` | Rspack devtool settings grouped by build mode. |
| `emptyOutDir?` | `boolean` | Whether to clear `outDir` before building. |
| `incremental?` | `boolean` | Whether to cache rendered static HTML per page and skip completely unchanged builds when compilation, asset, CSS, and configuration inputs are unchanged. |
| `pages?` | `BatfishPagesConfigInput` | Page matching and copying options grouped under `pages`. |
| `host?` | `string` | Hostname or IP address the development server listens on. |
| `port?` | `number` | Preferred development server port. |
| `strictPort?` | `boolean` | Fail instead of selecting another port when the preferred port is in use. |
| `verbose?` | `boolean` | Whether to log extra build diagnostics. |
| `spa?` | `boolean` | Whether to build in single-page-application mode. |
| `sitemap?` | `boolean \| BatfishSitemapOptions` | Sitemap switch or options. |

### `BatfishConfigInput`

> **Deprecated:** Use `SiteConfigInput`.

```ts
type BatfishConfigInput = SiteConfigInput;
```

### `SiteConfig`

Fully validated Batfish configuration with defaults applied.

Properties that have no default remain optional.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `base` | `string` |  |
| `origin?` | `string` |  |
| `assetsDir` | `string` |  |
| `appWrapper` | `string` |  |
| `styles` | `BatfishStylesheet[]` |  |
| `browsers` | `string \| string[]` |  |
| `devBrowsers` | `string \| string[] \| false` |  |
| `srcDir` | `string` |  |
| `outDir` | `string` |  |
| `cacheDir` | `string` |  |
| `data?` | `Record<string, (siteData: BatfishSiteData) => unknown>` |  |
| `vendor?` | `string[]` |  |
| `framework` | `BatfishFramework` |  |
| `vue` | `BatfishVueConfig` |  |
| `router` | `BatfishRouterConfig` |  |
| `webpack` | `BatfishWebpackConfig` |  |
| `plugins?` | `SiteConfigPlugins` |  |
| `babel` | `BatfishBabelConfig` |  |
| `postcss` | `BatfishPostcssConfig` |  |
| `assetsInclude` | `string[]` |  |
| `markdown` | `Record<string, any>` |  |
| `pageCss` | `boolean` |  |
| `inlineCss` | `boolean` |  |
| `promisePolyfill` | `boolean` |  |
| `inlineJs?` | `BatfishInlineJsEntry[]` |  |
| `production` | `boolean` |  |
| `devtool` | `BatfishDevtoolConfig` |  |
| `emptyOutDir` | `boolean` |  |
| `incremental` | `boolean` |  |
| `pages` | `BatfishPagesConfig` |  |
| `host?` | `string` | Hostname or IP address the development server listens on. |
| `port` | `number` |  |
| `strictPort` | `boolean` | Whether to fail instead of selecting another port when the preferred port is in use. |
| `verbose` | `boolean` |  |
| `spa` | `boolean` |  |
| `sitemap` | `boolean \| BatfishSitemapOptions` |  |

### `BatfishConfig`

> **Deprecated:** Use `SiteConfig`.

```ts
type BatfishConfig = SiteConfig;
```

### `BatfishSiteData`

Site data passed to data selector functions.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `pages` | `import('./pages').BatfishPageData[]` | Metadata for every discovered page. |

### `BatfishConfigServiceOptions`

Options passed when constructing the Batfish configuration service.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `rawConfig?` | `BatfishConfigInput` |  |
| `projectDirectory?` | `string` |  |
| `validationOptions?` | `BatfishValidationOptions` |  |
| `command?` | `BatfishCommand \| string` | Batfish command running for this application, when created from a CLI command. |

### `BatfishSelectedConfig`

Resolved settings sent to the client application context module.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `base` | `string` |  |
| `origin` | `string` |  |
| `framework` | `BatfishFramework` |  |
| `router` | `BatfishRouterConfig` |  |

### `BatfishAppOptions`

Options for the `createApp` Cordis application entry point.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `command?` | `BatfishCommand \| string` |  |
| `rawConfig?` | `BatfishConfigInput` |  |
| `projectDirectory?` | `string` |  |
| `validationOptions?` | `BatfishValidationOptions` |  |
| `commandOptions?` | `Record<string, any>` |  |
| `plugins?` | `SiteConfigPluginsInput` |  |

### `BatfishWriteBabelrcOptions`

Options accepted by `writeBabelrc` and the `batfishBabelrc` service.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `outDir?` | `string` |  |
| `projectDirectory?` | `string` |  |
| `target?` | `BatfishTarget \| string` |  |

### `BatfishWriteBabelrcCommandOptions`

Options accepted by `write-babelrc` command plugin.

Extends `BatfishWriteBabelrcOptions`.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `[key: string]: any` | `[key: string]: any` |  |

### `BatfishConfigServiceLike`

Runtime helpers exposed by the config service interface contract.

```ts
type BatfishConfigServiceLike = BatfishConfigServiceContract;
```

## Pages and Rendering

Page metadata, routes, context data, and HTML rendering options.

### `BatfishLocation`

Browser location fields captured by Batfish routing helpers.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `pathname` | `string` | Pathname portion of the URL. |
| `search?` | `string` | Query string including the leading `?`, when present. |
| `hash?` | `string` | Fragment including the leading `#`, when present. |

### `BatfishPageData`

Metadata discovered for a single page source file.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `filePath` | `string` | Absolute path to the source page file. |
| `path` | `string` | URL path assigned to the page. |
| `frontMatter` | `Record<string, any>` | Parsed front matter object from the page file. |
| `is404?` | `boolean` | Whether this page is the custom 404 route. |

### `BatfishPageModule`

Component and props loaded for a route.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `component` | `any` | Default-exported page component. |
| `props?` | `Record<string, any>` | Props injected into the page component, including front matter. |

### `BatfishRoute`

Route entry used by the client router and static renderer.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `path` | `string` | URL path handled by the route. |
| `is404?` | `boolean` | Whether this route renders the 404 page. |
| `internalRouting?` | `boolean` | Whether the route uses internal routing behavior. |
| `getPage` | `() => Promise<BatfishPageModule>` | Lazy loader returning the page component and props. |

### `BatfishContext`

Generated `batfish-internal/context` module shape.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `selectedConfig` | `BatfishSelectedConfig` | Site-wide settings derived from the validated configuration. |
| `routes` | `BatfishRoute[]` | All page routes sorted by path. |
| `notFoundRoute` | `BatfishRoute` | Fallback route used when no route matches. |

### `BatfishRenderHtmlPageOptions`

Options accepted by the static HTML page renderer.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `route` | `BatfishRoute` |  |
| `inlineJsScripts` | `string` |  |
| `css` | `string` |  |
| `appendToBody` | `string[]` |  |
| `spa` | `boolean` |  |

## Compiler and Assets

Rspack compiler statistics and asset manifest shapes.

### `BatfishCompilerStats`

Rspack multi-compiler stats object consumed by Batfish.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `startTime` | `number` | Compilation start timestamp in milliseconds. |
| `endTime` | `number` | Compilation end timestamp in milliseconds. |
| `hash?` | `string` | Compilation hash, when provided by the compiler. |
| `compilation?` | `any` | Underlying Rspack compilation object. |
| `toJson` | `(options?: any) => any` | Serialize stats into a JSON-compatible object. |
| `toString` | `(options?: any) => string` | Serialize stats into a string. |
| `hasErrors` | `() => boolean` | Whether the compilation produced errors. |

### `BatfishAssetEntry`

Entry emitted into `assets.json` by Batfish's asset manifest plugin.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `js?` | `string` | JavaScript asset filename relative to the assets directory. |
| `css?` | `string` | CSS asset filename relative to the assets directory. |
| `[key: string]: string | undefined` | `[key: string]: string \| undefined` |  |

### `BatfishAssetManifest`

Asset manifest written by the client build.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `app?` | `BatfishAssetEntry` |  |
| `vendor?` | `BatfishAssetEntry` |  |
| `[entry: string]: BatfishAssetEntry | undefined` | `[entry: string]: BatfishAssetEntry \| undefined` |  |

### `BatfishAssets`

Typed view of the generated Rspack client asset manifest.

```ts
type BatfishAssets = BatfishAssetManifest;
```

## Cordis Services and App

Service contracts exposed on the Cordis context and the application handle.

### `BatfishEventEmitter`

Minimal EventEmitter contract used by the public Node API.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `on` | `on(event: string, listener: (...args: any[]) => void): this` |  |
| `once` | `once(event: string, listener: (...args: any[]) => void): this` |  |
| `emit` | `emit(event: string, ...args: any[]): boolean` |  |
| `removeListener` | `removeListener(event: string, listener: (...args: any[]) => void): this` |  |

### `BatfishCommandEmitter`

EventEmitter returned by command helpers, linked to its Cordis app.

Extends `BatfishEventEmitter`.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `app?` | `BatfishApp` | Cordis application backing the command, when created successfully. |
| `ctx?` | `BatfishCordisContext` | Convenience alias for `app.ctx`. |
| `dispose?` | `dispose?(): Promise<void>` | Convenience alias for `app.dispose()`. |

### `BatfishConfigServiceContract`

Contract for the validated configuration service (`batfishConfig`).

| Member | Type / Signature | Description |
| --- | --- | --- |
| `rawConfig` | `Record<string, any>` |  |
| `projectDirectory` | `string` |  |
| `command?` | `BatfishCommand \| string` |  |
| `config` | `BatfishConfig` |  |
| `siteConfig` | `BatfishConfig` |  |
| `load` | `load(rawConfig: any, options?: any): BatfishConfig` |  |
| `get` | `get<T = any>(path: string): T` |  |
| `outDir` | `string` |  |
| `assetsDirectory` | `string` |  |
| `assetsConfig` | `BatfishConfig` |  |
| `stylesheetsIsEmpty` | `boolean` |  |
| `shouldInlineCss` | `boolean` |  |
| `shouldGenerateSitemap` | `boolean` |  |

### `BatfishReporterContract`

Contract for the event/progress reporting service (`batfishReporter`).

| Member | Type / Signature | Description |
| --- | --- | --- |
| `notify` | `notify(message: string): void` |  |
| `notifyAll` | `notifyAll(...messages: string[]): void` |  |
| `progress` | `progress(update: BatfishProgress): void` |  |
| `progressAt` | `progressAt(percent: number, label: string, done?: boolean): void` |  |
| `error` | `error(error: unknown): void` |  |
| `done` | `done(): void` |  |

### `BatfishWorkspaceContract`

Contract for output and temporary-directory cleanup (`batfishWorkspace`).

| Member | Type / Signature | Description |
| --- | --- | --- |
| `clearOutput` | `clearOutput(config: BatfishConfig): Promise<void>` |  |
| `cleanUpTempFiles` | `cleanUpTempFiles(config: BatfishConfig): Promise<void>` |  |

### `BatfishFrameworkContract`

Contract for framework compiler dependency resolution (`batfishFramework`).

| Member | Type / Signature | Description |
| --- | --- | --- |
| `framework` | `BatfishFramework` | Active rendering framework. |
| `isVueFramework` | `boolean` | True when `framework` is `'vue'`. |
| `usesVueCompiler` | `boolean` | True when Vue single-file components are compiled (Vue framework or islands). |
| `resolveVueLoader` | `resolveVueLoader(): string` | Resolve `rspack-vue-loader` (or legacy `vue-loader`) from the project. |
| `loadVueLoaderPlugin` | `loadVueLoaderPlugin(): any` | Load the `VueLoaderPlugin` constructor from the resolved Vue loader. |
| `resolveVueStyleLoader` | `resolveVueStyleLoader(): string` | Resolve `vue-style-loader` from the project. |
| `resolveCssLoader` | `resolveCssLoader(): string` | Resolve `css-loader` from the project. |
| `resolveVueBabelJsxPlugin` | `resolveVueBabelJsxPlugin(): string` | Resolve `@vue/babel-plugin-jsx` from the project. |
| `resolveVueMarkdownIt` | `resolveVueMarkdownIt(): string` | Resolve `markdown-it` from the project. |
| `resolveReactBabelPreset` | `resolveReactBabelPreset(): string` | Resolve `@babel/preset-react` from the project. |
| `resolveReactJsxSourcePlugin` | `resolveReactJsxSourcePlugin(): string` | Resolve `@babel/plugin-transform-react-jsx-source` from the project. |
| `resolveReactJsxSelfPlugin` | `resolveReactJsxSelfPlugin(): string` | Resolve `@babel/plugin-transform-react-jsx-self` from the project. |
| `resolveReactPropTypesPlugin` | `resolveReactPropTypesPlugin(): string` | Resolve `babel-plugin-transform-react-remove-prop-types` from the project. |
| `resolveJsxtremeBabelPlugin` | `resolveJsxtremeBabelPlugin(): string` | Resolve `@mapbox/babel-plugin-transform-jsxtreme-markdown` from the project. |
| `resolveJsxtremeMarkdownLoader` | `resolveJsxtremeMarkdownLoader(): string` | Resolve `@mapbox/jsxtreme-markdown-loader` from the project. |
| `supportsReactRefresh` | `supportsReactRefresh(): boolean` | True when React Fast Refresh can run: React >= 16.9 is in use and `@rspack/plugin-react-refresh` plus `react-refresh` are installed. |
| `resolveReactRefreshPlugin` | `resolveReactRefreshPlugin(): string` | Resolve `@rspack/plugin-react-refresh` from the project. |
| `resolveReactRefreshBabelPlugin` | `resolveReactRefreshBabelPlugin(): string` | Resolve `react-refresh/babel` from the project. |
| `getLoaderSearchDirectories` | `getLoaderSearchDirectories(): string[]` | Directories contributing loader resolution for the active framework. |
| `getCacheFingerprint` | `getCacheFingerprint(): string` | Fingerprint of the resolved framework compiler packages (package metadata and entry files), used to invalidate persistent and HTML caches when optional compiler dependencies change version without a Batfish release. |

### `BatfishWebpackContract`

Contract for lazily loaded Rspack configuration and compilation (`batfishWebpack`).

| Member | Type / Signature | Description |
| --- | --- | --- |
| `createClientConfig` | `createClientConfig(config: BatfishConfig, options?: any): Promise<any>` |  |
| `createStaticConfig` | `createStaticConfig(config: BatfishConfig): Promise<any>` |  |
| `compile` | `compile(config: BatfishConfig): Promise<BatfishCompilerStats>` |  |
| `writeStats` | `writeStats(outDir: string, stats: any): Promise<void>` |  |

### `BatfishStylesheetsContract`

Contract for CSS compilation and watching (`batfishStylesheets`).

| Member | Type / Signature | Description |
| --- | --- | --- |
| `compile` | `compile( config: BatfishConfig, outDir?: string, cache?: Map<string, any> ): Promise<string \| undefined>` |  |
| `watch` | `watch( config: BatfishConfig, options?: Partial<BatfishWatcherOptions> ): Promise<(() => void) \| undefined>` |  |

### `BatfishRegisterCompiledAssetsOptions`

Contract for copying and watching non-page files (`batfishAssets`).

| Member | Type / Signature | Description |
| --- | --- | --- |
| `outDir` | `string` |  |
| `assetsDirectory` | `string` |  |
| `cssFilename?` | `string` |  |

### `BatfishAssetsContract`

| Member | Type / Signature | Description |
| --- | --- | --- |
| `copy` | `copy(config: BatfishConfig): Promise<void>` |  |
| `watch` | `watch( config: BatfishConfig, options?: Partial<BatfishWatcherOptions> ): Promise<(() => void) \| undefined>` |  |
| `registerCompiledAssets` | `registerCompiledAssets(options: BatfishRegisterCompiledAssetsOptions): void` | Scan compiled asset files and register them as client/stylesheet assets. |

### `BatfishRenderedPage`

A rendered page recorded by the static HTML build.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `routePath` | `string` |  |
| `cacheKey?` | `string` |  |
| `filePath` | `string` |  |

### `BatfishHtmlBuildResult`

Result returned by the static HTML renderer when metadata is available.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `totalPages?` | `number` |  |
| `renderedFiles?` | `string[]` |  |
| `renderedPages?` | `BatfishRenderedPage[]` |  |
| `manifestJs?` | `string` |  |
| `cssUrl?` | `string` |  |
| `cssUrlPlaceholder?` | `boolean` |  |
| `inlineCssApplied?` | `boolean` |  |

### `BatfishPageCacheOptions`

Page cache locations and keys prepared for an incremental render.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `cacheDirectory` | `string` |  |
| `routeKeys` | `Record<string, string>` |  |
| `templateCacheDirectory?` | `string` |  |
| `templateRouteKeys?` | `Record<string, string>` |  |
| `inlineCssTemplate?` | `boolean` |  |

### `BatfishRenderOptions`

Options controlling incremental rendering and page-cache restoration.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `pageCache?` | `BatfishPageCacheOptions` |  |
| `restoreCachedPagesOnly?` | `boolean` |  |
| `restoreTemplatePagesOnly?` | `boolean` |  |
| `inlineTemplatePages?` | `boolean` |  |
| `routes?` | `any[]` |  |

### `BatfishPageCachePlanInput`

Input for planning incremental HTML page caches (`batfishRender.planPageCache`).

| Member | Type / Signature | Description |
| --- | --- | --- |
| `config` | `BatfishConfig` |  |
| `cssFilename?` | `string` |  |
| `clientChunkHashes` | `Record<string, string>` |  |
| `assetsDirectory` | `string` |  |
| `shouldInlineCss` | `boolean` |  |
| `deferStaticCompilation` | `boolean` |  |

### `BatfishPageCachePlan`

Incremental page cache plan returned to the build orchestrator.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `pageCache?` | `BatfishPageCacheOptions` |  |
| `routes` | `any[]` |  |
| `pageCacheComplete` | `boolean` |  |
| `templateCacheComplete` | `boolean` |  |

### `BatfishHtmlContract`

Contract for HTML rendering and post-build generation (`batfishHtml`).

| Member | Type / Signature | Description |
| --- | --- | --- |
| `preloadBuild` | `preloadBuild(): void` |  |
| `preloadInlineCss` | `preloadInlineCss(): void` |  |
| `build` | `build( config: BatfishConfig, cssFilename?: string, options?: BatfishRenderOptions ): Promise<BatfishHtmlBuildResult \| undefined>` |  |
| `inlineCss` | `inlineCss( outDir: string, cssFilename: string, options: BatfishOptions ): Promise<void>` |  |
| `generateSitemap` | `generateSitemap(config: BatfishConfig): Promise<void>` |  |

### `BatfishServerContract`

Contract for port checks and HTTP servers (`batfishServer`).

| Member | Type / Signature | Description |
| --- | --- | --- |
| `checkPort` | `checkPort( port: number, notify?: (message: string) => void, options?: { strictPort?: boolean; host?: string } ): Promise<number>` |  |
| `startDevServer` | `startDevServer( config: BatfishConfig, actualPort: number ): Promise<BatfishDevServer>` |  |
| `stopDevServer` | `stopDevServer(server: BatfishDevServer \| null \| undefined): void` |  |
| `getPagesData` | `getPagesData(config: BatfishConfig): Promise<Record<string, BatfishPageData>>` |  |
| `createStaticServer` | `createStaticServer( config: BatfishConfig, pagesData: Record<string, BatfishPageData> ): Promise<any>` |  |
| `closeServer` | `closeServer(server: HttpServer): Promise<void>` |  |

### `BatfishWatcherContract`

Contract for development watchers (`batfishWatcher`).

| Member | Type / Signature | Description |
| --- | --- | --- |
| `watchWebpack` | `watchWebpack( config: BatfishConfig, options?: Partial<BatfishWatcherOptions> ): Promise<(() => void) \| undefined>` |  |
| `watchCss` | `watchCss( config: BatfishConfig, options?: Partial<BatfishWatcherOptions> ): Promise<(() => void) \| undefined>` |  |
| `watchNonPageFiles` | `watchNonPageFiles( config: BatfishConfig, options?: Partial<BatfishWatcherOptions> ): Promise<(() => void) \| undefined>` |  |

### `BatfishBabelrcContract`

Contract for writing `.babelrc` files (`batfishBabelrc`).

| Member | Type / Signature | Description |
| --- | --- | --- |
| `write` | `write(options?: BatfishWriteBabelrcOptions): string` |  |

### `BatfishPluginDescriptor`

Live descriptor for a plugin mounted by the `batfishPlugins` service.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `id` | `number` | Cordis fiber id; stable across restarts and disposal. |
| `name` | `string` | Component or ancestor fiber name. |
| `state` | `FiberState` | Current Cordis fiber lifecycle state. |
| `component` | `Component` | Component registered with Cordis. |
| `config?` | `any` | Raw configuration passed to the component. |

### `BatfishPluginsContract`

Contract for mounting and managing user plugins (`batfishPlugins`).

| Member | Type / Signature | Description |
| --- | --- | --- |
| `use` | `use(plugin: BatfishCordisPlugin): Promise<BatfishPluginDescriptor>` | Mount a component or `{ plugin, config }` entry and await its activation. |
| `list` | `list(): BatfishPluginDescriptor[]` | Snapshot of every plugin mounted through this service. |
| `get` | `get(id: number): BatfishPluginDescriptor \| undefined` | Look up a mounted plugin by its Cordis fiber id. |
| `update` | `update(id: number, config: unknown): Promise<void>` | Validate and apply new configuration to a mounted plugin. |
| `restart` | `restart(id: number): Promise<void>` | Restart a mounted plugin with its current configuration. |
| `dispose` | `dispose(id: number): Promise<void>` | Dispose a mounted plugin and remove it from the registry. |

### `BatfishRspackHookType`

Hook registration flavor supported by Rspack compiler hooks.

```ts
type BatfishRspackHookType = 'tap' | 'tapAsync' | 'tapPromise';
```

### `BatfishRspackTapOptions`

Options accepted when tapping a Rspack compiler hook through the bridge.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `name` | `string` |  |
| `fn` | `(...args: any[]) => any` |  |
| `type?` | `BatfishRspackHookType` |  |
| `stage?` | `number` |  |
| `before?` | `string \| string[]` |  |
| `effectContext?` | `Context` |  |

### `BatfishRspackTapHandle`

Handle returned for a hook tap registered through the bridge.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `active` | `boolean` |  |
| `dispose` | `dispose(): boolean` |  |
| `hookTapCount` | `number` |  |

### `BatfishRspackWatchHandle`

Watching handle returned by the Rspack bridge.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `compiler` | `any` |  |
| `close` | `close(): void` |  |

### `BatfishRspackContract`

Contract for the only service allowed to touch Rspack APIs (`batfishRspack`).

| Member | Type / Signature | Description |
| --- | --- | --- |
| `createCompiler` | `createCompiler(config: any): any` |  |
| `compile` | `compile(config: any): Promise<BatfishCompilerStats>` |  |
| `watch` | `watch( config: any, watchOptions: any, handler: (error: any, stats: any) => void ): BatfishRspackWatchHandle` |  |
| `definePlugin` | `definePlugin(options: any): any` |  |
| `limitChunkCountPlugin` | `limitChunkCountPlugin(options: any): any` |  |
| `normalModuleReplacementPlugin` | `normalModuleReplacementPlugin(match: any, replacement: any): any` |  |
| `htmlPlugin` | `htmlPlugin(options: any): any` |  |
| `tapCompilerHook` | `tapCompilerHook( compiler: any, hookName: string, options: BatfishRspackTapOptions ): BatfishRspackTapHandle` |  |
| `getCompilerHookTapCount` | `getCompilerHookTapCount(compiler: any, hookName: string): number` |  |

### `BatfishBuildOrchestratorContract`

Contract for the built-in build coordination plugin (`batfishBuildOrchestrator`).

| Member | Type / Signature | Description |
| --- | --- | --- |
| `run` | `run(): Promise<void>` | Run the build pipeline and resolve when the build has finished. |

### `BatfishEventBusContract`

Contract for the event bus used for extensible async lifecycle broadcasts (`batfishEvents`).

| Member | Type / Signature | Description |
| --- | --- | --- |
| `on` | `on<E extends string>(event: E, handler: BatfishEventHandler<E>): () => void` | Subscribe to a lifecycle event; known lifecycle events infer handler arguments. |
| `emit` | `emit<E extends string>(event: E, ...args: BatfishEventArgs<E>): Promise<void>` | Broadcast an event and await all listeners; known lifecycle events validate arguments. |

### `BatfishBuildStateCheckResult`

A saved incremental build state summary exposed to plugins.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `upToDate` | `boolean` |  |
| `canDeferStatic` | `boolean` |  |
| `canReuseClient` | `boolean` |  |
| `clientCacheKey?` | `string` |  |
| `dependencies` | `string[]` | Dependency paths recorded by the previous build. |

### `BatfishBuildStateCheckInput`

Input for inspecting incremental build state (`batfishBuildCache`).

| Member | Type / Signature | Description |
| --- | --- | --- |
| `config` | `BatfishConfig` |  |
| `projectDirectory` | `string` |  |
| `rawConfig` | `unknown` |  |

### `BatfishBuildStateSaveInput`

Input for saving incremental build state.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `config` | `BatfishConfig` |  |
| `projectDirectory` | `string` |  |
| `rawConfig` | `unknown` |  |
| `dependencyPaths` | `Iterable<string>` |  |
| `clientCacheKey?` | `string` |  |

### `BatfishClientArtifactsSaveInput`

Input for saving cached client bundle artifacts.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `config` | `BatfishConfig` |  |
| `assetsDirectory` | `string` |  |
| `stats` | `BatfishCompilerStats` |  |
| `chunkHashes` | `Record<string, string>` |  |

### `BatfishClientArtifactsRestoreInput`

Input for restoring cached client bundle artifacts.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `config` | `BatfishConfig` |  |
| `key` | `string` |  |
| `assetsDirectory` | `string` |  |

### `BatfishBuildCacheContract`

Contract for incremental build state and client bundle caches (`batfishBuildCache`).

| Member | Type / Signature | Description |
| --- | --- | --- |
| `checkBuildState` | `checkBuildState( input: BatfishBuildStateCheckInput ): Promise<BatfishBuildStateCheckResult \| undefined>` | Check saved build state; returns undefined when no usable state exists. |
| `saveBuildState` | `saveBuildState(input: BatfishBuildStateSaveInput): Promise<void>` | Persist incremental build state after a completed build. |
| `saveClientArtifacts` | `saveClientArtifacts( input: BatfishClientArtifactsSaveInput ): Promise<string \| undefined>` | Save browser artifacts for reuse when only styles changed. |
| `restoreClientArtifacts` | `restoreClientArtifacts( input: BatfishClientArtifactsRestoreInput ): Promise<{ chunkHashes: Record<string, string> } \| undefined>` | Restore cached browser artifacts for a known cache key. |

### `BatfishRenderContract`

Contract for the built-in render plugin (`batfishRender`).

| Member | Type / Signature | Description |
| --- | --- | --- |
| `planPageCache` | `planPageCache( input: BatfishPageCachePlanInput ): Promise<BatfishPageCachePlan>` | Plan incremental page-cache keys and restoration readiness before rendering. |
| `render` | `render( config: BatfishConfig, cssFilename?: string, options?: BatfishRenderOptions ): Promise<BatfishHtmlBuildResult \| undefined>` | Render static HTML and register the resulting page assets. |

### `BatfishEcoContract`

Contract for the built-in eco plugin (`batfishEco`).

| Member | Type / Signature | Description |
| --- | --- | --- |
| `generateSitemap` | `generateSitemap(config: BatfishConfig): Promise<void>` | Generate the sitemap and register it in the asset registry. |

### `BatfishOptimizeOptions`

Input for post-render HTML optimizations such as CSS inlining and cache finalization.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `config` | `BatfishConfig` |  |
| `cssFilename?` | `string` |  |
| `renderedFiles?` | `string[]` |  |
| `renderedPages?` | `BatfishRenderedPage[]` |  |
| `manifestJs?` | `string` |  |
| `cssUrl?` | `string` |  |
| `cssUrlPlaceholder?` | `boolean` |  |
| `templateInlineCssApplied?` | `boolean` |  |
| `pageCacheDirectory?` | `string` |  |
| `shouldInlineCss` | `boolean` |  |

### `BatfishOptimizeResult`

Summary of the post-render optimization work that ran.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `inlineCssPerformed` | `boolean` |  |
| `finalizedPageCache` | `boolean` |  |

### `BatfishOptimizeContract`

Contract for the built-in optimize plugin (`batfishOptimize`).

| Member | Type / Signature | Description |
| --- | --- | --- |
| `optimize` | `optimize(options: BatfishOptimizeOptions): Promise<BatfishOptimizeResult>` | Run post-render optimizations for the current build. |

### `BatfishPerformanceStageStatus`

Outcome recorded for a measured build stage.

```ts
type BatfishPerformanceStageStatus =
  | 'completed'
  | 'cached'
  | 'skipped'
  | 'failed';
```

### `BatfishPerformanceBuildContext`

Build-wide context attached to a performance report.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `incremental?` | `boolean` |  |
| `production?` | `boolean` |  |

### `BatfishPerformanceStageInput`

Input accepted when recording a finished performance stage.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `name` | `string` |  |
| `durationMs` | `number` |  |
| `status?` | `BatfishPerformanceStageStatus` |  |
| `metadata?` | `Record<string, unknown>` |  |

### `BatfishPerformanceStage`

A finished, analyzed stage measurement.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `name` | `string` |  |
| `durationMs` | `number` |  |
| `status` | `BatfishPerformanceStageStatus` |  |
| `metadata?` | `Record<string, unknown>` |  |

### `BatfishPerformanceStageHandle`

Handle returned by `startStage` for manually closing a timed stage.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `end` | `end( status?: BatfishPerformanceStageStatus, metadata?: Record<string, unknown> ): BatfishPerformanceStage` | Close the stage with an outcome and optional metadata. |

### `BatfishPerformanceReport`

Structured performance analysis for one build run.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `startedAt` | `number` |  |
| `finishedAt?` | `number` |  |
| `durationMs` | `number` |  |
| `completed` | `boolean` |  |
| `context?` | `BatfishPerformanceBuildContext` |  |
| `stages` | `BatfishPerformanceStage[]` |  |
| `slowestStage?` | `BatfishPerformanceStage` |  |
| `totalStageDurationMs` | `number` |  |

### `BatfishPerformanceContract`

Contract for the built-in performance analysis plugin (`batfishPerformance`).

| Member | Type / Signature | Description |
| --- | --- | --- |
| `beginBuild` | `beginBuild(context?: BatfishPerformanceBuildContext): void` | Start a fresh performance measurement run. |
| `startStage` | `startStage(name: string): BatfishPerformanceStageHandle` | Start a named stage manually; call `end` on the returned handle. |
| `measureStage` | `measureStage<T>(name: string, task: () => Promise<T> \| T): Promise<T>` | Measure an async or sync task as a stage, recording failures too. |
| `recordStage` | `recordStage(input: BatfishPerformanceStageInput): BatfishPerformanceStage` | Record a completed stage measured elsewhere. |
| `finishBuild` | `finishBuild(): Promise<BatfishPerformanceReport>` | Finalize the active build report, emit it, and return the result. |
| `getReport` | `getReport(): BatfishPerformanceReport` | Read the latest report snapshot without finalizing the build. |
| `formatReport` | `formatReport(report?: BatfishPerformanceReport): string` | Format a report as a concise human-readable summary. |

### `BatfishPageDiscoveryOptions`

Options passed to page discovery strategies.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `changedPageFiles?` | `Iterable<string>` | Page files added or changed since the previous discovery, when known. |

### `BatfishPageDiscoveryStrategy`

A page discovery strategy registered in `batfishPages`.

```ts
type BatfishPageDiscoveryStrategy = (
  config: BatfishConfig,
  options: BatfishPageDiscoveryOptions
) => Promise<Record<string, BatfishPageData>> | Record<string, BatfishPageData>;
```

### `BatfishPageRegistryContract`

Contract for the page discovery registry (`batfishPages`).

| Member | Type / Signature | Description |
| --- | --- | --- |
| `registerStrategy` | `registerStrategy( name: string, strategy: BatfishPageDiscoveryStrategy ): () => void` | Register a discovery strategy in merge order; returns an idempotent disposer. |
| `listStrategies` | `listStrategies(): string[]` | List registered strategy names in discovery order. |
| `discover` | `discover( config: BatfishConfig, options?: BatfishPageDiscoveryOptions ): Promise<Record<string, BatfishPageData>>` | Run all registered strategies and merge their pages (later strategies win). |

### `BatfishOutputAssetKind`

Kinds of output assets tracked by `batfishAssetRegistry`.

```ts
type BatfishOutputAssetKind =
  | 'client'
  | 'stylesheet'
  | 'html'
  | 'sitemap'
  | 'public'
  | 'other';
```

### `BatfishOutputAsset`

An asset produced in the build output directory.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `path` | `string` | Asset path relative to the output directory, using forward slashes. |
| `kind` | `BatfishOutputAssetKind` | Output role used by plugins to query related assets. |
| `source?` | `string` | Service or plugin that produced the asset. |
| `route?` | `string` | Route path for rendered HTML pages. |

### `BatfishAssetRegistryContract`

Contract for the build output asset registry (`batfishAssetRegistry`).

| Member | Type / Signature | Description |
| --- | --- | --- |
| `register` | `register(asset: BatfishOutputAsset): () => void` | Register an output asset, replacing any entry with the same path; returns an idempotent disposer that removes the entry only if still current. |
| `list` | `list(kind?: BatfishOutputAssetKind): BatfishOutputAsset[]` | List registered assets, optionally filtered by kind. |
| `clear` | `clear(): void` | Remove all registered assets. |

### `BatfishContentContract`

Contract for the content pipeline plugin (`batfishContent`).

| Member | Type / Signature | Description |
| --- | --- | --- |
| `writeContextModule` | `writeContextModule(config: BatfishConfig, options?: any): Promise<string>` | Generate the Rspack context module from discovered pages. |
| `getPagesData` | `getPagesData(config: BatfishConfig): Promise<Record<string, BatfishPageData>>` | Discover page metadata and front matter for a build or server. |
| `watchContext` | `watchContext( config: BatfishConfig, options: BatfishWatchContextOptions ): Promise<() => void>` | Start a page watcher that rebuilds the context module using owned caches. |

### `BatfishWatchContextOptions`

Contract for the content watch mode (`batfishContent.watchContext`).

| Member | Type / Signature | Description |
| --- | --- | --- |
| `onError` | `onError(error: unknown): void` |  |

### `BatfishHmrContract`

Contract for live reload coordination (`batfishHmr`).

| Member | Type / Signature | Description |
| --- | --- | --- |
| `attach` | `attach(server: BatfishDevServer): () => void` | Bind the dev server that receives live reload events. |
| `attachCompiler` | `attachCompiler(compiler: any): void` | Bind the compiler so lazy-compilation requests can be served. |
| `handleCompilation` | `handleCompilation( config: BatfishConfig, stats: any, shouldNotify: boolean ): Promise<void>` | Queue a compilation result and emit targeted reload/HMR events when due. |
| `handleCompilationError` | `handleCompilationError(config: BatfishConfig, stats: any): void` | Report compilation errors so the browser can show an error overlay. |
| `handleStyleErrors` | `handleStyleErrors(errors: BatfishDevCompileError[]): void` | Update stylesheet compilation errors shown in the browser overlay. |
| `emitReload` | `emitReload(event: BatfishReloadEvent): void` | Broadcast a reload event through `batfish/reload`. |

### `BatfishDevServerPluginContract`

Contract for the development server orchestration plugin (`batfishDevServer`).

| Member | Type / Signature | Description |
| --- | --- | --- |
| `start` | `start(): Promise<void>` |  |

### `BatfishOutputContract`

Contract for production output finalization (`batfishOutput`).

| Member | Type / Signature | Description |
| --- | --- | --- |
| `generateSitemap` | `generateSitemap(config: BatfishConfig): Promise<void>` |  |
| `cleanUpTempFiles` | `cleanUpTempFiles(config: BatfishConfig): Promise<void>` |  |

### `BatfishCordisContext`

Full Cordis context augmentation contributed by the Batfish runtime.

Extends `Context`.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `batfishPlugins` | `BatfishPluginsContract` |  |
| `batfishConfig` | `BatfishConfigServiceContract` |  |
| `batfishFramework` | `BatfishFrameworkContract` |  |
| `batfishBuildOrchestrator` | `BatfishBuildOrchestratorContract` |  |
| `batfishEvents` | `BatfishEventBusContract` |  |
| `batfishRender` | `BatfishRenderContract` |  |
| `batfishEco` | `BatfishEcoContract` |  |
| `batfishBuildCache` | `BatfishBuildCacheContract` |  |
| `batfishOptimize` | `BatfishOptimizeContract` |  |
| `batfishPerformance` | `BatfishPerformanceContract` |  |
| `batfishPages` | `BatfishPageRegistryContract` |  |
| `batfishAssetRegistry` | `BatfishAssetRegistryContract` |  |
| `batfishContent` | `BatfishContentContract` |  |
| `batfishHmr` | `BatfishHmrContract` |  |
| `batfishDevServer` | `BatfishDevServerPluginContract` |  |
| `batfishOutput` | `BatfishOutputContract` |  |
| `batfishReporter` | `BatfishReporterContract` |  |
| `batfishWorkspace` | `BatfishWorkspaceContract` |  |
| `batfishWebpack` | `BatfishWebpackContract` |  |
| `batfishRspack` | `BatfishRspackContract` |  |
| `batfishStylesheets` | `BatfishStylesheetsContract` |  |
| `batfishAssets` | `BatfishAssetsContract` |  |
| `batfishHtml` | `BatfishHtmlContract` |  |
| `batfishServer` | `BatfishServerContract` |  |
| `batfishWatcher` | `BatfishWatcherContract` |  |
| `batfishBabelrc` | `BatfishBabelrcContract` |  |

### `BatfishApp`

Public return value of `createApp` / `createBatfishApp`.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `ctx` | `BatfishCordisContext` | Root Cordis context with all built-in services. |
| `emitter` | `BatfishEventEmitter` | Legacy EventEmitter facade for Node API consumers. |
| `configService` | `BatfishConfigServiceContract` | Validated configuration service. |
| `ready` | `Promise<void>` | Resolves after services, user plugins, and the command plugin are ready. |
| `dispose` | `dispose(): Promise<void>` | Dispose the Cordis context and run plugin/service disposers. |

### `BatfishCordisComponent`

Cordis plugin component alias used in public option types.

```ts
type BatfishCordisComponent = Component;
```

## CLI

Parsed CLI argument and flag types.

### `BatfishCliFlags`

Typed flags produced by the Batfish CLI argument parser.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `config?` | `string` | Path to the Batfish configuration module. |
| `verbose` | `boolean` | Enable verbose output. |
| `stats` | `boolean` | Enable Rspack stats output for builds. |
| `debug` | `boolean` | Enable debug mode. |
| `host?` | `string` | Development server hostname or IP address. |
| `port?` | `number` | Preferred development server port. |
| `strictPort?` | `boolean` | Fail instead of selecting another port when the preferred port is in use. |
| `open?` | `boolean \| string` | Open the local development URL in the default browser when ready, optionally at a site-relative path. |
| `target?` | `string` | Babel target for `write-babelrc`. |
| `dir?` | `string` | Output directory for `write-babelrc`. |
| `include?` | `string \| string[]` | Page glob(s) to include during `start`. |
| `browsers?` | `string \| false` | Browserslist override for development. |
| `production?` | `boolean` | Force production mode. |
| `clear?` | `boolean` | Whether the output directory should be cleared. |
| `[flag: string]: unknown` | `[flag: string]: unknown` | Allow arbitrary additional flags parsed from the command line. |

### `BatfishParsedCliArgs`

Result of parsing `process.argv` style arguments.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `input` | `string[]` | Positional command and arguments. |
| `flags` | `BatfishCliFlags` | Parsed flags keyed by camelCase name. |

### `BatfishCliFlagDefinition`

Metadata describing a supported CLI flag.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `type` | `'string' \| 'number' \| 'boolean'` | Value type expected by the flag. |
| `alias?` | `string` | Single-letter alias. |
