# Configuration

To use the Batfish CLI, create a TypeScript configuration module that default-exports a function returning a configuration object.

```ts
import type { SiteConfigInput } from '@israyyo/batfish';

export default function config(): SiteConfigInput {
  return {
    base: '/my-site/',
    origin: 'https://example.com'
  };
}
```

(This format mirrors Rspack's configuration setup, which allows for unlimited flexibility and extensibility.)

Option names follow VitePress/Vite/Rspack conventions: paths and common switches use short top-level names (`base`, `origin`, `srcDir`, `outDir`, `cacheDir`, `assetsDir`, `browsers`, `devBrowsers`, `markdown`, `inlineCss`), while related options are grouped under `router`, `pages`, `devtool`, `webpack`, `babel`, and `postcss` namespaces (for example `router.prefetch`, `pages.include`, `devtool.production`, `webpack.loaders`, and `babel.plugins`).

TypeScript configuration files require Node.js 22.18+, which loads `.ts` and `.mts` modules with native type stripping enabled by default.
JavaScript modules that export a function (CommonJS `module.exports` or ESM `export default`) are also supported on Node.js 20.19+.

By default, the Batfish CLI looks for `batfish.config.js`, `batfish.config.ts`, `batfish.config.mts`, `batfish.config.mjs`, then `batfish.config.cjs` in the current working directory.
You can specify an alternate location with `--config` / `-c`.

**Below, "project directory" means either**:

- the directory of your configuration module, if one is provided; or
- the current working directory, if no configuration module is provided.

## Table of contents

- [Basic options](#basic-options)
  - [base](#base)
  - [origin](#origin)
  - [assetsDir](#assetsdir)
  - [appWrapper](#appwrapper)
  - [framework](#framework)
  - [vue.islands](#vueislands)
  - [styles](#styles)
  - [browsers](#browsers)
  - [devBrowsers](#devbrowsers)
  - [srcDir](#srcdir)
  - [outDir](#outdir)
  - [cacheDir](#cachedir)
- [Environment files](#environment-files)
- [Advanced options](#advanced-options)
  - [data](#data)
  - [vendor](#vendor)
  - [router.links](#routerlinks)
  - [router.prefetch](#routerprefetch)
  - [router.progress](#routerprogress)
  - [router.scrollRestoration](#routerscrollrestoration)
  - [spa](#spa)
  - [webpack.loaders](#webpackloaders)
  - [webpack.plugins](#webpackplugins)
  - [plugins](#plugins)
  - [webpack.static.stubComponents](#webpackstaticstubcomponents)
  - [webpack.static.ignore](#webpackstaticignore)
  - [inlineCss](#inlinecss)
  - [babel.plugins](#babelplugins)
  - [babel.presets](#babelpresets)
  - [babel.presetEnv](#babelpresetenv)
  - [babel.exclude](#babelexclude)
  - [babel.include](#babelinclude)
  - [postcss.plugins](#postcssplugins)
  - [assetsInclude](#assetsinclude)
  - [markdown](#markdown)
  - [promisePolyfill](#promisepolyfill)
  - [inlineJs](#inlinejs)
  - [incremental](#incremental)
  - [sitemap](#sitemap)
  - [production](#production)
  - [devtool.development](#devtooldevelopment)
  - [devtool.production](#devtoolproduction)
  - [emptyOutDir](#emptyoutdir)
  - [pages.copy](#pagescopy)
  - [pages.include](#pagesinclude)
  - [pages.ignore](#pagesignore)
  - [webpack.clientTransform](#webpackclienttransform)
  - [webpack.staticTransform](#webpackstatictransform)
  - [pageCss](#pagecss)
  - [host](#host)
  - [port](#port)
  - [strictPort](#strictport)
  - [verbose](#verbose)

## Basic options

### base

Type: `string`.
Default: `'/'`.

**You probably want to set this one.**

Root-relative path to the base directory on the domain where the site will be deployed.
Used by `prefixUrl` and `prefixUrl.absolute` (see ["Prefixing URLs"]).

### origin

Type: `string`.

**You probably want to set this one.**

Origin where the site will be deployed.

_Required if you want to use `prefixUrl.absolute`_ (see ["Prefixing URLs"]).

Also, _required if you want a sitemap_ (see [`sitemap`] option).

### assetsDir

Type: `string`.
Default: `'assets'`

Default folder where batfish assets will be placed for static webpack build (aka `npm run build`)

### appWrapper

Type: `string`.

Absolute path to a module exporting a React component that will wrap your React application.
The component must be the module's default export (`export default YourWrapperComponent`).

This component will mount only once, wrapping Batfish's `Router` component, which in turn wraps your pages.

### framework

Type: `'react' | 'vue'`.
Default: `'react'`.

Selects the rendering framework. With `framework: 'vue'`, Batfish compiles Vue
single-file components, renders Markdown pages with Vue (using `markdown.wrapper` as
the page layout), outputs Vue SSR HTML, and hydrates the page in the browser with the
Vue renderer. `.vue` files under `srcDir` are discovered as pages; their front matter is
written in a leading HTML comment:

```vue
<!--
---
title: Vue page
---
-->
<script setup>
import { prefixUrl } from '@israyyo/batfish/modules/prefix-url';
import { useBatfishHead } from '@israyyo/batfish/modules/vue-head';

useBatfishHead(() => ({ title: 'Vue page' }));
</script>

<template>
  <main>Hello from Vue</main>
</template>
```

Vue mode also supports `.tsx` and `.jsx` pages and components compiled as Vue JSX with
`@vue/babel-plugin-jsx`. Their front matter is written in a leading block comment:

```tsx
/*---
title: TSX page
---*/
import { defineComponent, ref } from 'vue';
import { useBatfishHead } from '@israyyo/batfish/modules/vue-head';

export default defineComponent({
  setup() {
    useBatfishHead(() => ({ title: 'TSX page' }));
    const count = ref(0);
    return () => (
      <button type="button" onClick={() => count.value++}>
        Count: {count.value}
      </button>
    );
  }
});
```

In Vue framework mode, `.js`, `.jsx`, `.ts`, and `.tsx` modules and SFC script blocks are
compiled with Babel and Vue's JSX plugin, which supports Vue JSX features such as
component slots, `v-show`, and `v-model`. They render with Vue SSR, hydrate reactive
state in the browser, and participate in client-side navigation like `.vue` pages. Batfish
strips TypeScript types during compilation and does not run a type checker. The Vue
starter includes a `tsconfig.json` with `"jsx": "preserve"` and
`"jsxImportSource": "vue"`, plus `src/env.d.ts` declarations for `.vue` and asset
imports; copy those settings into your project for editor type checking.

Vue projects need `vue`, `@vue/server-renderer`, `rspack-vue-loader`, `@vue/compiler-sfc`,
`vue-style-loader`, `css-loader`, `@vue/babel-plugin-jsx`, and `markdown-it` installed.
The generated Vue starter includes all of them. React sites do not need any Vue
packages; framework compiler dependencies are optional peers of Batfish, resolved from
the project on demand, and missing packages report the exact install command. Batfish
prefers `rspack-vue-loader` and falls back to `vue-loader` when only the legacy loader
is installed. In Vue mode, `pageCss` is not used for SFC styles; component `<style>`
blocks are compiled by `rspack-vue-loader` (or the `vue-loader` fallback). During
production builds they are extracted into the site stylesheet
(`batfish-styles`) so server-rendered markup is styled before JavaScript loads and when
JavaScript is disabled; development builds inject them through the browser bundle, and
editing component styles updates them in place. Shared global styles can still live in
`styles` files such as `src/styles.css`.
Refer to the generated Vue template README for details.

In development, `batfish start` enables React Fast Refresh when React 16.9 or
newer is installed together with the optional `@rspack/plugin-react-refresh`
and `react-refresh` packages (the generated React starter includes them;
install with `npm install -D @rspack/plugin-react-refresh react-refresh`).
Editing React pages and components in standard or SPA mode updates them in
place and preserves component local state. As with React Fast Refresh
elsewhere, effects re-run after a refresh, and modules that export
non-component values can trigger a broader boundary refresh. Without these
optional packages, React HMR still updates without a full page reload but may
remount edited components and reset their state.

In Vue development builds, template and style edits update the component in place
with `rspack-vue-loader`, preserving local component state and DOM node identity.
Editing a component's script follows Vue's standard hot-reload semantics: that
component is reloaded and its local state resets. Projects that still install only
`vue-loader` continue to work, but template edits there may remount the component and
reset its state until they switch to `rspack-vue-loader`.

`batfish start` uses Rspack's Rust native file watcher (`experiments.nativeWatcher`)
for development client builds to keep edit-to-update latency low. If the native
watcher needs to be disabled for an unusual filesystem setup, set
`config.experiments.nativeWatcher = false` in `webpack.clientTransform`; production
builds are unaffected.

When a client-side navigation removes the previously focused link, the Vue runtime moves
focus to `#main-content`, or to the page's `main` / `[role="main"]` landmark, without
changing the scroll position. This keeps keyboard users inside the new page instead of
restarting at the skip link; the runtime adds `tabindex="-1"` to the landmark if needed.

`useBatfishHead` can be called from a page or a layout component. When both call it, the
page component takes precedence, so a layout can supply default title and metadata that
individual pages override.

Vue single-file components can use TypeScript (`<script setup lang="ts">` or
`<script lang="ts">`). Batfish strips the types during compilation; it does not run a
separate type checker. The generated Vue starter also adds `svg` to `assetsInclude` so
SVG files can be imported from SFCs; see [assetsInclude](#assetsinclude). The starter
includes both a `.vue` example page and a `.tsx` example page.

### vue.islands

Type: `{ islands?: boolean }`.
Default: `{ islands: false }`.

Allows React sites to embed Vue single-file component islands. When `vue.islands` is
`true`, Batfish adds Vue compilation for `.vue` files while keeping React as the page
renderer, and exposes `VueIsland` from `@israyyo/batfish/modules/vue-island`:

```tsx
import { VueIsland } from '@israyyo/batfish/modules/vue-island';
import Counter from './counter.vue';

export default function Home() {
  return <VueIsland component={Counter} props={{ initialCount: 3 }} />;
}
```

Vue islands are rendered with Vue SSR during the static build, so their markup is
included in the generated HTML before JavaScript loads. In production builds, `<style>`
blocks from `.vue` components are also extracted into the site stylesheet, so
server-rendered islands are styled before hydration and when JavaScript is disabled. On
the client, `VueIsland` hydrates the server-rendered markup and syncs subsequent React
prop updates into the mounted Vue component without remounting it. Install `vue`,
`@vue/server-renderer`, `rspack-vue-loader` (or legacy `vue-loader`),
`@vue/compiler-sfc`, `vue-style-loader`, and `css-loader` in the project.

### styles

Type: `Array<string>`.

An array of **URLs, filenames, or globs** pointing to styles that you want to include in your site.

If an item is a URL, it must start with `http(s)` and must be publicly available, so Batfish can download it and work it into the CSS optimizations.
If using filenames and globs, provide absolute paths.

_If you need to control the order of your styles, avoid globs._
Batfish cannot guarantee the order in which files matching your glob will be concatenated.

`url()`s referenced in your styles will be hashed and copied to Batfish's [`outDir`].

### browsers

Type: `Array<string>`.
Default: `['> 5%', 'last 2 versions']`.

A [Browserslist](https://github.com/ai/browsers) value to specify which browsers you need to support.

This option is used to process your CSS through [Autoprefixer] and determine which Babel transforms to apply through [@babel/preset-env].

**This option determines the browser support of your production build (`batfish build`).
During development (`batfish start`), this will be overridden by [`devBrowsers`]** (unless `devBrowsers` is set to `false`).

### devBrowsers

Type: `Array<string> | false`.
Default: `['Edge >= 88', 'Firefox >= 85', 'Chrome >= 88', 'Safari >= 14', 'iOS >= 14.4']`.

A [Browserslist](https://github.com/ai/browsers) value to specify which browsers you need to support _with the development build_ (`batfish start`).
If this value is `false`, [`browsers`] will be used for both production and development builds.

This option is used to process your CSS through [Autoprefixer] and determine which Babel transforms to apply through [@babel/preset-env].

**This option determines the browser support of your development build only (`batfish start`).
For production builds (`batfish build`), [`browsers`] will be used**.

You can also override this value from the CLI with the `--browsers` flag.
If, for example, you spend _most_ of your time developing in Chrome 60+, you can run `batfish start --browsers "Chrome >= 60"`, which would dramatically reduce the amount of transformation Babel performs.
When you want to check all the browsers you support in production, you can run `batfish start --browsers false`.

### srcDir

Type: `string`.
Default: project directory + `src/pages/`.

Absolute path to your project's directory of pages.

### outDir

Type: `string`.
Default: project directory + `_batfish_site/`.

Absolute path to a directory where site files should be written.
**You probably want to `.gitignore` this directory.**

### cacheDir

Type: `string`.
Default: project directory + `node_modules/.cache/batfish`.

Absolute path to a directory where Batfish will write temporary files.
It must be within the project directory.
**You probably want to `.gitignore` this directory.**

When `outDir` uses its default, `batfish start` writes development output under a `dev/` directory in the cache directory (`node_modules/.cache/batfish/dev/site` with the default `cacheDir`). When `cacheDir` also uses its default, the development cache is placed at `node_modules/.cache/batfish/dev/cache`. This lets you run `batfish build` in the same project while the dev server is running. Explicitly configured paths are used as given.

## Environment files

Batfish loads `.env` files from the project directory before evaluating the configuration module and starting any CLI command. Variables already set in the process environment take precedence over values from env files.

Env files are loaded in the following order, with later files overriding earlier ones:

1. `.env`
2. `.env.<mode>`
3. `.env.local`
4. `.env.<mode>.local`

`<mode>` is `development` for `batfish start` and `production` for the other commands.

Values are available through `process.env` in the configuration module and build code. During `batfish start`, the CLI watches these files and automatically restarts the development server with the updated environment when you edit, add, or delete one (for example, changing `DEPLOY_ENV` in `.env`), reusing the persistent cache. Effective values from env files are also fingerprinted into incremental build state, HTML page caches, and persistent Rspack caches, so production builds invalidate cached pages and bundles when env-driven code such as `data` selectors or plugins changes output even though the rest of the configuration is unchanged. If an env file cannot be parsed, the running server keeps serving and restarts once the file is fixed. You should gitignore `.env.local`, `.env.*.local`, and any env files that contain secrets.

## Advanced options

### data

Type: `{ [string]: (Object) => any }`.

An object of selector functions for selecting processing data before it is injected into the page.
Keys are selector names and values are functions that accept an object of build-time data and return a value that can be stringified into JSON.

The object received as an argument contains the following properties:

- `pages`: An array of objects for pages.
  Each page object includes the following:
  - `path`: The page's URL path.
  - `filePath`: Absolute path to the page's file.
  - `frontMatter`: Parsed front matter from the page's file.

The return values of `data` _must be stringifiable as JSON_.
These values can be used in your components pages by `import`ing modules from `@israyyo/batfish/data/*`.
See ["Injecting data"].

### vendor

Type: `Array<string>`.

Identifiers of npm modules that you want to be added to the vendor bundle.
The purpose of the vendor bundle is to deliberately group dependencies that change relatively infrequently — so this bundle will stay cached for longer than the others.

Client-side router behavior is grouped under `router`. Each field is optional and defaults to `true`; setting [`spa`] to `true` disables all of them.

### router.links

Type: `boolean`.
Default `true`.

By default, links are hijacked (with [link-hijacker]) and checked against your site's routes.
If the link targets one of your routes, it will make a client-side change, instead of functioning as a regular link (with a regular page load).
You can prevent this behavior by adding `data-batfish-no-hijack` to the link itself or to any of its descendents.

If you want to disable this link hijacking altogether, handling it yourself, you can set this option to `false`.

Use this option if you are having trouble with link hijacking or simply don't want it.
If you have a single-page app that completely handles routing on its own (e.g. with React Router), you should set the [`spa`] option to `true`, which turns off link hijacking in addition to other things.

### router.prefetch

Type: `boolean`.
Default `true`.

When link hijacking and client-side routing are active, Batfish prefetches the
async page chunk for an internal link as soon as a visitor hovers, focuses, or
touches it, before they click. This makes subsequent route transitions feel
instant without downloading every page upfront.

Links marked with `data-batfish-no-hijack`, external links, download links,
new-tab links, and fragment-only links are ignored. Set this option to `false`
to disable intent prefetching entirely.

### router.progress

Type: `boolean`.
Default `true`.

Shows a slim progress bar at the top of the viewport while a client-side route
transition is loading its page chunk. The bar waits briefly before appearing,
so prefetched or instant transitions do not flash, and it fades out once the
new page is ready.

The default bar uses a blue-to-violet gradient. Override the
`--batfish-route-progress-color` CSS custom property on `:root` (or any
ancestor) to match your brand. Set this option to `false` to disable it.

### router.scrollRestoration

Type: `boolean`.
Default `true`.

By default, restoration of scroll state during client-side browser navigation is managed by Batfish (with [scroll-restorer]).

If you want to disable Batfish's scroll restoration altogether, handling it yourself or ignoring it, you can set this option to `false`.

Use this option if you are having trouble with scroll restoration or simply don't want it.
If you have a single-page app that completely handles routing and scroll management on its own (e.g. with React Router), you should set the [`spa`] option to `true`, which turns off scroll restoration in addition to other things.

### spa

Type: `boolean`.
Default: `false`.

**🚨 This option is DEPRECATED, please use [Underreact](https://github.com/ohmyray/underreact/).** ️

**Set this option to `true` if you do not need multiple Batfish pages, so do not need Batfish's router.**

If `true`, your app is in SPA mode (single-page app): Batfish expects your app to have only one Batfish page, the landing page, and to handle routing on its own.
The following things happen:

- Link hijacking is disabled (the same as if you set the [`router.links`] option to `false`).
- Scroll restoration is disabled (the same as if you set the [`router.scrollRestoration`] option to `false`).
- Batfish's `Router` is not rendered into your app, which lightens your bundle a little bit.
- [Batfish modules](./batfish-modules.md) that rely on the router, like `routeTo` and `routeChangeListeners`, will not work.
- The chunk for your landing page is bundled up with the main app chunk, instead of separated from it and loaded asynchronously.
- Internal routing is automatically allowed on your landing page (the same as if you set the front matter `internalRouting: true`).
  cf. ["Routing within a page"](./advanced-usage.md#routing-within-a-page).

In SPA mode, you may be able to reduce your build time by using the [`webpack.static.ignore`] option to reduce the quantity of modules that need to be parsed by Rspack during the build of static HTML files.
For example, if there is loading spinner blocking much of the page until some data is fetched via HTTP, you could put all the content that will replace the spinner (after the data loads) in its own component, then ignore that component during the static build.
That way, Rspack won't parse the component and all of its dependencies — which may even include _all_ of your code, if that component includes your client-side router's route definitions and imports components for every route.

To accomplish this, the component for your one page might look something like this:

```tsx
import React, { useEffect, useState } from 'react';
import PageShell from '../component/page-shell';
import Spinner from '../component/spinner';

export default function HtmlPage() {
  const [App, setApp] = useState<React.ComponentType | null>(null);

  useEffect(() => {
    // "eager" mode means that in the client-side bundling this import
    // will not create a new async chunk: the code will be included in
    // the main bundle, saving an HTTP request.
    import(/* webpackMode: "eager" */ '../app').then((appModule) => {
      setApp(() => appModule.default);
    });
  }, []);

  return <PageShell>{App ? <App /> : <Spinner />}</PageShell>;
}
```

And in your `batfish.config.ts` file you'd use [`webpack.static.ignore`] so the module at `'../app'` doesn't actually get parsed during the static HTML build:

```ts
import path from 'node:path';
import type { SiteConfigInput } from '@israyyo/batfish';

export default function config(): SiteConfigInput {
  return {
    webpack: {
      static: {
        ignore: [path.join(import.meta.dirname, 'src/app')]
      }
    }
  };
}
```

### webpack.loaders

Type: `Array<Object>`.

Additional loader configuration to pass to Rspack during both Rspack builds (client bundling and HTML generating).
Each object should be a [Rspack Rule](https://webpack.js.org/configuration/module/#rule).

**Warning:** You may need remove the extensions for files your new loader(s) handles from [`assetsInclude`](#assetsinclude).

### webpack.plugins

Type: `Array<Object>`.

Additional plugin configuration to pass to Rspack. These plugins will be included in both the client bundling task and the static HTML rendering task.

For plugins exposed on the `rspack` module itself (e.g. `rspack.DefinePlugin`), **you should use Batfish's version of Rspack instead of installing your own.**
That will prevent any version incompatibilities.
**The Batfish package exposes its version of Rspack as the `rspack` property of its export.**

Here, for example, is how you could use the `DefinePlugin` in your `batfish.config.ts`:

```ts
import batfish from '@israyyo/batfish';
import type { SiteConfigInput } from '@israyyo/batfish';

export default function config(): SiteConfigInput {
  return {
    webpack: {
      plugins: [
        new batfish.rspack.DefinePlugin({
          __APP_VERSION__: JSON.stringify('1.0.0')
        })
      ]
    }
  };
}
```

### plugins

Type: `Array<CordisPlugin>`.

An array of Cordis plugins to load before a Batfish command runs.
Batfish itself is composed of Cordis services and command plugins, so these plugins can use the same lifecycle, dependency injection, and events.

Each entry can be a Cordis component (a function, class, or object with an `apply` method) or an object with `plugin` and `config` properties:

```ts
import type { SiteConfigInput } from '@israyyo/batfish';

export default function config(): SiteConfigInput {
  return {
    plugins: [
      {
        plugin: {
          name: 'my-plugin',
          inject: ['batfishConfig', 'batfishReporter'],
          apply(ctx) {
            ctx.on('batfish/build/before', (buildConfig) => {
              ctx.batfishReporter.notify(`Building ${buildConfig.outDir}`);
            });
          }
        }
      }
    ]
  };
}
```

Built-in services are exposed on the Cordis context as `batfishConfig`, `batfishPlugins`, `batfishReporter`, `batfishWorkspace`, `batfishWebpack`, `batfishStylesheets`, `batfishAssets`, `batfishHtml`, `batfishServer`, `batfishWatcher`, and `batfishBabelrc`.
Services declare static `inject` dependencies and register their own cleanup effects, so plugins only need to inject the services they use and do not manage watcher/server disposal.
A component or `Service` class can also declare `static Config` with a Standard Schema V1 schema; Cordis validates and normalizes the options before activation.
`ctx.batfishPlugins` tracks every mounted plugin through its Cordis fiber. Use `use()`, `list()`, `get(id)`, `update(id, config)`, `restart(id)`, and `dispose(id)` to manage plugin lifecycles programmatically, and listen to `batfish/plugins/change` for descriptors with live fiber state.
Build lifecycle events include `batfish/build/before` and `batfish/build/after`; development startup emits `batfish/start/ready`, `batfish/watch/first-compile`, and `batfish/reload`.
Plugins can also subscribe to `batfish/webpack/client-config`, `batfish/webpack/static-config`, `batfish/css/before`, `batfish/css/after`, `batfish/html/before`, and `batfish/html/after` to observe or mutate phase inputs and outputs.

`@israyyo/batfish-plugin-docs-api` (used by this repository's docs site) is a practical example: it is a Cordis `Service` registered as `batfishDocsApi` that injects `batfishConfig` and `batfishReporter`, validates its options through `Config` Standard Schema support, generates API reference pages from source JSDoc before the command runs, and emits `batfish/docs-api/generated` after each pass. A companion `docs-site-prepare` plugin subscribes to that event, and the docs service manages its file watchers through its `Service.init` disposer during `batfish start`.

### webpack.static.stubComponents

Type: `Array<string>`.

An array of absolute paths to React component modules that you would like to stub during the static Rspack build.
When these files are `import`ed, what you'll get is a simple React component that renders `null`:

```ts
export default function StubbedComponent() {
  return null;
}
```

You might want to use this if you are working on a simple app and don't care at all how it initially renders — i.e. a create-react-app-style app where the static HTML that is served contains no content, just waits for the JS to download and execute.

Depending on how you use this option, you may need to set [`inlineCss`] to `false` to avoid a flash of unstyled content.

For more information about the options for this use case, see ["Minimal builds for single-page apps"].

### webpack.static.ignore

Type: [Rspack `Condition`].

Any modules matching this description will be ignored (with the [ignore-loader](https://github.com/cherrry/ignore-loader)) during the static Rspack build.
**Any dependencies that cannot execute in Node (e.g. because they reference `window` or `document`) should be targeted by this option.**
You may need to other precautions, as well.
But most of the time, this will help you use browser-only libraries without breaking your static build.

### inlineCss

Type: `boolean`.
Default: `true`.

By default, Batfish reads your rendered HTML pages, inlines the CSS that they need, and defers loading the rest of your CSS until after the `DOMContentLoaded` event, so it does not block page rendering.

Usually, this is exactly what you want, giving your users the fastest possible initial render.
However, if you've used [`webpack.static.stubComponents`], [`webpack.static.ignore`], or other means to reduce the amount of HTML that gets generated — so your static HTML does not in fact include all that you need for the page's initial rendering (see ["Minimal builds for single-page apps"])— then the CSS inlined on that HTML page will _not_ cover all of its needs.
When the JS downloads and executes and your actual app gets rendered, you might have a flash of unstyled content lasting until the complete CSS (whose loading was deferred) finishes downloading.

To get around this, you can turn off Batfish's optimization by setting `inlineCss: false`.
Batfish will not inline CSS into your HTML pages (which also speeds up your build), and will not defer the loading of your full stylesheet.
Instead, the full stylesheet will be added as a `<link>` to the HTML's `<head>`.

### babel.plugins

Type: `Array<string>`. Default: `[]`.

Additional plugins to pass to Babel during both Rspack builds (client bundling and HTML generating).
**You should `require.resolve()` your plugins.**
Otherwise, Babel might end up looking in the wrong place for the npm package.

By default, Batfish transpiles React pages with Rspack's built-in SWC loader; Babel is used automatically when any of `babel.plugins`, `babel.presets`, or `babel.presetEnv` is customized. In Vue framework mode, `.js`/`.jsx`/`.ts`/`.tsx` files and SFC scripts always use Babel with Vue's JSX plugin. The `md` tagged template in JS/TS pages is still compiled automatically.

_(The prior recommendation to `require` plugins is deprecated. Instead of `require`ing plugins you should `require.resolve` them.)_

For example, in an ESM/TypeScript config:

```ts
import { createRequire } from 'node:module';
import type { SiteConfigInput } from '@israyyo/batfish';

const require = createRequire(import.meta.url);

export default function config(): SiteConfigInput {
  return {
    babel: {
      plugins: [require.resolve('babel-plugin-transform-fancy-syntax')]
    }
  };
}
```

Plugins you provide are concatenated to the following default plugins:

- Always
  - [@babel/plugin-syntax-dynamic-import](https://babeljs.io/docs/plugins/syntax-dynamic-import/)
  - [@babel/plugin-proposal-class-properties](https://babeljs.io/docs/plugins/transform-class-properties/)
  - [@babel/plugin-proposal-object-rest-spread](https://babeljs.io/docs/plugins/transform-object-rest-spread/)
  - [@mapbox/babel-plugin-transform-jsxtreme-markdown](https://github.com/ohmyray/jsxtreme-markdown/tree/master/packages/babel-plugin-transform-jsxtreme-markdown): See [`markdown`].
- Development only
  - [@babel/plugin-transform-react-jsx-source](https://github.com/babel/babel/tree/master/packages/@babel/plugin-transform-react-jsx-source)
  - [@babel/plugin-transform-react-jsx-self](https://github.com/babel/babel/tree/master/packages/@babel/plugin-transform-react-jsx-self)
- Production only
  - [babel-plugin-transform-react-remove-prop-types](https://github.com/oliviertassinari/babel-plugin-transform-react-remove-prop-types)

### babel.presets

Type: `Array<string>`. Default: `[]`.

Additional presets to pass to Babel during both Rspack builds (client bundling and HTML generating).
**You should `require.resolve()` your presets.**
Otherwise, Babel might end up looking in the wrong place for the npm package.

_(The prior recommendation to `require` presets is deprecated. Instead of `require`ing presets you should `require.resolve` them.)_

For example:

```ts
import { createRequire } from 'node:module';
import type { SiteConfigInput } from '@israyyo/batfish';

const require = createRequire(import.meta.url);

export default function config(): SiteConfigInput {
  return {
    babel: {
      presets: [require.resolve('babel-preset-magic')]
    }
  };
}
```

The two presets [@babel/preset-react] and [@babel/preset-env] are automatically applied.
You can pass options to [@babel/preset-env] with the option [`babel.presetEnv`].

### babel.presetEnv

Type: `Object`. [Options for @babel/preset-env].

[@babel/preset-env] is always used.
By default, it receives the following options:

- `useBuiltIns` is `entry`, with `corejs: 3`.
- `target.browsers` is your [`browsers`] or [`devBrowsers`] value (read more about those options to understand when each is used).
- `modules` is `false`.

Use this option to further customize your build by passing any of the other many [options for @babel/preset-env](https://babeljs.io/docs/plugins/preset-env/#options).
It your object will be merged with the defaults — so they will only be overridden if you deliberately do so.
Providing options here also switches JS/TS page transpilation from SWC to Babel in React mode so the custom preset-env behavior is preserved.

### babel.exclude

Type: [Rspack `Condition`].
Default: `/[/\\\\]node_modules[/\\\\]/`. (A nasty regular expression that excludes all nested `node_modules`.)

By default, all packages installed by npm are excluded from Babel compilation (see [`babel.exclude`]).
If you'd like to change that (e.g. to exclude more files), provide a valid [Rspack `Condition`].

Make sure your condition somehow excludes the majority of `node_modules` from compilation, or your builds could slow down dramatically.

### babel.include

Type: `Array<string | Condition>`.
Default: `[]`.

By default, all packages installed by npm are excluded from Babel compilation (see [`babel.exclude`]).
If, however, you use a library that includes ES2015+ but does not get compiled for publication (e.g. any of the [promise-fun](https://github.com/sindresorhus/promise-fun) modules), then you'll need to pass that module through Babel.
That's what this option is for.

The easiest way to include an npm package in your compilation is to pass its name as a string.

But if you have more complex needs, any valid [Rspack `Condition`] will work here.
All conditions will be combined with `test: /\.jsx$/` so only `.js` or `.jsx` files are compiled.

Some examples:

To compile `p-queue`:

```ts
['p-queue'];
```

To compile both `p-queue` and `@mapbox/mapbox-gl-style-spec` _except for_ its `dist/` directory and any nested `node_modules`:

```ts
const styleSpecRoot = path.resolve(
  import.meta.dirname,
  'node_modules/@mapbox/mapbox-gl-style-spec'
);

[
  'p-queue',
  {
    include: styleSpecRoot,
    exclude: [
      path.join(styleSpecRoot, 'dist'),
      path.join(styleSpecRoot, 'node_modules')
    ]
  }
];
```

### postcss.plugins

Type: `Array<Function> | Function`.
Default: [Autoprefixer].

All of the CSS you load via [`styles`] is run through [PostCSS](http://postcss.org/), so you can apply any [PostCSS plugins](https://github.com/postcss/postcss/blob/master/docs/plugins.md) to it.
By default, only [Autoprefixer] is applied.

If a function is provided, it will receive the default array as an argument and should return a new array.
A transform function is probably preferable if you only need to add or remove an item or two from the default array.

### assetsInclude

Type: `Array<string> | Function`.
Default: `['jpeg', 'jpg', 'png', 'gif', 'webp', 'mp4', 'webm', 'woff', 'woff2']`.

An array of extensions for files that you would like to Rspack's [file-loader](https://github.com/webpack-contrib/file-loader).

If a function is provided, it will receive the default array as an argument and should return a new array.
A transform function is probably preferable if you only need to add or remove an item or two from the default array.

### markdown

Type: `Object`.

Markdown pages are passed through [jsxtreme-markdown-loader](https://github.com/ohmyray/jsxtreme-markdown-loader), which runs the Markdown through [`jsxtremeMarkdown.toComponentModule`].
This option is passed directly to [`jsxtremeMarkdown.toComponentModule`].

Batfish disables `precompile` by default because it transpiles the generated component afterward with Rspack's built-in SWC loader. If you pass custom `babel.plugins`, `babel.presets`, or `babel.presetEnv`, use a custom `template`, set `precompile: true`, or import `@israyyo/batfish/modules/md` in `prependJs`, Batfish falls back to Babel for Markdown pages so those options keep working.

Please read the documentation for [`jsxtremeMarkdown.toComponentModule`'s `options`](https://github.com/ohmyray/jsxtreme-markdown#options-1) for complete details.
But here are some of the options you are more likely to want to use with Batfish:

- `remarkPlugins` and `rehypePlugins` allow you provide [remark](https://github.com/wooorm/remark) and [rehype](https://github.com/wooorm/rehype) plugins, which get applied as your Markdown is converted to a React component.
  There are a wide variety of plugins, from header slug insertions to Markdown syntax extensions to code block syntax highlighting and so on.
- `prependJs` allows you to prepend JS to _every_ Markdown page in your site.
  For example, if you have a utility function that you want to make available to every Markdown page, you can use this option to `import` it.

### promisePolyfill

Type: `boolean`.
Default: `true`.

Rspack and Batfish both rely on Promises, so if you want to support IE11 you'll need a Promise polyfill.

By default, [es6-promise](https://github.com/stefanpenner/es6-promise)'s auto-polyfill is inserted at the beginning of the vendor bundle.
**If you'd like to use your own Promise polyfill, you should set this option to `false`** (e.g. if [core-js](https://github.com/zloirock/core-js) is throwing in polyfills via some Babel tool or other).

### inlineJs

Type: `Array<Object>`.

If you want to inline JS into static HTML before the Rspack bundle, this is the best way to do it.

On the development server, they will be added at the beginning of the Rspack bundle for debugging (sourcemaps should be available).
For the static build, they will be injected directly into the `<head>`.

Each item is an object with the following properties:

- **filename** (`string`): Path to the JS file.
- **uglify** (`boolean`, default `true`): Whether or not to process the file with [UglifyJs] before inserting into the `<head>` during the static build.

### incremental

Type: `boolean`.
Default: `false`.

When enabled, `batfish build` caches rendered static HTML per page in the temporary directory and reuses cached pages when only other pages change. A no-change build also verifies the previous build inputs and output snapshot and skips compilation and HTML rendering entirely. Any source, dependency, configuration, or output change falls back to the regular compilation pipeline, and affected pages are re-rendered and re-inlined selectively. When CSS stays external (`inlineCss: false`), CSS-only edits reuse all cached pages and only update the stylesheet URL in the output HTML; when every route hits the page cache, the static renderer bundle compilation is skipped as well. With inline CSS (`inlineCss: true`), builds cache pre-render page templates and reuse them for CSS-only edits, skipping static bundle compilation and React page rendering before inlining the new stylesheet. Page and template cache keys include a fingerprint of the Batfish runtime and effective env file values, so local compiler or `.env` changes invalidate cached HTML automatically. When client sources and compiler dependencies are unchanged, it also caches the browser bundle outputs, chunk hashes, and route manifest in the temporary directory, so CSS-only edits skip client Rspack compilation as well (set `webpack.stats: true` to disable client-bundle reuse). On sites using in-process inline CSS, template-cache hits fuse template restore, CSS inlining, page-cache writes, and final HTML output into one pass. It also caches compiled CSS for literal local styles that do not reference assets or `@import` rules.

### sitemap

Type: `boolean | Object`.
Default: `true`.

By default, if you have set [`origin`] a `sitemap.xml` file will be generated and placed in your [`outDir`] during `batfish build`.

- Set this to `false` to skip this step if you do not want a sitemap.
- To exclude files or a directory from the sitemap, set `sitemap` to:

```ts
sitemap: {
  ignoreFile: 'path/to/sitemap-ignore.cjs';
}
```

The value of `ignoreFile` is the pathname (relative to `process.cwd()`) to a CommonJS module that exports an array of file paths or directories that you do not want Batfish to include in the sitemap. Each path must include the [`outDir`], because the generated sitemap already skips `404.html` automatically.

To declare translated versions of each page, add an `alternates` resolver. Batfish calls it with each site-relative output path (`''` for home, `'configuration/'`, `'zh/configuration/'`, and so on) and writes the returned absolute URLs as `<xhtml:link rel="alternate" hreflang="…" href="…">` entries:

```ts
sitemap: {
  alternates: (pathname) => {
    const path = pathname ? `/${pathname}` : '/';
    return [
      { hreflang: 'en', href: new URL(path, 'https://example.com/').href },
      {
        hreflang: 'zh-CN',
        href: new URL(`/zh${path}`, 'https://example.com/').href
      },
      {
        hreflang: 'x-default',
        href: new URL(path, 'https://example.com/').href
      }
    ];
  };
}
```

Example:

```js
// sitemap-ignore.cjs
const path = require('node:path');

module.exports = [
  path.join(process.cwd(), '_batfish_site/assets/'),
  path.join(process.cwd(), '_batfish_site/demo/simple-map.html')
];
```

### production

Type: `boolean`.
Default: `false` for `start`, `true` for `build`.

Whether or not to build for production (e.g. minimize files, trim React).

Rspack devtool settings are grouped under `devtool`, with separate values for development and production builds. Each field accepts a [Rspack devtool value](https://webpack.js.org/configuration/devtool/#devtool) or `false` to disable source maps. The Rspack docs explain the benefits and drawbacks of each value.

### devtool.development

Type: `string | false`.
Default: `'cheap-module-source-map'`.

A [Rspack devtool value](https://webpack.js.org/configuration/devtool/#devtool).
The Rspack docs explain the benefits and drawbacks of each.

### devtool.production

Type: `string | false`.
Default: `false`.

A [Rspack devtool value](https://webpack.js.org/configuration/devtool/#devtool).
The Rspack docs explain the benefits and drawbacks of each.

### emptyOutDir

Type: `boolean`.
Default: `true`.

By default, the [`outDir`] will be cleared before `start` and `build` execute.
Set this to `false` to leave the [`outDir`] as it is and only add files to it.

Page discovery, copying, and exclusion are grouped under `pages`. All fields accept globs relative to [`srcDir`].

### pages.copy

Type: `Array<string>`.

An array of globs **relative to the [`srcDir`]**.

By default, all `.js`, `.jsx`, `.ts`, `.tsx`, and `.md` files within the [`srcDir`] are processed as pages, producing HTML files at their paths.
If you would like instead to copy any of these page source files as static files, without creating corresponding HTML files, use this option.

For example, if you have a `scripts/` directory and all the `.js` files within it are _not_ pages, but are static JavaScript files that you want to expose at `/scripts/*.js` URLs, you could set `pages: { copy: ['scripts/**/*.js'] }`.

### pages.include

Type: `Array<string>`.

An allow list flag which takes an array of globs indicating the pages of your site you want to build. Note, if left empty it will include all pages.

You can use this option during development to speed up your builds by only building the specified pages.
Fewer files will be fed into Rspack, which means the build will go faster.

This is the option that `batfish start --include` manipulates; typically, you'll interface with this option that way, instead of setting it directly in your configuration.

**You should only use this option during development.**

### pages.ignore

Type: `Array<string>`.

An array of globs **relative to the [`srcDir`]**.

By default, all files within the [`srcDir`] that are _not_ page source files (`.js`, `.jsx`, `.ts`, `.tsx`, `.md`) are copied to corresponding paths in the [`outDir`].
(See ["Non-page files within the pages directory"] for why you might use this feature.)
Sometimes, however, you want to colocate files with your pages and _do not_ want those files to be copied into the [`outDir`], because you don't want them to available at public URLs when you deploy your site.

This option allows you to provide globs specifying files in the [`srcDir`] that should _not_ be copied.

For example, if you have HTML files in your [`srcDir`] that your JS pages will import with [Rspack's raw-loader], you could prevent them from being copied to the [`outDir`] with `pages: { ignore: ['**/*.html'] }`.

### webpack.clientTransform

Type: `Function`.

The Rspack config for client-side bundles will be passed through this function before it's used.
**Only use this option if you know what you're doing!**
You need to be careful not to change configuration that Batfish relies on.

### webpack.staticTransform

Type: `Function`.

The Rspack config for static, server-side bundling will be passed through this function before it's used.
**Only use this option if you know what you're doing!**
You need to be careful not to change configuration that Batfish relies on.

### pageCss

Type: `boolean`.
Default:`true`.

Set to `false` to disable Batfish's minimal loader for compiling `.css` with PostCSS and transforming them into React components that you can render as needed.
Read more in ["Page-specific CSS"].

Turning this off will allow you to use different Rspack loaders for `.css` files — whatever suits your preferences.

### host

Type: `string`.
Default: all interfaces.

Hostname or IP address the development server (`batfish start`) listens on.
When omitted, the server listens on all interfaces and also prints an external URL when one is available.
Set a loopback host such as `127.0.0.1` to restrict access to the local machine.
The `batfish start --host [host]` CLI flag overrides this option; using `--host` without a value listens on all interfaces (`0.0.0.0`).

### port

Type: `number`.
Default: `8080`.

Preferred port for development servers.
If the specified port is unavailable, another port is used unless `strictPort` is enabled.

### strictPort

Type: `boolean`.
Default: `false`.

If `true`, fail with an error when the preferred port is already in use instead of selecting another port.
This applies to both `batfish start` and `batfish serve-static`.
The `batfish start --strictPort` and `batfish serve-static --strictPort` CLI flags enable it for a single run; `--no-strict-port` or `--strictPort=false` disable a config-file setting for a single run.
A port of `0` still asks the operating system to choose an available port.

### verbose

Type: `boolean`.
Default: `false`.

If `true`, more information will be logged to the console.

[uglifyjs]: https://github.com/mishoo/UglifyJS2
[autoprefixer]: https://github.com/postcss/autoprefixer
["prefixing urls"]: ../README.md#prefixing-urls
[`outdir`]: #outdir
[`srcdir`]: #srcdir
[`styles`]: #styles
[`babel.exclude`]: #babelexclude
[`spa`]: #spa
[`router.links`]: #routerlinks
[`router.scrollrestoration`]: #routerscrollrestoration
[`markdown`]: #markdown
[`inlinecss`]: #inlinecss
["injecting data"]: ./advanced-usage.md#injecting-data
["page-specific css"]: ./advanced-usage.md#page-specific-css
[`jsxtrememarkdown.tocomponentmodule`]: https://github.com/ohmyray/jsxtreme-markdown#tocomponentmodule
[link-hijacker]: https://github.com/ohmyray/link-hijacker
[webpack `condition`]: https://webpack.js.org/configuration/module/#condition
[@babel/preset-react]: https://babeljs.io/docs/plugins/preset-react/
[@babel/preset-env]: https://babeljs.io/docs/plugins/preset-env/
[`babel.presetenv`]: #babelpresetenv
[options for @babel/preset-env]: https://babeljs.io/docs/plugins/preset-env/#options
["non-page files within the pages directory"]: ../README.md#non-page-files-within-the-pages-directory
[webpack's raw-loader]: https://github.com/webpack-contrib/raw-loader
[scroll-restorer]: https://github.com/ohmyray/scroll-restorer
[`webpack.static.ignore`]: #webpackstaticignore
[`webpack.static.stubcomponents`]: #webpackstaticstubcomponents
[`devbrowsers`]: #devbrowsers
[`browsers`]: #browsers
[`origin`]: #origin
[`sitemap`]: #sitemap
["minimal builds for single-page apps"]: ./advanced-usage.md#minimal-builds-for-single-page-apps
