# ADR 0034: Real HMR and lazy compilation in development

## Context

Development mode originally relied on a custom SSE live-reload channel: page
sources were watched outside Rspack by `watchContext`, changed page modules
were imported with a `?batfish-watch=<version>` cache-busting query, and every
compilation ended in a targeted or full `window.location.reload()`. That
approach was reliable but could not preserve client state, forced Rspack to
rebuild whole page modules eagerly, and did not match the hot-update experience
of VitePress or Rspress. Batfish's client runtime package is strict ESM
(`"type": "module"`), which also exposed an Rspack HMR pitfall: the stock
`HotModuleReplacementPlugin` only rewrites `module.hot` in CommonJS or auto
modules, so strict ESM entries must use `import.meta.webpackHot` instead.

## Decision

- Use Rspack's native watcher (`experiments.nativeWatcher: true`) in the
  development-server client configuration only, for lower edit-to-HMR latency
  and fewer unnecessary filesystem events. Production and static builds keep
  the default configuration, and projects can opt out through
  `webpack.clientTransform`.
- Enable Rspack's `HotModuleReplacementPlugin` in development and disable
  emitting errored compilations (`optimization.emitOnErrors: false`) so a syntax
  error keeps the last good UI and a subsequent fix can still be applied by
  HMR instead of leaving a half-written hot update that forces a full reload.
- Turn on Rspack top-level `lazyCompilation` for client compilation with
  `entries: false`, `imports: true`, and a base-aware trigger prefix
  (`<base><assetsDir>/_rspack/lazy/trigger`). Request initial and navigated page
  chunks on demand. `HMRBridge.attachCompiler(compiler)` installs
  `BatfishRspackBridge.lazyCompilationMiddleware(compiler)` on the dev server
  through the new `use(middleware)` hook, which runs middleware before SSE
  handling, base-path stripping, and static file serving.
- Let Rspack watch page sources directly (`ignored: [/node_modules/]`) and
  remove the `?batfish-watch` version query from generated page modules so
  edits resolve to the same module identity. `watchContext` now only updates
  route metadata and rewrites the context/page modules when the page set or
  page modules change.
- Make every generated page module and every client entry self-accepting with
  `import.meta.webpackHot`. The four entries (`render-batfish-app`,
  `render-batfish-app-vue`, `render-batfish-spa-app`,
  `render-batfish-spa-app-vue`) register `setupBatfishHmr({ hot, refresh })`.
  `hmr-client.ts` exposes `window.__batfishHmrHandler`, called by the inline
  HTML SSE client on the new `hmr` event. The handler runs
  `hot.check(true)`, queues concurrent events, and refreshes the current route
  page module on success. If `check` returns no update, throws, or the hot
  runtime is not idle, it falls back to a route-scoped or full reload.
- `HMRBridge` compares route signatures per compilation. When routes are
  unchanged it emits `{ type: 'hmr', hash, routes }` so the client applies the
  hot update (and can fall back to reloading only matching routes). When the
  route set, 404 route, or shared chunk changes, it emits a `reload` event as
  before. CSS keeps using the existing `css` event with `?t=` cache busting.
- Enable React Fast Refresh for development server client builds when the
  project uses React >= 16.9 and has the optional `@rspack/plugin-react-refresh`
  and `react-refresh` packages installed. The new
  `BatfishFrameworkContract` methods (`supportsReactRefresh`,
  `resolveReactRefreshPlugin`, `resolveReactRefreshBabelPlugin`) resolve them
  lazily from the project through the `batfishFramework` Cordis service, and
  include them in the framework compiler cache fingerprint.
  - `create-webpack-config-client` adds `ReactRefreshRspackPlugin` with
    `forceEnable: true` only for dev-server, non-production React builds, and
    passes `devServer: true` into the shared base config so static Node builds
    and Vue builds never enable it.
  - The default SWC code loader sets `jsc.transform.react.refresh: true`;
    custom Babel code loader configurations append `react-refresh/babel` only
    to the JS/TS loader (Markdown and the `md` fallback loader stay unchanged
    so they cannot double-transform). The plugin's injected runtime entry
    executes before React DOM registers its renderer, so `performReactRefresh`
    can preserve function component state. Projects missing the optional
    packages keep the previous HMR refresh behavior without failing builds.
