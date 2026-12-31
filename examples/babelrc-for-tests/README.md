# Generating a `.babelrc` for a test runner

This example includes an additional Babel plugin (via the [`babel.plugins`] option) that provides syntax sugar that will cause a runtime error if the source file is not compiled correctly by Babel.
It also includes a Jest test that reads the source file — so if Jest is not running Babel with the correct config, the test will fail.

To make the Jest test work, this example uses `batfish write-babelrc` to generate a `.babelrc` file before running Jest (in its `npm test` script). `jest.config.cjs` adds Babel's CommonJS transform for Jest because Batfish's `.babelrc` keeps ES modules enabled for bundling.

For more information, read ["How can I expose the Babel configuration that Batfish generates?"](../../docs/q-and-a.md#how-can-i-expose-the-babel-configuration-that-batfish-generates).

[`babel.plugins`]: ../../docs/configuration.md#babelplugins
