import path from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { transformWithEsbuild } from 'vite';
import { defineConfig } from 'vitest/config';

const root = path.dirname(fileURLToPath(import.meta.url));

const jsxInJs = () => ({
  name: 'jsx-in-js',
  enforce: 'pre',
  async transform(code, id) {
    const cleanId = id.split('?')[0];
    if (!cleanId.endsWith('.js') || cleanId.includes('node_modules')) {
      return null;
    }
    return transformWithEsbuild(code, cleanId, {
      loader: 'jsx',
      jsx: 'transform'
    });
  }
});

const aliases = [
  {
    find: /^@israyyo\/batfish\/modules\/(.*)$/,
    replacement: path.join(root, 'packages/webpack/src/public') + '/$1'
  },
  {
    find: /^@israyyo\/batfish-types$/,
    replacement: path.join(root, 'packages/types/src/index.ts')
  },
  {
    find: /^@israyyo\/batfish-core$/,
    replacement: path.join(root, 'packages/core/src/index.ts')
  },
  {
    find: /^@israyyo\/batfish-core\/env-files$/,
    replacement: path.join(root, 'packages/core/src/env-files.ts')
  },
  {
    find: /^@israyyo\/batfish-webpack$/,
    replacement: path.join(root, 'packages/webpack/src/index.ts')
  },
  {
    find: /^batfish-internal\/context$/,
    replacement: path.join(root, 'test/test-util/batfish-context-stub.ts')
  },
  {
    find: /^batfish-internal\/application-wrapper$/,
    replacement: path.join(
      root,
      'packages/webpack/src/empty-application-wrapper.ts'
    )
  }
];

export default defineConfig({
  plugins: [jsxInJs(), react({ include: /\.[jt]sx?$/ })],
  resolve: {
    extensions: ['.mjs', '.js', '.mts', '.ts', '.jsx', '.tsx', '.json'],
    alias: aliases
  },
  ssr: {
    resolve: {
      extensions: ['.mjs', '.js', '.mts', '.ts', '.jsx', '.tsx', '.json'],
      alias: aliases
    }
  },
  test: {
    alias: aliases,
    globals: true,
    environment: 'node',
    clearMocks: true,
    include: ['test/**/*.test.{js,ts,tsx}'],
    exclude: ['test/fixtures/**', 'test/stress/**', 'node_modules/**'],
    setupFiles: ['./test/test-util/vitest-setup.ts'],
    snapshotSerializers: [
      'enzyme-to-json/serializer',
      './test/test-util/project-root-serializer.ts',
      './test/test-util/node-modules-path-serializer.ts'
    ]
  }
});
