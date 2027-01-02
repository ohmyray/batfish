# Changelog

## Unreleased

- Load `.env`, `.env.<mode>`, `.env.local`, and `.env.<mode>.local` files from the project directory before evaluating the Batfish config, preserving variables already set in the process environment; during `batfish start`, watch these files and automatically restart the development server with the updated environment (reusing the persistent cache) when they change, including when the CLI itself was launched through Bun
- Include a fingerprint of the effective env file values in incremental build state, HTML cache keys, and Rspack persistent cache versions, so changing `.env` values invalidates production incremental builds even when environment variables are read from configuration closures, `data` selectors, or plugins instead of top-level config fields
- Move the default `cacheDir` from `_batfish_tmp` at the project root to `node_modules/.cache/batfish` (and the isolated development workspace to `node_modules/.cache/batfish/dev/site` and `node_modules/.cache/batfish/dev/cache`), so temporary caches stay nested with other tool caches and existing explicit `cacheDir` configuration continues to work

- Add `strictPort` configuration and `--strictPort` CLI flag for `start` and `serve-static` to fail with an error when the preferred port is already occupied instead of automatically selecting another port; kebab-case CLI flag names such as `--strict-port` are also normalized
- Preserve `--port 0` for OS-assigned ports and honor explicit negative or `false` CLI overrides (`--no-strict-port`, `--strictPort=false`, `--no-browsers`) instead of ignoring them in favor of config-file values; malformed non-numeric port flags are still ignored
- Probe loopback and local interface addresses as well as wildcard hosts when checking port availability so strict-port checks and automatic port fallback detect listeners bound to `127.0.0.1` or another specific address on macOS and Windows
- Use platform-specific basename rules when detecting editor executable names so Windows `.cmd`/`.bat` paths resolve editor arguments consistently across platforms
- Keep generated context, route manifest, and page modules in `cacheDir` when validating configuration so starting another command or failing a strict port check cannot delete files used by a running development server; port conflicts are also detected against a specific configured host instead of only wildcard addresses
- Apply chained HMR hot updates one step at a time until the browser runtime reaches the hash from the latest server notification, and include the current compilation hash with server-ready events so freshly loaded pages reload when their scripts were fetched between compilations. This prevents pages left permanently loading when several open tabs trigger lazy compilation back-to-back during a development server restart.

- Allow `batfish start --open [path]` to open a site-relative page under the configured base path (for example `--open /about/` or `--open=/guide/`) while preserving bare `--open` behavior and URL deduplication across config restarts
- Support `host` configuration and `batfish start --host [host]` (bare `--host` listens on all interfaces) to bind the development server to a specific hostname or IP, format IPv6 hosts for URLs, suppress the external URL when bound to a specific host, and use the configured host for `--open` and printed URLs
- Resume the development server's SSE stream with event ids so a page that reconnects after missing hot updates (for example after an offline period or a bfcache restore) reloads once to catch up instead of staying stale
- Re-run the `--open` browser launch when a config restart changes the development server's port or base path (deduplicating identical URLs across restarts), and mention the terminal URL in the disconnect notice when the old page cannot reconnect
- Show a dismissible browser overlay for uncaught runtime errors and unhandled promise rejections, including stack details, while ignoring extension/ResizeObserver noise; the runtime overlay yields to compile/stylesheet overlays and clears on the next HMR update or page reload
- Make compile and stylesheet error file paths in the development overlay clickable so they open in the local editor; the dev server validates project files and supports `LAUNCH_EDITOR` templates plus VS Code, Cursor, Windsurf, Sublime Text, and Zed detection
- Show a "Development server disconnected" overlay after the dev server's live-reload stream has been unavailable for 1.5 seconds while waiting for a restart (for example after saving a broken configuration), and clear it automatically when the server reconnects or the page reloads
- Expand Windows 8.3 short temporary directory paths in page and data module tests so Vite can load generated modules on Windows CI runners
- Add a GitHub Pages deployment workflow that builds the documentation site and publishes it to `https://ohmyray.github.io/batfish/`
- Fix the documentation site search combobox announcing an expanded results list and `aria-controls` target when no result list is rendered
- Make the documentation site's mobile GitHub link announce its label, expose the mobile docs toolbar as a landmark, and make horizontally scrollable Markdown tables keyboard-focusable with a visible focus ring
- Make the documentation site skip link move keyboard focus to each page's main content landmark, and add alt text to logo images in the README and documentation so generated pages always include image alternatives
- Follow live system light/dark preference changes on the documentation site when no explicit theme is stored, while keeping manual theme choices stable
- Fix the documentation site keeping the dark browser theme color after initial hydration and navigation, remove the duplicated sticky-header anchor offset that kept the previous table-of-contents entry active, and give the mobile search input a 44px touch target
- Align the React docs starter with the Vue starter: add a styled 404 page and favicon, a skip link and focusable main landmark, mobile-scrollable active navigation, 44px touch targets, reduced-motion support, and consistent keyboard focus styles

