---
title: Markdown in Vue
description: Author documentation in Markdown while using Vue components for the layout.
---

## Front matter drives the page shell

The layout reads `title` and `description` from the page's front matter:

```markdown
---
title: Markdown in Vue
description: Author documentation in Markdown while using Vue components for the layout.
---
```

## Headings build the table of contents

Level-two headings in Markdown are collected into `frontMatter.headings`, which the
layout renders as the table of contents on the right.

### Code blocks

```ts
export function greet(name: string) {
  return `Hello, ${name}!`;
}
```

### Tables

| File | Role |
| --- | --- |
| `src/components/site-layout.vue` | Markdown wrapper and document head |
| `src/pages/index.md` | Markdown page |
| `src/pages/interactive.vue` | Vue single-file component page |

## Links stay client-side

Internal links such as [Interactive SFC](/interactive/) are handled by Batfish's router,
so navigating between Markdown pages and Vue pages keeps the same Vue app instance.

> Use `prefixUrl` from `@israyyo/batfish/modules/prefix-url` when your site has a
> non-root `base` path.
