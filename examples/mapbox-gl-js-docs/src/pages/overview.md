---
title: Overview
description: A documentation site example modeled after the downstream mapbox-gl-js-docs project.
order: 1
---

# Overview

This example demonstrates how Batfish can power a docs site with the same
building blocks as the downstream `mapbox-gl-js-docs` project: Markdown
documentation, a data-driven navigation sidebar, a table of contents, API
reference pages, and an examples gallery backed by paired Markdown and HTML
files.

> The previews in this example are self-contained illustrations rendered with
> plain HTML, CSS, and SVG. They do not load Mapbox GL JS, tiles, or a network
> token, so the whole site builds and runs offline.

## What this example covers

- **Documentation layout** — a shared `page-shell` wrapper provides the header,
  sidebar, table of contents, and footer for both Markdown and TypeScript pages.
- **Data selectors** — `navigation`, `examples`, and `filters` are derived from
  page front matter and imported through `@israyyo/batfish/data/*`.
- **Example pipeline** — two small custom loaders implement the downstream
  `?code` and `?iframe` pattern for HTML example files.
- **Markdown pipeline** — a rehype plugin prefixes internal links, opens
  external links safely, and tags tables for the site stylesheet.

## Project structure

| Path | Responsibility |
| --- | --- |
| `batfish.config.mts` | Site configuration, custom loaders, rehype plugin, and data selectors |
| `src/components/page-shell.tsx` | Shared documentation chrome used as the Markdown wrapper |
| `src/components/example.tsx` | Live preview, highlighted source, reset and copy controls |
| `src/pages/example/*.md` | Example metadata plus `?code` / `?iframe` imports |
| `src/pages/example/*.html` | Standalone demo fragments wrapped by the loader |
| `loaders/*` | Custom Rspack loaders for `?code` and `?iframe` imports |

## How the example loaders work

Each example page imports the same HTML file twice with different resource
queries:

```js
import html from './add-a-marker.html?code';
import iframe from './add-a-marker.html?iframe';
```

The `?code` loader exports the raw fragment as a string so the page can render
it with line numbers and a copy button. The `?iframe` loader wraps the fragment
in a full HTML document, emits it into the assets directory, and exports its
public URL for the preview `<iframe>`.

## Next steps

- Follow the [Quickstart](/guides/quickstart/) to run and edit the example.
- Read [Styles and layers](/guides/styles-and-layers/) for the content model.
- Browse the [examples gallery](/example/) or jump straight to
  [Add a marker](/example/add-a-marker/).
- Check the [Map](/api/map/) API reference for the documentation layout on
  longer pages.