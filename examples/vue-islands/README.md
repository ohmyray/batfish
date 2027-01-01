# Batfish Vue islands example

A React site that embeds an interactive Vue single-file component using Batfish's
`VueIsland` bridge and `vue: { islands: true }`.

## What it demonstrates

- `vue: { islands: true }` keeps React as the page framework while enabling Vue
  compilation for `.vue` files
- `VueIsland` from `@israyyo/batfish/modules/vue-island` server-renders a Vue SFC
  inside a React page and hydrates it on the client
- Vue local state and scoped `<style>` blocks work alongside React state
- Changing props in React (the step picker) updates the mounted Vue component
  without remounting it
- Static SSR output for the React page and the Vue island, with client-side
  hydration for both runtimes

## Run it

```bash
cd examples/vue-islands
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

The production output is written to `examples/vue-islands/_batfish_site/`.

## Files

- `batfish.config.js` — enables `vue.islands` and includes the stylesheet
- `src/pages/index.jsx` — React page hosting the Vue island and its `step` state
- `src/pages/about.jsx` — second React route showing client-side navigation
- `src/pages/404.jsx` — styled not-found page emitted as `404.html`
- `src/pages/favicon.svg`, `src/pages/favicon.ico` — site icons copied to the build output
- `src/components/vue-counter.vue` — reactive Vue single-file component island
- `src/style.css` — responsive light/dark styles for the React page and host shell