- Preserve framework roots across HMR refreshes:
  - React caches the root on the container (`__batfishReactRoot`);
    `BatfishApp` and `BatfishSpaApp` re-render when `pageModule` changes, and
    `Router.getDerivedStateFromProps` adopts a new
    `startingComponent`/`startingProps`.
  - Vue caches the root instance on the container (`__batfishVueApp` /
    `__batfishVueRoot`); `createBatfishVueRoot` exposes `updatePageModule` and
    `applyHotUpdate`, retaining a component when its `__hmrId` is unchanged so
    the Vue loader's own template/CSS hot update stays in place, and unmounting
    the previous app before mounting a replacement root when necessary.
  - Prefer `rspack-vue-loader` for Vue SFC compilation and fall back to
    `vue-loader` for projects that have not switched yet. `rspack-vue-loader`
    registers per-block hot handlers that route template and style edits
    through Vue's in-place `__VUE_HMR_RUNTIME__.rerender`, avoiding the module
    self-accept/reload path in `vue-loader` that remounts the page component and
    resets local state. Script edits still use Vue's standard `reload`
    semantics and recreate the edited component. Both loaders remain optional
    peers and the Vue starter installs only `rspack-vue-loader`.
  - Because `rspack-vue-loader` derives production component scope ids with
    SHA-256 instead of `hash-sum`, Vue SFC style extraction uses the same id
    algorithm as the active loader. Otherwise the extracted and inlined CSS
    selectors would not match the server-rendered `data-v-*` attributes.
- Surface compilation errors in the browser instead of silently leaving a lazy
  navigation pending:
  - `watch-webpack` reports errored compilations through the new
    `BatfishHmrContract.handleCompilationError` hook, which normalises Rspack
    stats into `BatfishDevCompileError` entries (message plus best-effort file
    path: loader chains and request queries stripped, virtual identifiers kept,
    cwd-relative paths preferred) and broadcasts an SSE `overlay` event.
  - `HMRBridge` debounces overlay broadcasts by 200 ms so transient compile
    errors from adding/removing pages do not flash, and emits `{ type: 'overlay',
    errors: [] }` before the next successful HMR/reload event. The inline dev
    client renders a `role="alertdialog"` overlay with the failing path and code
    frame, and `html.batfish-dev-error` hides the otherwise stuck route progress
    indicator. On narrow viewports the overlay tightens its padding and lets
    code frames scroll horizontally so the layout stays intact.
  - Global stylesheets are compiled outside Rspack, so `watch-css` normalises
    PostCSS failures with `extractStyleCompileErrors` and reports them through
    `BatfishHmrContract.handleStyleErrors`. `HMRBridge` tracks stylesheet and
    Rspack errors independently, coalesces both sources into one overlay
    payload, and only removes the overlay when every source has recovered;
    after a stylesheet fix it clears the overlay before emitting the `css`
    stylesheet refresh. The inline dev client updates the overlay only from
    explicit `overlay` events, not `hmr`/`reload` notifications, so a
    stylesheet error stays visible while JavaScript HMR applies underneath.
    The dev server remembers the latest `overlay` event and replays it to
    every newly connected SSE client, so reloading the page or reconnecting
    while an error is active restores the overlay, while a cleared overlay is
    replayed as an empty error list to remove stale UI.
  - `watchCss` recursively scans local stylesheets for local `@import`
    dependencies, watches existing imported files, and watches an existing
    parent directory of a missing import so creating that file triggers a
    rebuild.
    The watch plan is refreshed on changes (also adding/unwatch paths when
    imports are added or removed), unrelated files in watched directories are
    ignored, and changes to an imported dependency clear the per-watch
    stylesheet compile cache so PostCSS plugins that inline imports recompile
    the updated CSS. The dev HTML template marks the Batfish stylesheet link
    with `data-batfish-stylesheet`, and the inline CSS refresh handler only
    cache-busts that managed link, leaving external or page-provided
    stylesheet links untouched.
  - Non-page static assets are copied by `nonPageFiles.watch`, which now emits
    an `asset` reload event with the copied file path and a `change` or
    `unlink` action instead of a generic full-page `reload`. Junk files
    (`.DS_Store`, `Thumbs.db`, and similar) are ignored by the watcher, files
    filtered out by `pages.ignore` are skipped after the copy check, and
    deleting a file that was never copied to the output directory does not
    trigger a reload. The inline dev client handles `asset` events for
    `change` actions by finding same-origin DOM references to the asset URL
    (`src`, `href`, `poster`, `data`, `srcset`, and SVG `xlink:href`, skipping
    scripts) and cache-busting those references with a `batfish-asset` query
    parameter so the updated file loads in place without losing page state.
    When the asset is referenced by a stylesheet rule, is deleted, or has no
    matching DOM reference, the client falls back to the normal full reload.
  - The dev server tags every SSE connection with a `server` event carrying a
    per-process `instanceId`, sent once the initial compilation has settled
    (`BatfishDevServer.markReady`, called by `HMRBridge` after the first
    successful compilation; the result is remembered if the compilation
    finishes before server attachment). The inline client remembers the first
    id seen in the page and reloads when a reconnecting EventSource reports a
    different one, so open pages recover automatically after restarting
    `batfish start` instead of keeping stale module graphs, HMR hashes, or
    overlay state. Gating the event on initial compilation avoids reloading a
    reconnecting page into the cleared output directory before its HTML exists.
    The same-id reconnect path (network blips, bfcache restore) stays
    reload-free.
  - `batfish start` runs behind a lightweight CLI supervisor
    (`packages/cli/src/dev-server-supervisor.ts`) that polls the resolved
    Batfish configuration module for mtime or size changes, debounces bursts
    from editor saves, stops the current development-server child, and starts
    a fresh child with the original CLI arguments and inherited stdio. The
    child listens on the supervisor IPC channel and exits if the supervisor
    disconnects, preventing orphaned servers from holding the port when the
    parent is killed abruptly. Saving the config therefore reloads open pages
    into a fresh process with the new configuration through the server
    instance-id reload above. The child reports over IPC once it has loaded
    the configuration module; if a config-triggered replacement exits before
    sending that message (for example, a syntax error or an exception thrown
    by the edited config), the supervisor logs that the configuration failed
    to load and keeps watching the config file, so saving a fixed config
    starts a new server without rerunning the CLI. Initial startup failures
    and unexpected exits after a successful config load still propagate. The
    supervisor also scans the configuration module for relative local imports
    (recursively across static imports, re-exports, dynamic imports, and
    CommonJS `require` calls, resolving extensionless files and directory
    indexes while ignoring packages and `node_modules`) and polls those files
    with the same `fs.watchFile` interval. Editing a config helper restarts the
    server just like editing the config itself; the watch set is refreshed when
    the config or any dependency changes, and missing local import candidates
    are watched so creating an expected file can retry a failed load.
  - Add `batfish start --open`. Once the development server reports readiness,
    the supervised child sends the actual port and configured base path to the
    supervisor over IPC. The supervisor constructs the local URL and launches
    the platform browser opener (`open` on macOS, PowerShell `Start-Process` on
    Windows, `xdg-open` on Linux, or the `BROWSER` override) detached from the
    server process. Browser launching is guarded per CLI invocation, so manual
    or config-triggered restarts and recovery from a failed config do not open
    duplicate tabs.
  - Recover from failed lazy route chunks instead of leaving the previous page
    with a stuck progress indicator. The inline dev client dispatches a
    `batfish:dev-overlay` window event whenever the compile-error overlay
    becomes visible or clears. `changePage` detects chunk-load errors from the
    route's `getPage()` promise: in development it waits for an active overlay
    to clear (or for a newly shown overlay within 5 seconds) and then retries
    the pending page load while keeping `changeStart` callbacks single-fired
    and navigation tokens current, so a newer navigation cancels the retry; in
    production a stale page chunk triggers a one-time hard navigation to the
    target URL guarded by a 10-second `sessionStorage` cooldown, preventing
    refresh loops when the target itself cannot load. Non-chunk errors are
    rethrown immediately.

