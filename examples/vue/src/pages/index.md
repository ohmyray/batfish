---
title: Overview
description: A Vue-powered static site built with Batfish, Vue SSR, and client-side hydration.
---

This example demonstrates Batfish's optional Vue renderer. Set `framework: 'vue'` and
write pages as Markdown or Vue single-file components — Batfish handles file-system
routing, Vue SSR, hydration, and client-side navigation.

## What this example shows

- A Vue single-file component used as the Markdown layout
  (`src/components/site-layout.vue`)
- Markdown pages with front matter, headings, and a generated table of contents
- A `.vue` page with `<script setup>`, reactivity, and scoped styles
- Shared document head management with `useBatfishHead`
- SPA navigation between Markdown pages and Vue pages without full page reloads

## Quick start

```bash
cd examples/vue
npm run batfish -- start
```

Open the printed URL and navigate between **How it works**, **Markdown in Vue**, and
the **Interactive SFC** page. Run `npm run batfish -- build` to generate a static site
in `_batfish_site/`.

## Minimal configuration

```js
module.exports = () => {
  return {
    framework: 'vue',
    styles: ['./src/style.css'],
    markdown: {
      wrapper: './src/components/site-layout.vue'
    }
  };
};
```

Continue with [How it works](/guide/) to see how Markdown pages become Vue components
and how the interactive `.vue` page is wired up.
