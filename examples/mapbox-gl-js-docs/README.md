# Mapbox GL JS docs example

A full documentation-style example modeled after the downstream
`mapbox-gl-js-docs` project and built entirely with public Batfish options.

It demonstrates:

- A shared docs shell (`src/components/page-shell.tsx`) used as both the
  Markdown wrapper and the layout for TypeScript pages.
- Data selectors (`navigation`, `examples`, `filters`) imported through
  `@israyyo/batfish/data/*`.
- Downstream-style example pages: a Markdown file with `prependJs` imports a
  companion HTML file twice, once with `?code` and once with `?iframe`.
- Two small custom Rspack loaders registered through `webpack.loaders`:
  - `loaders/example-code-loader.cjs` exports the HTML fragment as a string.
  - `loaders/example-iframe-loader.cjs` wraps the fragment in a standalone HTML
    document, emits it into the assets directory, and exports its public URL.
- A rehype plugin (`src/rehype/site-links.ts`) that prefixes root-relative
  links, marks external links, and tags tables and images.
- A docs layout with sticky header, data-driven sidebar, scroll-spy table of
  contents, responsive mobile navigation, an examples gallery with topic
  filters, and an example workbench with live preview, line-numbered code,
  copy, reset, open-in-new-tab, and previous/next navigation.

All example previews are self-contained HTML, CSS, and SVG illustrations that
run offline without Mapbox GL JS or an access token.

## Run it

From the repository root:

```bash
npm run build
```

Then from this directory:

```bash
npm run batfish -- start
```

Open `http://localhost:8080/mapbox-gl-js-docs/` for the dev server, or build a
static site with:

```bash
npm run batfish -- build
npm run batfish -- serve-static
```

## Pages

| URL | Source |
| --- | --- |
| `/overview/` | `src/pages/overview.md` |
| `/guides/quickstart/` | `src/pages/guides/quickstart.md` |
| `/guides/styles-and-layers/` | `src/pages/guides/styles-and-layers.md` |
| `/api/map/` | `src/pages/api/map.md` |
| `/api/marker/` | `src/pages/api/marker.md` |
| `/example/` | `src/pages/example/index.tsx` |
| `/example/add-a-marker/` | `src/pages/example/add-a-marker.md` + `.html` |
| `/example/animate-a-route/` | `src/pages/example/animate-a-route.md` + `.html` |
| `/example/highlight-a-region/` | `src/pages/example/highlight-a-region.md` + `.html` |

## How the example pipeline maps to the downstream project

| Downstream mapbox-gl-js-docs | This example |
| --- | --- |
| `docs/components/page-shell.tsx` | `src/components/page-shell.tsx` |
| `docs/components/example.tsx` | `src/components/example.tsx` |
| `docs/pages/example/<name>.md` + `.html` | `src/pages/example/<name>.md` + `.html` |
| `packages/build/src/loaders/example-code-loader.ts` | `loaders/example-code-loader.cjs` |
| `packages/build/src/loaders/example-iframe-loader.ts` | `loaders/example-iframe-loader.cjs` |
| `dataSelectors` for navigation, examples, filters | `src/data/selectors.ts` |
| Custom Markdown rehype plugins | `src/rehype/site-links.ts` |
| `@mapbox/rehype-prism` + Prism CSS | Lightweight built-in tokenizer in `src/components/code-highlight.tsx` |

The one intentional difference is that this example does not bundle
`@israyyo/dr-ui` or `@mapbox/mbx-assembly`: the layout is implemented with a
local stylesheet so the example stays self-contained inside the Batfish
repository.