## Consequences

- Editing React or Vue pages, shared components, and CSS in `batfish start`
  applies in the browser without a full page load, and lazy compilation
  defers compiling pages or imports that have not been requested yet. The dev
  server uses Rspack's native Rust watcher to pick up edits.
- Browser syntax errors and PostCSS stylesheet syntax errors preserve the last
  good page/styles and show an error overlay with the failing file and code
  frame; after fixing the source the overlay clears automatically, HMR or CSS
  refresh resumes, and a pending lazy navigation completes.
- Adding/removing pages or changing the route set still reloads (or
  route-targetedly reloads) because context modules and the route table changed.
- With React Fast Refresh available, editing React function components and
  TSX/JSX pages in standard or SPA mode updates them in place and preserves
  component local state; React Fast Refresh re-runs effects after a refresh,
  and modules with non-component exports can trigger a broader boundary
  refresh. Without the optional packages, React HMR still replaces modules
  without a full page load but may remount edited components and reset state.
- With `rspack-vue-loader`, editing Vue templates and styles updates in place
  via `rerender`, preserving component local state and DOM node identity;
  editing a component script reloads that component and resets its state as
  Vue documents. Projects still on legacy `vue-loader` keep building, though
  template edits there may remount the component and reset state.
- Support binding the development server to a configured host through
  `host` and `batfish start --host [host]` (bare `--host` binds `0.0.0.0`).
  Local URLs, browser opening, and server startup messages use the configured
  host (bracketing IPv6 addresses), while wildcard or omitted hosts keep
  showing localhost plus the external address and a specific host suppresses
  the separate external URL.
- Support `strictPort` and `--strictPort` on `start` and `serve-static` so a
  busy preferred port fails with a clear error (including the conflicting
  process when available) instead of silently choosing another port. Port `0`
  continues to request an OS-assigned port. Strict port checks run before
  clearing output or starting watchers, and port availability is probed against
  the configured host so loopback-only conflicts are detected. Configuration
  validation no longer deletes generated context, route manifest, or page
  modules from `cacheDir`, so a failed or concurrent CLI invocation does not
  corrupt a running development server's generated files. Startup failures
  from the dev-server lifecycle are reported through `batfish/start/error` and
  exit the CLI child instead of leaving it running without a server.
