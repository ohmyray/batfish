# {{siteTitle}}

A documentation site built with [Batfish](https://github.com/ohmyray/batfish) and Vue.

## Development

```bash
npm install
npm run dev
```

Batfish starts a local development server and refreshes the browser when files change.

## Build

```bash
npm run build
```

The production site is written to `_batfish_site/`.

Preview the production build locally:

```bash
npm run preview
```

## Project structure

```text
.
├── batfish.config.mjs
├── src
│   ├── components/docs-layout.vue
│   ├── pages
│   │   ├── 404.vue
│   │   ├── favicon.svg
│   │   ├── favicon.ico
│   │   ├── index.md
│   │   ├── guide
│   │   │   ├── getting-started.md
│   │   │   ├── markdown.md
│   │   │   └── configuration.md
│   │   ├── examples
│   │   │   ├── tsx-page.tsx
│   │   │   └── vue-page.vue
│   │   └── reference
│   │       └── cli.md
│   └── styles.css
└── package.json
```

`src/components/docs-layout.vue` is a Vue single-file component used as the Markdown
layout. Markdown files under `src/pages` become routes automatically, and Vue SFC pages
such as `src/pages/examples/vue-page.vue` are rendered with Vue SSR and hydrated in the
browser. Vue JSX pages such as `src/pages/examples/tsx-page.tsx` are also supported.
The `src/pages/404.vue` page is used for unknown routes in development and is
also emitted as `404.html` for production preview and static hosting.

## Assets, TypeScript, and TSX

The starter extends Batfish's default `assetsInclude` with `svg`, so SVG files can be
imported from a Vue single-file component:

```vue
<script setup>
import logoUrl from '../assets/logo.svg';
</script>

<template>
  <img :src="logoUrl" alt="Logo" />
</template>
```

Vue SFCs may also use `<script setup lang="ts">` or `<script lang="ts">`. Batfish
transpiles TypeScript types without running a separate type checker. Add other asset
extensions to `assetsInclude` in `batfish.config.mjs` when needed.

Pages and components can also be written as `.tsx` or `.jsx` Vue JSX modules. They use
Batfish's built-in `@vue/babel-plugin-jsx` setup, so Vue JSX features such as component
slots, `v-show`, and `v-model` work, and they render with Vue SSR, hydrate in the browser,
and support client-side navigation. Put front matter in a leading block comment:

```tsx
/*---
title: TSX page
---*/
import { defineComponent } from 'vue';

export default defineComponent({
  setup() {
    return () => <main>Hello from Vue TSX</main>;
  }
});
```

For editor type checking, the starter includes a `tsconfig.json` with
`"jsx": "preserve"` and `"jsxImportSource": "vue"`, plus `src/env.d.ts` declarations
for `.vue`, `.svg`, and `.ico` imports. Batfish compiles TSX with its Vue JSX Babel
plugin and strips TypeScript types during compilation, so it does not run a type checker.

## Styling Vue pages

Rules in `src/styles.css` and, in production builds, `<style>` blocks (including scoped
styles) inside `.vue` components are compiled into the static HTML, so server-rendered
markup is styled before JavaScript loads and when JavaScript is disabled. During
development, component styles are injected by the browser bundle and refreshed by the
dev server after edits; use `src/styles.css` for shared tokens and global layout.
