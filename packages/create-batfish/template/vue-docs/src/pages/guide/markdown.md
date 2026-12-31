---
title: Writing Markdown
description: Front matter, headings, links, code blocks, and Vue wrapper components in Batfish pages.
---

## Front matter

Each Markdown page starts with front matter that provides the page title and description:

```markdown
---
title: My page
description: A short summary of this page.
---

Your content goes here.
```

The layout reads `title` and `description` to render the page header and the HTML document title.

## Headings

Use `##` and `###` headings to structure the page. The right-hand table of contents is generated from level-two headings automatically.

```markdown
## Installation

### Requirements
```

## Internal links

Link to other pages with root-relative URLs:

```markdown
See [Getting started](/guide/getting-started/).
```

If you set a `base` path in `batfish.config.mjs`, prefix internal links with Batfish's built-in `prefixUrl` helper. Vue layouts and pages can import it from `@israyyo/batfish/modules/prefix-url`.

## Code blocks

Fenced code blocks are rendered with syntax-aware styling:

```ts
export default function greet(name: string) {
  return `Hello, ${name}!`;
}
```

You can also use inline code like `npm run build`.

## Tables and quotes

| Command | Description |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` | Build the static site |

> Tip: keep each page focused on one topic and link to related pages for details.
