import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { BatfishConfig } from '@israyyo/batfish-types';
import { createFrameworkCompiler } from '../../../packages/core/src/config/framework-compiler';
import { normalizePath } from '../../../packages/core/src/shared/utils/normalize-path';

function createConfig(options: Partial<BatfishConfig> = {}): BatfishConfig {
  return {
    framework: 'react',
    srcDir: '/project/src/pages',
    outDir: '/project/_batfish_site',
    vue: { islands: false },
    ...options
  } as BatfishConfig;
}

describe('createFrameworkCompiler', () => {
  test('stays lazy and resolves only Vue compiler dependencies in Vue mode', () => {
    const resolved: string[] = [];
    const compiler = createFrameworkCompiler(
      createConfig({ framework: 'vue' }),
      {
        resolve(name) {
          resolved.push(name);
          if (
            name === 'rspack-vue-loader' ||
            name === 'vue-loader' ||
            name === '@vue/babel-plugin-jsx' ||
            name === '@vue/compiler-sfc' ||
            name === 'vue-style-loader' ||
            name === 'css-loader' ||
            name === 'markdown-it'
          ) {
            return `/fake/${name}/index.js`;
          }
          throw new Error(`Unexpected dependency: ${name}`);
        },
        load() {
          return {
            VueLoaderPlugin: function FakeVueLoaderPlugin() {}
          };
        }
      }
    );

    expect(compiler.framework).toBe('vue');
    expect(compiler.isVueFramework).toBe(true);
    expect(compiler.usesVueCompiler).toBe(true);
    expect(resolved).toEqual([]);

    expect(compiler.resolveVueBabelJsxPlugin()).toBe(
      '/fake/@vue/babel-plugin-jsx/index.js'
    );
    expect(compiler.resolveVueMarkdownIt()).toBe('/fake/markdown-it/index.js');
    expect(compiler.resolveVueStyleLoader()).toBe(
      '/fake/vue-style-loader/index.js'
    );
    expect(compiler.resolveCssLoader()).toBe('/fake/css-loader/index.js');
    expect(compiler.resolveVueLoader()).toBe(
      '/fake/rspack-vue-loader/index.js'
    );
    expect(typeof compiler.loadVueLoaderPlugin()).toBe('function');
    expect(compiler.getLoaderSearchDirectories().length).toBeGreaterThan(0);

    expect(resolved).toEqual([
      '@vue/babel-plugin-jsx',
      'markdown-it',
      'vue-style-loader',
      'css-loader',
      'rspack-vue-loader'
    ]);
    expect(
      resolved.some(
        (name) =>
          name.includes('react') || name.includes('jsxtreme-markdown-loader')
      )
    ).toBe(false);
  });

  test('falls back to vue-loader when rspack-vue-loader is unavailable', () => {
    const resolved: string[] = [];
    const compiler = createFrameworkCompiler(
      createConfig({ framework: 'vue' }),
      {
        resolve(name) {
          resolved.push(name);
          if (name === 'vue-loader') return '/fake/vue-loader/index.js';
          throw new Error(`Unexpected dependency: ${name}`);
        }
      }
    );

    expect(compiler.resolveVueLoader()).toBe('/fake/vue-loader/index.js');
    expect(compiler.resolveVueLoader()).toBe('/fake/vue-loader/index.js');
    expect(resolved).toEqual(['rspack-vue-loader', 'vue-loader']);
  });

  test('fingerprints only the active framework compiler packages and changes with versions', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'batfish-fingerprint-'));
    const vuePackages = [
      '@vue/babel-plugin-jsx',
      '@vue/compiler-sfc',
      '@vue/server-renderer',
      'css-loader',
      'markdown-it',
      'rspack-vue-loader',
      'vue-loader',
      'vue-style-loader'
    ];
    for (const name of vuePackages) {
      const directory = path.join(root, 'node_modules', name);
      fs.mkdirSync(directory, { recursive: true });
      fs.writeFileSync(
        path.join(directory, 'package.json'),
        JSON.stringify({ name, version: '1.0.0', main: 'index.js' })
      );
      fs.writeFileSync(path.join(directory, 'index.js'), 'module.exports = 1;');
    }
    const resolved: string[] = [];
    const resolve = (name: string) => {
      resolved.push(name);
      if (!vuePackages.includes(name)) {
        throw new Error(`Unexpected dependency: ${name}`);
      }
      return path.join(root, 'node_modules', name, 'index.js');
    };
    const createVueCompiler = () =>
      createFrameworkCompiler(createConfig({ framework: 'vue' }), { resolve });

    try {
      const first = createVueCompiler().getCacheFingerprint();
      expect(first).toMatch(/^[a-f0-9]{64}$/);
      expect(resolved).toEqual([...vuePackages].sort());
      expect(createVueCompiler().getCacheFingerprint()).toBe(first);

      const loaderPackage = path.join(
        root,
        'node_modules',
        'rspack-vue-loader',
        'package.json'
      );
      fs.writeFileSync(
        loaderPackage,
        JSON.stringify({
          name: 'rspack-vue-loader',
          version: '2.0.0',
          main: 'index.js'
        })
      );
      expect(createVueCompiler().getCacheFingerprint()).not.toBe(first);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  test('fingerprints missing compiler dependencies without throwing', () => {
    const compiler = createFrameworkCompiler(createConfig(), {
      resolve() {
        throw new Error('missing');
      }
    });
    const fingerprint = compiler.getCacheFingerprint();
    expect(fingerprint).toMatch(/^[a-f0-9]{64}$/);
    expect(compiler.getCacheFingerprint()).toBe(fingerprint);
  });

  test('never resolves React or jsxtreme dependencies for Vue loader directories', () => {
    const compiler = createFrameworkCompiler(
      createConfig({ framework: 'vue' }),
      {
        resolve() {
          throw new Error('should not resolve optional Vue packages here');
        }
      }
    );
    expect(compiler.getLoaderSearchDirectories().length).toBeGreaterThan(0);
  });

  test('uses the React compiler adapter and loader directories by default', () => {
    const resolved: string[] = [];
    const fakeLoader = path.join(
      '/project/node_modules/@mapbox/jsxtreme-markdown-loader/index.js'
    );
    const compiler = createFrameworkCompiler(createConfig(), {
      resolve(name) {
        resolved.push(name);
        if (
          name === '@babel/preset-react' ||
          name === '@babel/plugin-transform-react-jsx-self' ||
          name === '@babel/plugin-transform-react-jsx-source' ||
          name === 'babel-plugin-transform-react-remove-prop-types' ||
          name === '@mapbox/babel-plugin-transform-jsxtreme-markdown'
        ) {
          return `/fake/${name}/index.js`;
        }
        if (name === '@mapbox/jsxtreme-markdown-loader') return fakeLoader;
        throw new Error(`Unexpected dependency: ${name}`);
      }
    });

    expect(compiler.framework).toBe('react');
    expect(compiler.isVueFramework).toBe(false);
    expect(compiler.usesVueCompiler).toBe(false);
    expect(compiler.resolveReactBabelPreset()).toBe(
      '/fake/@babel/preset-react/index.js'
    );
    expect(compiler.resolveReactJsxSelfPlugin()).toBe(
      '/fake/@babel/plugin-transform-react-jsx-self/index.js'
    );
    expect(compiler.resolveReactJsxSourcePlugin()).toBe(
      '/fake/@babel/plugin-transform-react-jsx-source/index.js'
    );
    expect(compiler.resolveReactPropTypesPlugin()).toBe(
      '/fake/babel-plugin-transform-react-remove-prop-types/index.js'
    );
    expect(compiler.resolveJsxtremeBabelPlugin()).toBe(
      '/fake/@mapbox/babel-plugin-transform-jsxtreme-markdown/index.js'
    );
    expect(compiler.resolveJsxtremeMarkdownLoader()).toBe(fakeLoader);
    expect(compiler.getLoaderSearchDirectories()).toContain(
      path.join(path.sep, 'project', 'node_modules')
    );
    expect(resolved).toContain('@mapbox/jsxtreme-markdown-loader');
    expect(resolved.some((name) => name.startsWith('@vue/'))).toBe(false);
  });

  test('marks Vue islands as using the Vue compiler while keeping React pages', () => {
    const compiler = createFrameworkCompiler(
      createConfig({ framework: 'react', vue: { islands: true } })
    );
    expect(compiler.framework).toBe('react');
    expect(compiler.isVueFramework).toBe(false);
    expect(compiler.usesVueCompiler).toBe(true);
  });

  test('enables React Fast Refresh only when packages and React >= 16.9 are available', () => {
    const workspaceCompiler = createFrameworkCompiler(createConfig());
    expect(workspaceCompiler.supportsReactRefresh()).toBe(true);
    expect(
      normalizePath(workspaceCompiler.resolveReactRefreshPlugin())
    ).toContain('@rspack/plugin-react-refresh');
    expect(
      normalizePath(workspaceCompiler.resolveReactRefreshBabelPlugin())
    ).toContain('react-refresh');

    const vueCompiler = createFrameworkCompiler(
      createConfig({ framework: 'vue' })
    );
    expect(vueCompiler.supportsReactRefresh()).toBe(false);
    expect(() => vueCompiler.resolveReactRefreshPlugin()).toThrow(
      /Missing optional dependency "@rspack\/plugin-react-refresh".*npm install -D @rspack\/plugin-react-refresh react-refresh/
    );

    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'batfish-refresh-'));
    try {
      const reactDomDir = path.join(root, 'node_modules', 'react-dom');
      fs.mkdirSync(reactDomDir, { recursive: true });
      const packageJsonPath = path.join(reactDomDir, 'package.json');
      const resolve = (name: string) => {
        if (name === 'react-dom/package.json') return packageJsonPath;
        if (name === '@rspack/plugin-react-refresh') {
          return '/fake/@rspack/plugin-react-refresh/dist/index.js';
        }
        if (name === 'react-refresh/runtime') {
          return '/fake/react-refresh/runtime.js';
        }
        if (name === 'react-refresh/babel') {
          return '/fake/react-refresh/babel.js';
        }
        throw new Error(`Unexpected dependency: ${name}`);
      };

      fs.writeFileSync(packageJsonPath, JSON.stringify({ version: '16.8.6' }));
      expect(
        createFrameworkCompiler(createConfig(), {
          resolve
        }).supportsReactRefresh()
      ).toBe(false);

      fs.writeFileSync(packageJsonPath, JSON.stringify({ version: '16.9.0' }));
      expect(
        createFrameworkCompiler(createConfig(), {
          resolve
        }).supportsReactRefresh()
      ).toBe(true);

      const withoutPlugin = (name: string) => {
        if (name === 'react-dom/package.json') return packageJsonPath;
        throw new Error(`Unexpected dependency: ${name}`);
      };
      expect(
        createFrameworkCompiler(createConfig(), {
          resolve: withoutPlugin
        }).supportsReactRefresh()
      ).toBe(false);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  test('throws actionable installation errors for missing optional packages', () => {
    const compiler = createFrameworkCompiler(
      createConfig({ framework: 'vue' }),
      {
        resolve() {
          throw new Error('Cannot find module');
        }
      }
    );
    expect(() => compiler.resolveVueBabelJsxPlugin()).toThrow(
      /Missing optional dependency "@vue\/babel-plugin-jsx".*npm install -D @vue\/babel-plugin-jsx/
    );
    expect(() => compiler.resolveVueLoader()).toThrow(
      /Missing optional dependency "rspack-vue-loader".*npm install -D rspack-vue-loader @vue\/compiler-sfc/
    );

    const reactCompiler = createFrameworkCompiler(createConfig(), {
      resolve() {
        throw new Error('Cannot find module');
      }
    });
    expect(() => reactCompiler.resolveReactBabelPreset()).toThrow(
      /Missing optional dependency "@babel\/preset-react".*npm install -D @babel\/preset-react/
    );
  });

  test('resolves compiler packages installed in the workspace', () => {
    const reactCompiler = createFrameworkCompiler(createConfig());
    expect(normalizePath(reactCompiler.resolveReactBabelPreset())).toContain(
      '@babel/preset-react'
    );
    expect(
      normalizePath(reactCompiler.resolveJsxtremeMarkdownLoader())
    ).toContain('@mapbox/jsxtreme-markdown-loader');

    const vueCompiler = createFrameworkCompiler(
      createConfig({ framework: 'vue' })
    );
    expect(normalizePath(vueCompiler.resolveVueBabelJsxPlugin())).toContain(
      '@vue/babel-plugin-jsx'
    );
    expect(normalizePath(vueCompiler.resolveVueMarkdownIt())).toContain(
      'markdown-it'
    );
  });
});
