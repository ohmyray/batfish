---
title: Quickstart
description: Run the example locally, edit a page, and see incremental updates.
order: 1
---

# Quickstart

This example runs directly from the Batfish repository and uses the workspace
build that is already installed at the repository root.

## 1. Build Batfish

From the repository root, build the workspace packages once:

```bash
npm run build
```

## 2. Start the example

From this example's directory, start the development server:

```bash
cd examples/mapbox-gl-js-docs
npm run batfish -- start
```

Then open `http://localhost:8080/mapbox-gl-js-docs/`. The root route redirects
to the overview page.

## 3. Edit a Markdown page

Open `src/pages/guides/quickstart.md` and change a heading or paragraph. Batfish
re-renders only the affected page; the sidebar order comes from the `order`
field in front matter, so try changing it on one of the guide pages.

## 4. Edit an HTML example

Open `src/pages/example/add-a-marker.html` and edit the markup or script. The
same file feeds both the preview iframe and the highlighted code panel, so both
update after a reload.

## Build for production

Create a static build under `_batfish_site/`:

```bash
npm run batfish -- build
```

Serve the output with:

```bash
npm run batfish -- serve-static
```

## Front matter reference

Markdown pages in this example use a small set of optional front matter fields:

| Field | Purpose |
| --- | --- |
| `title` | Page title and default sidebar label |
| `description` | Meta description and page summary |
| `order` | Sort order within a sidebar section |
| `layout` | `example` or `wide` switches the content width |
| `navigation` | Set to `false` to hide a page from the sidebar |
| `topics` | Topic labels used to filter the examples gallery |
| `thumbnail` | Illustration key for an example card |

Headings are extracted automatically and power the "On this page" list on the
right side of documentation pages.