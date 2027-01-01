---
title: Configuration
description: Customize site options, styles, and Vue component layout.
---

## Batfish configuration

The site configuration lives in `batfish.config.mjs`. It exports a function that returns Batfish options:

```js
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.dirname(fileURLToPath(import.meta.url));

export default function config() {
  return {
    framework: 'vue',
    styles: [path.join(rootDir, 'src/styles.css')],
    markdown: {
      wrapper: path.join(rootDir, 'src/components/docs-layout.vue')
    }
  };
}
```

## Common options

- `base`: serve the site under a subpath, such as `/docs`.
- `origin`: the production origin used for the sitemap, such as `https://docs.example.com`.
- `styles`: a list of local CSS files or remote stylesheets.
- `framework`: sets `vue` as the page renderer. With Vue enabled, `.vue` SFCs and `.tsx`/`.jsx` Vue JSX files under `src/pages` become routes automatically.
- `markdown.wrapper`: the Vue component that wraps every Markdown page.

See the [Batfish configuration reference](https://github.com/ohmyray/batfish/blob/main/docs/configuration.md) for all options.

## Navigation and layout

The sidebar links are defined in `src/components/docs-layout.vue`:

```js
const NAV_ITEMS = [
  { label: 'Introduction', href: '/' },
  { label: 'Getting started', href: '/guide/getting-started/' }
];
```

Add an item to `NAV_ITEMS` when you create a new page under `src/pages/`.

## Custom 404 page

`src/pages/404.vue` is matched for unknown routes during development and is written to `404.html` by `batfish build`. Edit that file to change the message, links, or styling of the not-found page.

## Styling

Global styles are in `src/styles.css`. The starter uses CSS custom properties for colors and supports light and dark color schemes.

## Favicon and static files

Non-page files under `src/pages/` are copied to the same path in the built site. The starter includes `src/pages/favicon.svg` and `src/pages/favicon.ico`; to use your own icon, replace those files or point the layout's `link` head entry at a different path with `prefixUrl()`.