- Prefer `rspack-vue-loader` (falling back to legacy `vue-loader`) for Vue SFC compilation so developing template and style edits use Vue's in-place `rerender` and preserve component local state and DOM node identity; script edits keep Vue's standard component reload semantics, and the Vue starter now installs `rspack-vue-loader` instead of `vue-loader`
- Match the active Vue loader's production component scope id when extracting SFC styles (`sha256` for `rspack-vue-loader`, `hash-sum` for legacy `vue-loader`) so server-rendered `data-v-*` attributes, inline critical CSS, and the extracted stylesheet stay in sync
- Upgrade `@rspack/core` to 2.4 for improved HMR reliability (fewer unnecessary hot updates, loading new chunk dependencies before applying updates, and avoiding mixed chunk versions during lazy compilation), adopt the new default persistent cache backend, and include the installed Rspack version in Batfish's persistent cache fingerprint so runtime upgrades invalidate stale caches
- Use Rspack's Rust native file watcher (`experiments.nativeWatcher`) for dev-server client builds to reduce edit-to-update latency, scoped to `batfish start` so production builds are unchanged and overridable through `webpack.clientTransform`
- Enable real Rspack HMR in development for React and Vue (standard and SPA): page/component/CSS edits update in place without a full page reload via SSE `hmr` events, `import.meta.webpackHot` self-accepting entries and page modules, reused React/Vue roots, and route-scoped fallback reloads
- Enable Rspack lazy compilation for development client imports, attach its middleware through the dev server and HMRBridge, watch page sources natively with stable module paths, and keep the last good UI when a syntax error occurs (`optimization.emitOnErrors: false`)
- Show development compilation errors in a browser error overlay with the failing source path and code frame, debounce transient compile errors during page add/remove, clear the overlay automatically after a successful compile or HMR update, and keep the overlay responsive on narrow viewports
- Show global stylesheet (PostCSS) compilation errors in the same development browser overlay while preserving the last good CSS, track stylesheet and Rspack errors independently in HMRBridge so fixing one does not hide the other, keep the overlay visible while JavaScript HMR continues underneath, and clear it before refreshing stylesheets after a fix
- Replay the latest development overlay event to newly connected SSE clients so reloading the page or reconnecting while a compile or stylesheet error is active restores the overlay, and sync the cleared state after a fix so stale overlays do not persist
- Send the dev server's instance id on the live-reload SSE stream and automatically reload open pages when EventSource reconnects to a restarted server, once the new server's first compilation has settled, so pages pick up fresh HTML and HMR state instead of holding stale module graphs, overlay state, or racing the cleared output directory
- Recover from failed lazy route chunks: in development, wait for the compile-error overlay to clear before retrying the pending navigation (keeping route-change start callbacks single-fired and cancelling stale navigations); in production, hard-navigate to the target URL once with a `sessionStorage` cooldown to recover from stale deployments without refresh loops
- Watch local stylesheets imported through `@import` in development, dynamically track added or removed imports (including watching for missing imported files to be created), invalidate the per-watch CSS compile cache when imported dependencies change so PostCSS import-inlining plugins recompile, and restrict CSS refresh cache-busting to the Batfish-managed stylesheet link so external stylesheet links are not rewritten
- Live-refresh DOM references to changed static assets in development without a full page reload (including `src`, `href`, `poster`, `data`, `srcset`, and SVG references), fall back to a full reload when the asset is referenced by stylesheets or is deleted, and stop junk or ignored files from triggering copies or reloads
- Automatically restart the `batfish start` development server when its configuration module changes, using a lightweight CLI supervisor that preserves the original CLI arguments and lets open pages pick up the fresh server through the existing instance-id reload; children exit when the supervisor disconnects so servers are never orphaned
- Keep the `batfish start` config supervisor alive when a config-triggered restart fails to load the edited configuration, waiting for the next configuration save to retry and recover without rerunning the CLI
- Watch local modules imported by the Batfish configuration (including nested imports, re-exports, dynamic imports, CommonJS requires, and missing local candidates) in the `batfish start` supervisor so editing a shared config helper restarts the development server and reloads open pages
- Add a `batfish start --open` flag that opens the configured local development URL in the default browser once the server is ready; the supervisor opens it only once per CLI run so config restarts do not spawn extra tabs, and the `BROWSER` environment variable can override the browser launcher
- Normalize CRLF line endings in the dev HTML template assertions so the unit test suite also passes on Windows checkouts
- Keep the documentation site's search query, results, and mobile navigation drawer open across React Fast Refresh updates by guarding locale and route reset effects with refs, while still resetting on real locale or route changes
- Enable React Fast Refresh in development when React >= 16.9 and the optional `@rspack/plugin-react-refresh` plus `react-refresh` packages are installed, preserving component local state across TSX/JSX page and component edits in standard and SPA modes for both the default SWC loader and custom Babel configs; expose lazy resolution through `batfishFramework` and include the React starter packages
- Remove React 18 development console warnings by loading `createRoot`/`hydrateRoot` from `react-dom/client` (with a React < 18 legacy fallback) and migrating the router and `withLocation` HOC from legacy context to `React.createContext`, while keeping React 15 compatibility
- Prevent development browsers from requesting a missing `/favicon.ico` by shipping a marked fallback icon in the HTML template and removing it once a page framework provides its own icon
- Server-render `VueIsland` components during React static builds and hydrate the captured markup on the client instead of rendering an empty container
- Show an accurate ready message and built-files path when previewing production output with `batfish serve-static`
- Fix documentation site links: prefix root-relative links with the deployment base, point repository-only docs and package paths to GitHub, and make the localized 404 language switch target a valid route
- Extract Vue SFC `<style>` blocks (including scoped styles) into the production stylesheet so server-rendered pages and Vue islands are styled before hydration and without JavaScript
- Fix generated API documentation checks on Windows CRLF checkouts by normalizing source and existing Markdown line endings
- Make the unit test suite path-portable on Windows by normalizing path separators, file URLs, and snapshot expectations
- Centralize cross-platform path normalization with Vite-style `slash` and `normalizePath` helpers and reuse them across build, cache, loader, and test utilities
- Move framework-specific React and Vue compiler packages out of core dependencies into optional peers, resolved lazily through the new `batfishFramework` Cordis service with clear missing-package errors
- Include the required framework compiler packages in the generated React and Vue starters
- Extend browser E2E coverage to Vue SFC hydration, TSX, SPA navigation, scoped styles, 404, mobile layout, and Vue islands prop sync
- Limit browser E2E and performance budget CI steps to Ubuntu and avoid rebuilding packages twice in the documentation CI step
- Add a Vue-ready `tsconfig.json` and `src/env.d.ts` module declarations to the Vue docs starter and document the included editor type-checking setup
- Include resolved framework compiler package fingerprints in persistent, HTML, and build-state cache keys so upgrading optional React or Vue compiler dependencies invalidates caches automatically

