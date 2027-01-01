# {{siteTitle}}

A documentation site built with [Batfish](https://github.com/ohmyray/batfish).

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
│   ├── components/docs-layout.jsx
│   ├── pages
│   │   ├── 404.jsx
│   │   ├── favicon.svg
│   │   ├── favicon.ico
│   │   ├── index.md
│   │   ├── guide
│   │   │   ├── getting-started.md
│   │   │   ├── markdown.md
│   │   │   └── configuration.md
│   │   └── reference
│   │       └── cli.md
│   └── styles.css
└── package.json
```

Edit `src/components/docs-layout.jsx` to update the sidebar navigation or layout,
and add Markdown files under `src/pages` to create new pages. The
`src/pages/404.jsx` page is used for unknown routes in development and is also
emitted as `404.html` for production preview and static hosting.
