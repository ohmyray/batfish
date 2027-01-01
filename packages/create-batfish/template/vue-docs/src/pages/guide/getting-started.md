---
title: Getting started
description: Run the development server and build the documentation site.
---

## Start the development server

Install dependencies, then start Batfish:

```bash
npm install
npm run dev
```

Open the URL printed in your terminal. When you edit a page, Batfish rebuilds it and refreshes the browser.

## Build for production

Create a production build in `_batfish_site/`:

```bash
npm run build
```

Preview the production build locally:

```bash
npm run preview
```

Deploy the contents of `_batfish_site/` to any static hosting provider.

## Project structure

```text
.
├── batfish.config.mjs
├── package.json
└── src
    ├── components
    │   └── docs-layout.vue
    ├── pages
    │   ├── 404.vue
    │   ├── examples
    │   │   ├── tsx-page.tsx
    │   │   └── vue-page.vue
    │   ├── favicon.svg
    │   ├── favicon.ico
    │   ├── index.md
    │   ├── guide
    │   └── reference
    └── styles.css
```

Every `.md` file under `src/pages/` becomes a page, as do Vue SFC (`.vue`) and Vue
JSX (`.tsx`, `.jsx`) components with a default export:

- `src/pages/index.md` → `/`
- `src/pages/guide/getting-started.md` → `/guide/getting-started/`
- `src/pages/examples/vue-page.vue` → `/examples/vue-page/`
- `src/pages/examples/tsx-page.tsx` → `/examples/tsx-page/`
- `src/pages/reference/cli.md` → `/reference/cli/`

See [Writing Markdown](/guide/markdown/) for details.