## 3.2.0

- Add optional Vue renderer support with `framework: 'vue'`: Vue single-file component pages with HTML-comment front matter, Vue SSR and client-side hydration, Vue Markdown layout via `markdown.wrapper`, and `useBatfishHead` for document head management
- Add the Vue docs starter to `create-batfish` via `--vue` / `--framework vue`, including a Vue SFC docs layout and an example `.vue` page
- Add Vue SFC islands for React sites via `vue: { islands: true }` and `VueIsland` from `@israyyo/batfish/modules/vue-island`
- Add Vue JSX/TSX support in Vue mode: `.tsx`, `.jsx`, `.ts`, and `.js` pages/components plus Vue SFC script blocks compile with Babel and `@vue/babel-plugin-jsx`
- Fix `useBatfishHead` so page-level hooks take precedence over layout hooks and head state stays correct across client-side navigation
- Keep React as the default renderer and mark Vue peer dependencies optional so React projects do not install Vue
- Add runnable `examples/vue` and `examples/vue-islands` examples and smoke-build them in CI
- Fix Vue Markdown layouts receiving `frontMatter.headings` when rendered by the page module
- Fix URL joining so root-relative bases and assets directories do not produce protocol-relative `//assets/...` stylesheet and live-reload URLs

## 3.1.0

- Add `@israyyo/create-batfish` and the `npm create @israyyo/batfish@latest` docs starter with a responsive documentation layout, sidebar navigation, table of contents, styles, and example Markdown pages
- Pin `cordis` to `4.0.0-rc.16` in published packages so fresh installs from npm stay compatible with the Cordis service API

## 3.0.0

- **Breaking:** rename configuration options to shorter, framework-style names (for example `base`, `origin`, `srcDir`, `outDir`, `assetsDir`, `styles`, `appWrapper`, `browsers`, `markdown`, `data`, `assetsInclude`, `pageCss`, `inlineCss`, `promisePolyfill`, and `emptyOutDir`)
- **Breaking:** group related options under `router`, `pages`, `devtool`, `webpack`, `babel`, and `postcss` namespaces, including `webpack.static` and `babel.include`/`exclude`
- **Breaking:** remove legacy configuration key aliases and the config normalization layer; unknown old property names are now rejected during validation
- Update documentation, type declarations, generated API docs, and all examples for the canonical configuration names
- Add Cordis plugins and services for build orchestration, content rendering, assets, caching, optimization, and performance analysis, with improved HMR cleanup and Windows compatibility
- Minify stylesheets with Lightning CSS and reduce build overhead across incremental and watch builds

