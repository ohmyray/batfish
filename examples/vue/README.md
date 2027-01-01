# Batfish Vue example

A small documentation site rendered with Batfish's optional Vue renderer
(`framework: 'vue'`).

## What it demonstrates

- Markdown pages wrapped by a Vue single-file layout component
  (`src/components/site-layout.vue`)
- HTML-comment front matter in a `.vue` page (`src/pages/interactive.vue`)
- Vue SSR, client-side hydration, and SPA navigation across Markdown, Vue SFC, and Vue TSX pages
- `useBatfishHead` for title, description, and viewport metadata
- Scoped styles inside Vue single-file components
- A typed TSX page (`src/pages/tsx-page.tsx`) compiled with Vue JSX and hydrated with reactive state

## Run it

```bash
cd examples/vue
npm run batfish -- start
```

Build the static site:

```bash
npm run batfish -- build
```

Or use the repository CLI directly:

```bash
node ../../bin/example-batfish.js build
```

The production output is written to `examples/vue/_batfish_site/`.

## Files

- `batfish.config.js` — sets `framework: 'vue'`, styles, and the Markdown wrapper
- `src/pages/*.md` — Markdown routes using the Vue layout
- `src/pages/interactive.vue` — interactive Vue single-file component page
- `src/pages/tsx-page.tsx` — typed Vue TSX page with reactive state
- `src/pages/404.vue` — custom not-found page emitted as `404.html`
- `src/components/site-layout.vue` — shared Vue layout and document head
- `src/style.css` — responsive light/dark site styles
