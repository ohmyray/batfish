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
    find: /^@mapbox\/batfish\/modules\/(.*)$/,
    replacement: path.join(root, 'src/webpack/public') + '/$1'
  },
  {
    find: /^batfish-internal\/context$/,
    replacement: path.join(root, 'test/test-util/batfish-context-stub.js')
  },
  {
    find: /^batfish-internal\/application-wrapper$/,
    replacement: path.join(root, 'src/webpack/empty-application-wrapper.js')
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
      alias: aliases
    }
  },
  test: {
    alias: {
      '@mapbox/batfish/modules/prefix-url': path.join(
        root,
        'src/webpack/public/prefix-url.js'
      ),
      '@mapbox/batfish/modules/route-to': path.join(
        root,
        'src/webpack/public/route-to.js'
      ),
      '@mapbox/batfish/modules/route-change-listeners': path.join(
        root,
        'src/webpack/public/route-change-listeners.js'
      ),
      'batfish-internal/context': path.join(
        root,
        'test/test-util/batfish-context-stub.js'
      ),
      'batfish-internal/application-wrapper': path.join(
        root,
        'src/webpack/empty-application-wrapper.js'
      )
    },
    globals: true,
    environment: 'node',
    clearMocks: true,
    include: ['test/**/*.test.js'],
    exclude: ['test/fixtures/**', 'test/stress/**', 'node_modules/**'],
    setupFiles: ['./test/test-util/vitest-setup.js'],
    snapshotSerializers: [
      'enzyme-to-json/serializer',
      './test/test-util/project-root-serializer.js',
      './test/test-util/node-modules-path-serializer.js'
    ]
  }
});