## 2.4.13

- Reorganize core, webpack, and test sources by functional domain, emit native ESM packages, and keep extensionless relative imports in source
- Extract JSDoc API documentation generation into the publishable `@israyyo/batfish-plugin-docs-api` Cordis service package with schema validation, generation events, and watch lifecycle
- Add the `batfishPlugins` Cordis lifecycle service with `use`, `update`, `restart`, and `dispose`, plugin change events, and schema-validated plugin configuration
- Replace browser-sync with a lightweight Server-Sent Events live-reload endpoint driven by Batfish's own watchers, with targeted CSS stylesheet refresh and page reloads
- Add opt-in incremental static HTML caching (`incremental: true`) keyed by bundle, asset manifest, CSS, and HTML configuration inputs
- Remove unused `browser-sync`, `core-js`, `prop-types`, and `@mapbox/query-selector-contains-node` dependencies from core
- Remove remaining `@ts-nocheck` directives from tests, type the test suite under strict TypeScript, and tighten dev-server and Cordis service contracts
- Add browser E2E live-reload checks and performance budget gates
- Speed up build hot paths by replacing globby scans with a lightweight recursive file walker and lazy-loading globby only for custom glob patterns
- Extend `incremental: true` to cache compiled CSS for literal local stylesheets without referenced assets or imports
- Lazy-load Autoprefixer, UglifyJS, and replace `assets-webpack-plugin` with a lightweight manifest writer; skip HTML/inline-CSS module preloading when incremental builds may reuse cached HTML
- Add a conservative flat-YAML front matter parser with js-yaml fallback, and lazy-load PostCSS, `concat-with-sourcemaps`, and `postcss-url` so warm incremental builds skip unused parser and CSS compiler dependencies
- Persist development Rspack builds with mode-isolated cache versions, use lighter development source maps and disable `pathinfo`, cache page metadata and generated page modules during watch rebuilds, and overlap Webpack compilation with CSS, asset, and dev-server setup
- Add the `examples/mapbox-gl-js-docs` documentation-site example with data selectors for navigation and filters, downstream-style `?code` and `?iframe` example loaders, a Markdown rehype link plugin, a responsive docs shell, and an interactive examples gallery
- Cache incremental static HTML per page using route chunk hashes, reuse unchanged pages while injecting the current runtime manifest, and inline CSS only for newly rendered pages
- Add a no-change incremental build fast path that validates source snapshots, compiler dependencies, and existing outputs before skipping compilation, CSS, asset copying, and HTML rendering
- Target development live reloads to affected routes by comparing client chunk hashes and route manifests, falling back to a full reload when shared chunks, 404 routes, or the route set change
- Bound concurrency for static page rendering, HTML cache, CSS inlining, and asset copy I/O; reuse all cached pages for CSS-only edits when stylesheets stay external by injecting the current stylesheet URL separately
- Skip compiling the static renderer bundle when every route can be restored from the incremental page cache, reusing cached pages directly for external CSS-only and non-page asset edits
- Cache pre-render page templates for inline CSS builds so CSS-only edits reuse every rendered page, skip static bundle compilation, and re-inline the new stylesheet without re-rendering React pages
- Refresh watch-mode page metadata from only the changed page files and coalesce concurrent watcher events before rebuilding the context module
- Fingerprint Batfish core and webpack runtime sources into the development Rspack persistent cache version, HTML page/template cache keys, and incremental build-state key so local compiler changes invalidate cached builds automatically
- Deduplicate destination directory creation and use copy-on-write copy hints for non-page assets, and copy watch-mode asset changes directly instead of expanding each event through globby
- Serialize matched rules directly into each page's filtered inline stylesheet and reuse serialized rule output across pages, skipping `postcss-url` entirely for stylesheets without `url()` declarations
- Enable Node's module compile cache in the CLI when available to reduce repeated CLI startup overhead
- Cache compiled browser bundle artifacts, chunk hashes, and the route manifest for incremental builds whose client sources and dependencies are unchanged, so CSS-only edits skip the client Rspack compilation
- Fuse template-cache restore, inline CSS filtering, page-cache writes, and final HTML output into a single pass for single-process inline CSS builds while keeping output byte-identical
- Add CSS-only incremental build timing, ratio, bundle-cache reuse, and inline CSS refresh gates to the performance budget checks

## 2.4.12

- Migrate the runtime to a Cordis plugin architecture with TypeScript workspace packages for types, webpack runtime, core, and CLI
- Add native JSX/TSX page support, faster Markdown page compilation, and faster static HTML CSS inlining
- Support docs-site internationalization with English and Chinese documentation, localized search, and accessible navigation
- Add sitemap `alternates` support for multilingual `hreflang` links, plus docs-site `robots.txt` and Open Graph/Twitter metadata
- Improve incremental docs-site builds, production output, CLI entry points, and package/version consistency checks

