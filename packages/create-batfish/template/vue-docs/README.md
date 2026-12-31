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
│   │   ├── index.md
│   │   ├── guide
│   │   │   ├── getting-started.md
│   │   │   ├── markdown.md
│   │   │   └── configuration.md
│   │   ├── examples
│   │   │   └── vue-page.vue
│   │   └── reference
│   │       └── cli.md
│   └── styles.css
└── package.json
```

`src/components/docs-layout.vue` is a Vue single-file component used as the Markdown
layout. Markdown files under `src/pages` become routes automatically, and Vue SFC pages
such as `src/pages/examples/vue-page.vue` are rendered with Vue SSR and hydrated in the
browser.
