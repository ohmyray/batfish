---
title: Styles and layers
description: How pages, data selectors, and custom loaders fit together in this example.
order: 2
---

# Styles and layers

The downstream docs site separates content, presentation, and build-time data.
This example keeps the same separation while using only public Batfish options.

## Content layer

Pages live under `src/pages` and can be Markdown, TSX, or a Markdown page paired
with a standalone HTML example. A page's URL is derived from its file path, and
front matter supplies metadata to both the page and the data selectors.

## Data layer

`src/data/selectors.ts` exports three selectors:

- `navigation` builds the sidebar sections from page paths and front matter.
- `examples` collects example metadata, topics, and thumbnails.
- `filters` counts examples per topic for the gallery filter bar.

Batfish runs the selectors after page discovery and writes the results to
`@israyyo/batfish/data/*`. Components import those modules as plain JSON-like
data, so navigation and the gallery stay in sync automatically.

## Presentation layer

`page-shell.tsx` is registered as both the Markdown wrapper and the shared page
shell used by TSX pages. It renders:

1. A sticky top header with primary navigation.
2. A sidebar generated from the `navigation` selector.
3. The page content, or a wider workbench for examples.
4. An "On this page" table of contents built from Markdown headings.

## Example workbench layers

Example pages combine four pieces:

| Piece | Source | Output |
| --- | --- | --- |
| Metadata | Markdown front matter | Title, description, topics, order |
| Source code | `*.html?code` | Highlighted code with copy button |
| Live preview | `*.html?iframe` | Standalone HTML document in an iframe |
| Navigation | `data/examples` | Previous and next example links |

Because the preview document is emitted as a normal asset, it can also be
opened in a new tab without loading the surrounding docs application.

## Responsive behavior

On narrow screens the desktop sidebar collapses behind a documentation menu,
the example workbench stacks preview above code, and the table of contents is
hidden. The content remains usable from a phone-sized viewport.