## 2.4.11

- Add a terminal progress bar for build and startup
- Reduce CLI startup and build overhead with lazy-loaded commands and build modules, lightweight replacements for meow, lodash-es, cpy, and cheerio, and faster YAML front matter parsing
- Reuse parsed CSS AST when inlining HTML pages and speed up CSS selector filtering against HTML
- Normalize Windows paths consistently during CSS inlining

## 2.4.10

- Fix vendor splitChunks matching so React DOM is no longer duplicated into both app and vendor bundles
- Speed up CSS inlining with a local HTML/CSS filter, simple class/id selector fast path, in-process handling for small sites, and worker_threads for larger sites
- Cache remote stylesheets on disk with ETag/Last-Modified revalidation, and cache local stylesheets incrementally in watch mode
- Lazy-load CLI commands and postcss-csso to reduce startup time
- Fix `--stats` output, persist Rspack cache with package version and per-target isolation, and avoid rewriting unchanged generated modules
- Upgrade autoprefixer to v10, remove worker-farm and @mapbox/postcss-html-filter dependencies, and declare direct PostCSS/Cheerio dependencies
- Fix Windows path handling and cross-platform snapshots, add GitHub Actions CI, and remove @ts-nocheck from 18 test files

## 2.4.9

- React 18 `createRoot`/`hydrateRoot` support with React 16/17 fallback, SPA prefix initialization, and navigation/router cleanup
- Rspack persistent cache, per-target config cache, `compiler.close()`, and corrected `resolve.fallback`
- Parallel build pipeline, optimized CSS inlining (including Windows glob fix), and debounced watchers
- Fix sitemap, URL prefix, route matching, string escaping, port detection, and error reporting bugs
- Stabilize snapshots, tighten Node 22/CI and lint tooling, and add 11 tests
- Fix `write-cli-doc.js` on Windows, migrate PostCSS plugins and remove legacy URL parsing
- Fix husky 9 pinning, inline script escaping, and duplicate Babel compilation in build

## 2.4.8

- Rename package to `@israyyo/batfish` and declare `@rspack/core` and `webpack-merge` as runtime dependencies
- Fix IPv6 port conflict detection and server bind errors
- Keep `ReactDOM.render` fallback for React 16 compatibility, then upgrade to React 18 `createRoot`/`hydrateRoot`
- Parallelize the build pipeline, cache CSS during inlining, and fix Windows inline CSS path matching
- Stabilize snapshots across drive-letter casing and tighten CI/Node 22 requirements

## 2.4.7

- Upgrade `webpack-merge` to v6 for Rspack

## 2.4.6

- Declare `@babel/preset-typescript` as a runtime dependency

## 2.4.5

- Migrate source and tests to TypeScript, oxlint, Vitest, and Rspack

## 2.4.4

- Fork from Mapbox Batfish 2.4.3

## 2.4.3

- Update dependencies `postcss-html-filter`, `scroll-restorer`, `postcss`, `postcss-csso` and `postcss-url`
- Update snapshot `create-webpack-config-base.test.js` to reflect new deps

## 2.4.2

- update `jsxtreme-markdown` dependencies to 3.0.2

## 2.4.1

