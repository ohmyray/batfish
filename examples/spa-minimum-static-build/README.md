# SPA mode with the minimum static build

- Uses [`webpack.static.stubComponents`] to stub the main app component, so `src/pages/index.js` is the barest possible page shell and the `App` component can be developed without any concern for server-side rendering.

[`webpack.static.stubcomponents`]: ../../docs/configuration.md#webpackstaticstubcomponents

