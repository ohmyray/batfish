---
title: How it works
description: From Markdown files and Vue SFCs to SSR HTML and hydrated client routes.
---

## Rendering pipeline

When `framework: 'vue'` is enabled, Batfish compiles every page into a Vue route:

1. Markdown files are converted into Vue components by a Markdown loader, and wrapped
   with the component configured in `markdown.wrapper`.
2. `.vue` files under `src/pages` are compiled with `rspack-vue-loader` and exposed as
   first-class routes.
3. The static build renders each route with `@vue/server-renderer` and writes HTML
   files into `_batfish_site/`.
4. The browser bundle hydrates the existing HTML with Vue and intercepts internal
   links for client-side navigation.

## Page front matter

Markdown pages use YAML front matter directly. Vue single-file components put the same
front matter inside a leading HTML comment:

```vue
<!--
---
title: Interactive SFC
description: A page written as a Vue single-file component.
---
-->
<script setup>
import { ref } from 'vue';
const count = ref(0);
</script>
```

Batfish parses this comment, exposes the result to the page as `frontMatter`, and uses
`title` and `description` in the generated document head when you call
`useBatfishHead`.

## Layout components

A Vue layout receives two props:

- `frontMatter`: the parsed front matter, including `headings` for Markdown pages.
- `location`: an object with at least `pathname` for the current route.

The layout in this example reads `frontMatter.title` and `frontMatter.description`,
renders the sidebar navigation, and calls `useBatfishHead` so the document title updates
during client-side navigation.

## Next steps

Try editing `src/pages/interactive.vue` and watch the page update in development mode,
then build the site and verify that the generated HTML already contains the rendered
Vue content.