- fix static-sitemap vendored package (#377)
- update `jsxtreme-markdown` dependencies to 3.0.1

## 2.4.0

- use node 18/npm 9 (#376)
- various dependency updates

## 2.3.2

- Fix: Update postcss plugins to skip hashes when adding a relative path.
- Revert: Skip urls that begin with `%23clip` in postcss-absolute-urls plugin.

## 2.3.1

- Skip urls that begin with `%23clip` in postcss-absolute-urls plugin.

## 2.3.0

- Update dependencies.

## 2.2.0

- Update caniuse-lite.
- Update `devBrowserslist` default list: `['Edge >= 88', 'Firefox >= 85', 'Chrome >= 88', 'Safari >= 14', 'iOS >= 14.4']`.
- Add `ignoreFile` option to `sitemap` Batfish configuration object. The value of `ignoreFile` is the pathname to a JavaScript file that exports an array of file paths or directories that you do not want Batfish to include in the sitemap.
- Update some devDependencies: react-helmet, husky, lint-staged, prettier, react, react-dom, react-test-renderer.

## 2.1.0

- Update dependencies with security updates.

## 2.0.1

- Fix crash when watching files with `batfish start`.

## 2.0.0

- Upgrade all dependencies. This can affect you in a few ways:
  - You will need to upgrade your `react-helmet` peer dependency to `^6.0.0`.
  - Batfish now uses Babel v7. If you are adding your own Babel plugins, you need to check whether they are compatible with Babel v7, and upgrade them if not.
  - Babel's `preset-env` has changed significantly, so when upgrading you should double-check that your website continues to work in all the browsers you support.

## 1.12.0

- Upgrade to Node 10 and npm 6.
- Update dependencies with security updates.

## 1.11.2

- **Fix**: Revert increase `maxAsyncRequests` and `maxInitialRequests` in `splitChunks` to prevent JavaScript from running out of memory.
- **Fix**: Fix issue where `.md` and `.js` files were not being compiled on `start`.
- **Fix**: Prevent `.md` and `.js` files from being copied on `build` since they will be compiled.

## 1.11.1

- **Fix:** Increase `maxAsyncRequests` and `maxInitialRequests` in `splitChunks` to prevent JavaScript from running out of memory.

## 1.11.0

- **Fix:** Prevent temporary build files from being written to the output directory.
- **Feature:** Batfish no longer generates a stats.json at build time. Pass the `--stats` flag with the `build` command to generate stats.json.

## 1.10.2

- **Fix:** Use core-js@2 and fix core-js modules so that they are required.

## 1.10.1

- **Fix:** Fix undefined Promise in IE 11 by adding core-js (es.promise and es.array.iterator) to the Webpack config `entry`.

## 1.10.0

- Upgrade Webpack to v4.

## 1.9.8

- **Fix:** Fix bug that caused `.json` files in the `pagesDirectory` _not_ to be copied to the `outputDirectory`.
- **Fix:** Fix bug that caused _some_ `unprocessedPageFiles` to _sometimes_ be processed as pages.

## 1.9.7

- **Fix:** Fix Node 10 compatibility by updating `cpy` dependency.
- **Fix:** Update dependencies.

## 1.9.6

- **Deprecate:** Add a deprecation warning when using the `spa` mode.

## 1.9.5

- **Fix:** Remove `^` from `assets-webpack-plugin` dependency to avoid regression.

## 1.9.4

- **Fix:** Use `webpackPlugins` in static HTML build as well as client-side bundle build, as plugins like `DefinePlugin` can provide information that is depended on for building the HTML. _If this breaks a build for you, please open an issue about your use case._

## 1.9.3

- **Fix:** Add `electron` to list of libraries that Webpack should _not_ try to bundle during the HTML build.

## 1.9.2

- **Fix:** Remove production usage of Prettier. Generated files will not be as pretty, but it's worth removing the large dependency and complications it can introduce.

## 1.9.1

- **Fix:** Fix custom 404 pages on sites with a `siteBasePath`.

## 1.9.0

- **Feature:** Added a helpful message if the provided port is not available.
- **Feature:** Files reference as URLs in CSS then copied into the output directory (via postcss-url) now include the file's original basename as well as the hash.
- **Feature:** Expose Batfish's version of Webpack on `require('@israyyo/batfish').webpack`, so it can be used for custom plugin configuration.
- **Fix:** Prevent batfish from entering an unpredictable state if provided port is unavailable.

## 1.8.2

- **Fix** Change the CLI parameter `-p/--port` to accept number data type.

## 1.8.1

- Update jsxtreme-markdown packages, which use a new processing pipeline.

## 1.8.0

- **Add:** Automatically add data about headings to front matter of Markdown pages and `id` attributes to the heading elements.
  The headings data can be used to generate a table of contents in the Markdown page wrapper component, as illustrated in the table-of-contents example.
  (This feature was added to jsxtreme-markdown.)
- Chore: Unobtrusive dependency updates.

## 1.7.5

- **Fix:** Prevent new default 404 page from breaking SPA mode.

## 1.7.4

- **Fix:** Add `babel-core` to `dependencies`, since it's a peer dependency of `babel-loader`.

## 1.7.3

- **Fix:** Replace code that caused Webpack warning about `Chunk.modules` being deprecated.

## 1.7.2

- **Add:** Improve logging by adding approximate times for build phases.
- **Add:** Helpful default 404 page (in development mode only).
- **Fix:** If you provide an `applicationWrapper` in `spa` mode, it will be included in the static HTML build.
- **Fix:** Update postcss-html-filter for CSS-inlining bug fix.

## 1.6.2

- **Fix:** Add several packages to `dependencies` which were mistakingly added to `devDependencies`.

## 1.6.1

- Chore: Swap out development servers. This should reduce dependency weight and complexity and fix an infrequent bug where `start` crashed when it tried to print the local URL.

## 1.6.0

- **Add:** Add `sitemap` option, allowing user to turn off sitemap generation.
- **Fix:** Improve error messages when front matter parsing fails.

## 1.5.1

- Remove webpack-chunk-hash dependency. Recent versions of Webpack do not require this module for deterministic filename hashing.

## 1.5.0

- **Add:** Add `staticHtmlInlineDeferCss` option.

## 1.4.0

- **Add:** Add `webpackStaticStubReactComponent` option.
- **Add:** Use Webpack's `node` option in the client config to stub core Node libraries, resulting in fewer errors buried in users' dependencies.

## 1.3.0

- **Add:** Add `devBrowserslist` option. **This will change the browser support of your development (not production) build.**
- **Add:** Add `-b, --browsers` option for `batfish start`.
- **Add:** `browserslist` and `devBrowserslist` affect babel-preset-env, not just Autoprefixer.

## 1.2.0

- **Add:** Include `babel-plugin-transform-object-rest-spread` by default.
- **Add:** Add `manageScrollRestoration` option.
- **Add:** Add **experimental** `spa` option.
  This option might suffer breaking changes on any release until it's no longer "experimental".

## 1.1.0

- **Add:** `-i, --include` option to `batfish start` command, and corresponding `includePages` configuration option, which allows you to speed up your development build by only building the specified pages.
- **Add:** `batfish write-bablerc` command (`batfish.writeBabelrc` in Node API), which writes a `.babelrc` file that you can use to tell other process, like a test runner, how to interpret your source files.
- **Add:** Add `babelInclude` option.
- **Fix:** Fix bug that could cause builds with unnamed dynamic imports to fail with a cryptic error about a hash-based filename that is too long.
- **Fix:** Actually exclude `node_modules` from Babel compilation, as intended and documented.
  **Warning:** this fix makes the functionality fit the documented public API, but if you were accidentally relying on a `node_module` being accidentally compiled, this could break your build.
  You'll want to use the new `babelInclude` option to indicate those `node_modules` that need to be compiled.
- **Fix:** Tweak default `babelExclude` value to ensure it excludes nested `node_modules` directories.
- **Chore:** Remove json-loader, which Webpack no longer needs to import JSON.
- **Chore:** Allow babel-loader to use its default cache location (`node_modules/.cache/babel-loader`).

## 1.0.4

- **Fix:** Fix bug causing build to fail if you used `npm link` (or `yarn link`), with a message about failing to find Babel plugins.

## 1.0.3

- Upgrade dependencies. There should not be any user-faces changes, just behind-the-scenes improvements.

## 1.0.2

- **Fix:** Fix bug where changes to recent versions of BrowserSync broke server initialization logging.

## 1.0.1

- **Fix:** Upgrade `@mapbox/jsxtreme-markdown-loader` to get bug fix related to determining Markdown wrappers with a `getWrapper` function.

## 1.0.0

- No changes. Releasing 1.0 because the library has been stable enough that 1.0 will be good for semver.

## 0.13.4

- **Fix:** Use `NamedChunksPlugin` to improve long-term caching.

## 0.13.3

- **Fix:** Do not copy files specified by `unprocessedPageFiles` option if they are also ignored by `ignoreWithinPagesDirectory`.
- **Fix:** Fix bug that caused the static build's Webpack config to look for certain dependencies, like `uglify-js`, in the wrong place.
- **Fix:** Better errors for obscure parse errors from compiled `static-render-pages.js`.

## 0.13.2

- **Fix:** `outputDirectory` and `temporaryDirectory` do not have to exist as part of config validation.

## 0.13.1

- **Fix:** Add Prettier to `dependencies`, not just `devDependencies`.
- **Fix:** Provide more clear error messages by checking for the existing of files or directories while validating configuration for the following options: `applicationWrapperPath`, `pagesDirectory`, `outputDirectory`, `temporaryDirectory`, `inlineJs`.
- **Fix:** Fix buggy validation of `inlineJs` configuration property.

## 0.13.0

- **Add:** Add `ignoreWithinPagesDirectory` option.

## 0.12.1

- **Fix:** Update jsxtreme-markdown dependencies to get bug fix.

## 0.12.0

- **Add:** Add `publicAssetsPath` option.
- **Fix:** Slight improvement to filename hashing for long-term caching.
- **Fix:** Remove `strip-color` from `vendorModules`, as it's no longer being used.
- **Chore:** Allow for React 16 as peer dependency.
- **Chore:** Update all other dependencies.

## 0.11.4

- **Fix:** Fragments in the URL take precedence over scrolling to the top of pages on dynamic route changes.

## 0.11.3

- **Fix:** Fragments in the URL take precedence over saved scroll positions in the history.

## 0.11.2

- **Fix:** Development server does not quit the process when there are Webpack compilation errors.
  Instead, you can just fix them and rebuild.

## 0.11.1

- **Fix:** Remove imports of `batfish-internal/context` from public modules.
  These break unit tests, or any other reference to the file outside of Batfish's builds.

## 0.11.0

- **Add:** Add `babelPresetEnvOptions` option.
- **Add:** Enable page-specific CSS.
  See ["Page-specific CSS" documentation](docs/advanced-usage.md#page-specific-css).
- **Fix:** Prevent two simultaneous Webpack compilations from messing with each other when a page file changes.

## 0.10.4

- **Fix:** Restructure directories to be more friendly for Flow-using consumers.

## 0.10.3

- **Fix:** Don't hijack links that aren't to Batfish routes.
  Refactoring in 0.10.0 introduced this bug.

## 0.10.2

- **Fix:** Include more files in npm package ...

## 0.10.1

- **Fix:** Include `dist/` in npm package. Oops.

## 0.10.0

- 🚨 **Breaking change:** Require Node 6. (Drop support for Node 4.)
- 🚨 **Breaking change:** Remove `staticDirectory` option.
  The same effect can be accomplished by putting static files in the pages directory.
- 🚨 **Breaking change:** `with-location` now provides the original component at WrappedComponent instead of WrapperComponent.
- 🚨 **Breaking change:** change `data-no-hijack` attribute name to `data-batfish-no-hijack`.
  Also, this attribute now blocks link hijacking on the element itself _and all its children_.
- 🚨 **Breaking change:** (maybe, maybe not) Links with fragment URLs (e.g. `href="#foo"`) are not hijacked, just left to their default behavior.
- **Add:** Much improved logging!
- **Add:** Much improved configuration validation!
- **Add:** Much improved error handling!
- **Add:** `hijackLinks` configuration option, defaulting to `true`.
- **Add:** Improve `prefixUrl` to work with already-prefixed URLs and absolute URLs.
- **Add:** Add `unprocessedPageFiles` option.
- **Add:** Include `babel-plugin-transform-class-properties` by default.
- **Add:** `start` now rebuilds when you change a page's front matter, create a new page, or delete a page.
- **Fix:** Update postcss-html-filter to fix bugs inlining CSS with certain pseudo selectors.

## 0.9.4

- **Fix:** Do not rebase URLs in CSS that have protocols.

## 0.9.2

- **Fix:** Fix the url-referenced assets in CSS are copied and rebased for the static build.
- **Fix:** Ensure that the user's versions of react, react-dom, and react-helmet are used.

## 0.9.1

- **Fix:** Assets referenced by `url()` in CSS you include with the `stylesheets` option are copied into the `outputDirectory`.

## 0.9.0

- 🚨 **Breaking change:** Revised `dataSelectors` system.
  Values returned by `dataSelectors` can now be used by `import`ing modules from `@israyyo/batfish/data/[data-selector-name]`, instead of using the special `injectedData` front matter property.
  For example, the return value from the `dataSelectors.watchOutForBees` is available with `import beeData from '@israyyo/batfish/data/watch-out-for-bees';`.

## 0.8.0

- **Addition:** `includePromisePolyfill` configuration option.
- **Fix:** Batfish will inject its specified version of `es6-promise` even if something about your dependency resolution ends up putting an older version of that polyfill at `node_modules/es6-promise`.

## 0.7.0

- 🚨 **Breaking change:** Renamed `externalStylesheets` option to `stylesheets`.
- 🚨 **Breaking change:** CSS is no longer `import`ed or `require`d via Webpack.
  All stylesheets should be listed in the `stylesheets` configuration array.
- 🚨 **Breaking change:** Renamed `wrapperPath` option to `applicationWrapperPath`.
- 🚨 **Breaking change:** Removed `notFoundPath` option.
  Instead, 404 pages always live as `404.(js|md)` in the `pagesDirectory`.
- 🚨 **Breaking change:** 404 pages are no longer `index.html` files inside directories, e.g. `404/index.html`.
  They are just HTML pages, e.g. `404.html`.
- 🚨 **Breaking change:** Changed default `outputDirectory` from `_site` to `_batfish_site`.
- 🚨 **Breaking change:** Changed default `temporaryDirectory` from `_tmp` to `_batfish_tmp`.
- 🚨 **Breaking change:** Upgrade jsxtreme-markdown, which changed `modules` front matter property in Markdown pages to `prependJs`.

## 0.6.0

- **Addition:** `webpackStaticIgnore` configuration option.
- **Fix:** Links with fragment identifiers.
  Only scroll to the top of the page after the URL changes if the location's pathname changes and if there is no fragment identifier in the URL.
- **Fix:** Use ES2015 named imports for default `modules` values in `jsxtreme-markdown` documents.

## 0.5.0

- Changed `batfish/md` path, for Babel-compiled Markdown in JS pages, to `@israyyo/batfish/modules/md`.
- Switched ES2015 module compilation from Webpack's system to Babel's ES2015 preset.
- Use [worker-farm](https://github.com/rvagg/node-worker-farm) for inlining CSS in static HTML files.
- Upgrade Webpack to v3.
- Use external [@mapbox/link-to-location](https://github.com/ohmyray/link-to-location) package, delete local version.
- Put BrowserSync in `offline` mode.
- Upgrade jsxtreme-markdown to get some bug fixes.

## 0.4.0

- It begins.