- The live-reload SSE stream assigns monotonically increasing event ids to
  server, overlay, and update events, and reconnecting pages supply the last
  seen id either through the standard `Last-Event-ID` header or a `since` query
  parameter when the page reconnects itself after a bfcache restore. If the
  server has broadcast newer events while the page was disconnected, it sends a
  reload event on reconnect so the page catches up with every emitted asset
  instead of keeping a stale module graph. Fresh page loads and reconnects that
  did not miss any events skip the reload.
- HMR notifications are applied as a chain of hot updates rather than assuming
  a single `hot.check(true)` reaches the notified compilation hash. Several
  open pages can trigger lazy compilations back-to-back, especially right after
  a dev-server restart, and each hot-update manifest only advances the runtime
  one step. The browser keeps checking until its runtime hash matches the hash
  from the newest SSE notification, then refreshes once; if the runtime cannot
  advance (or a check returns no update) it falls back to a scoped page reload.
  Server-ready events also carry the current compilation hash so a freshly
  loaded page whose scripts were fetched between compilations reloads instead
  of waiting on a lazy chunk whose update it missed.
- Inline HTML fallback clients still reload when no HMR handler is present
  (`__batfishHmrHandler` missing) or when the server emits `reload`.
- Restarting the dev server reloads pages that were already open once their
  SSE connection reconnects to the new process; reconnecting to the same
  process keeps the page state intact. Saving the Batfish configuration module
  while `batfish start` runs triggers this restart automatically with the new
  configuration, and programmatic `start()` callers keep running in-process
  without a supervisor. When saving the config produces a module that fails to
  load, the supervisor stays alive and waits for the next save to retry; fixing
  the config restarts the server and open pages reload automatically. Editing a
  local module imported by the config also triggers the same restart and page
  reload, so shared config helpers stay in sync during development. With
  `--open`, the default browser opens the actual local URL (including the
  configured base path, host, and auto-selected port) once per `batfish start`
  invocation and again only if a config restart changes that URL; later config
  restarts with the same URL reuse the already-open tab and reload it. Passing
  `--open [path]` opens that path relative to the configured base path (for
  example `--open /about/` with base `/docs/` opens `/docs/about/`).
- Uncaught browser errors and unhandled promise rejections show a separate
  dismissible runtime-error overlay with the message and stack, captured from
  inline dev-client listeners installed before the page bundle runs. Browser
  extension errors, `Script error.` without details, and benign
  `ResizeObserver` loop notifications are ignored; the runtime overlay is
  replaced by compile/stylesheet overlays and clears on the next HMR event or
  page reload.
- Compile and stylesheet error file paths in the development overlay are
  buttons that ask the dev server to open the file in the local editor at the
  reported line/column (including Rspack's `╭─[line:column]` code frames and
  PostCSS locations). The server only accepts existing files resolved inside
  the project directory, and the launcher prefers `LAUNCH_EDITOR` (including
  `{file}`/`{line}`/`{column}` templates), then editor hints from
  `VSCODE_IPC_HOOK_CLI`/`CURSOR_TRACE_ID`/`TERM_PROGRAM`, then common CLI
  editors (`code`, `cursor`, `code-insiders`, `windsurf`, `codium`, `subl`,
  `zed`), wrapping Windows `.cmd` shims through `cmd.exe`.
- When the live-reload stream cannot reconnect for 1.5 seconds, the page
  shows a lightweight "Development server disconnected" overlay explaining
  that it will reload automatically once the server is back. This covers
  config restarts that are waiting for a fixed configuration; the notice also
  mentions opening the new terminal URL if the port or base path changed. The
  overlay clears on reconnect or navigation.
- When a route chunk fails to load because its page does not compile in
  development, clicking that route keeps the current page until the overlay
  clears, then completes the navigation to the fixed page without a full
  reload. In production, a stale page chunk reloads the target URL at most once
  within the cooldown window so users recover after a new deployment without
  entering a refresh loop.
- Editing a stylesheet imported by a local `@import` triggers recompilation of
  the global stylesheet and a hot stylesheet refresh without reloading the
  page; CSS refresh cache-busting applies only to the Batfish-managed
  stylesheet link, so external stylesheet links keep their original URLs.
- Editing a copied static asset that is referenced by a DOM media or link
  attribute refreshes that reference in place and keeps page state; assets
  referenced by CSS, deleted assets, and assets without a matching DOM
  reference keep the previous full-reload behavior. Junk files and ignored
  files no longer cause needless copies or reloads.
