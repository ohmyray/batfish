# Examples

Each subdirectory in `examples/` is an example site, illustrating some subset of Batfish's features.

## Featured examples

- [`mapbox-gl-js-docs`](./mapbox-gl-js-docs/): a full documentation site modeled after the downstream `mapbox-gl-js-docs` project, with navigation and filter data selectors, downstream-style `?code` and `?iframe` example loaders, a rehype links plugin, a responsive docs shell, and an interactive examples gallery.
- [`docs-api`](./docs-api/): a compact JSDoc comment-parsing example that generates an API reference page with `@israyyo/batfish-plugin-docs-api` and renders a build-time parser inspector from a custom data selector.
- [`vue`](./vue/): a documentation site rendered with `framework: 'vue'`, with a Vue single-file Markdown layout, a `.vue` page with local state and scoped styles, and client-side navigation between Markdown and Vue routes.
- [`vue-islands`](./vue-islands/): a React site that mounts interactive Vue single-file component islands with `vue: { islands: true }` and `VueIsland`, including prop updates from React to Vue and scoped styles.

### Running examples

- `cd` into the example's directory.
- npm install`(or`yarn install\`) to get any dependencies of that example.
- `npm run batfish -- start` (or `build` or `serve-static`).

`npm run batfish` is just a shortcut script that examples should include.
You can also use the Batfish CLI directly to run the examples: it lives in `bin/batfish.js`.
You'll need to make sure you either run the command from the example's directory or else use the `--config` argument, so Batfish can find the example's configuration.

Examples:

```
# From project root directory
node bin/batfish.js --config examples/initial-experiments/batfish.config.js start

# From examples/initial-experiments/
node ../../bin/batfish.js build && node ../../bin/batfish.js serve-static
```

## Creating a new example

Create a new directory in `examples/`.
Add the following `package.json`:

```json
{
  "private": true,
  "scripts": {
    "batfish": "node ../../bin/example-batfish.js"
  },
  "dependencies": {}
}
```

Install dependencies as needed.

Create a configuration file and some pages ... and go from there!
