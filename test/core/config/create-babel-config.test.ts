import type { BatfishConfig } from '@israyyo/batfish-types';

import path from 'path';
import createBabelConfig from '../../../packages/core/src/config/create-babel-config';
import { normalizePath } from '../../../packages/core/src/shared/utils/normalize-path';

const testRoot = path.resolve(__dirname, '../..');
const abs = (x: string) => path.join(testRoot, x);

const defaultBatfishConfig = () =>
  ({
    babel: {
      plugins: [],
      presets: []
    },
    markdown: {},
    browsers: 'mock-browsers',
    production: true
  } as unknown as BatfishConfig);

const relativize = (p: string) => {
  const relativePath = normalizePath(path.relative(testRoot, p));
  return `./${relativePath}`;
};

const relativizeBabelSetting = (p: any) => {
  if (!Array.isArray(p)) {
    return relativize(p);
  }
  return [relativize(p[0]), p[1]];
};

describe('createBabelConfig', () => {
  test('with defaults', () => {
    const actual = createBabelConfig(defaultBatfishConfig());
    expect(actual.presets.map(relativizeBabelSetting)).toMatchSnapshot();
    expect(actual.plugins.map(relativizeBabelSetting)).toMatchSnapshot();
  });

  test('with Node target', () => {
    const actual = createBabelConfig(defaultBatfishConfig(), {
      target: 'node'
    });
    expect(actual.presets.map(relativizeBabelSetting)).toMatchSnapshot();
  });

  test('with Batfish config that affects Babel', () => {
    const actual = createBabelConfig(
      Object.assign(defaultBatfishConfig(), {
        babel: {
          plugins: [abs('foo/bar'), abs('baz')],
          presets: [abs('a/b'), abs('c')]
        },
        markdown: {
          remarkPlugins: ['remark-plugin-a'],
          rehypePlugins: ['rehype-plugin-a', 'rehype-plugin-b']
        }
      })
    );
    expect(actual.presets.map(relativizeBabelSetting)).toMatchSnapshot();
    expect(actual.plugins.map(relativizeBabelSetting)).toMatchSnapshot();
  });

  test('uses Vue JSX plugin instead of React transforms in Vue framework mode', () => {
    for (const production of [true, false]) {
      const actual = createBabelConfig(
        Object.assign(defaultBatfishConfig(), {
          framework: 'vue',
          production,
          babel: {
            plugins: [abs('custom/vue-plugin')],
            presets: [abs('custom/vue-preset')]
          }
        })
      );
      const presets = actual.presets.map(relativizeBabelSetting);
      const typescriptPreset = presets.find(
        (preset: any) =>
          Array.isArray(preset) &&
          typeof preset[0] === 'string' &&
          preset[0].includes('preset-typescript')
      );
      expect(typescriptPreset).toEqual([
        './../node_modules/@babel/preset-typescript/lib/index.js',
        { allExtensions: true, isTSX: true }
      ]);
      expect(presets).toContain('./custom/vue-preset');
      expect(
        presets.some(
          (preset: any) =>
            typeof preset === 'string' && preset.includes('preset-react')
        )
      ).toBe(false);

      expect(
        actual.plugins.some(
          (plugin: any) =>
            typeof plugin === 'string' &&
            normalizePath(plugin).includes('@vue/babel-plugin-jsx')
        )
      ).toBe(true);
      expect(
        actual.plugins.some(
          (plugin: any) =>
            typeof plugin === 'string' &&
            normalizePath(plugin).endsWith('/custom/vue-plugin')
        )
      ).toBe(true);
      expect(
        actual.plugins.some(
          (plugin: any) =>
            typeof plugin === 'string' &&
            (plugin.includes('jsxtreme-markdown') ||
              plugin.includes('remove-prop-types') ||
              plugin.includes('jsx-source') ||
              plugin.includes('jsx-self'))
        )
      ).toBe(false);
    }
  });

  test('non-false devBrowsers is used in non-production', () => {
    const actual = createBabelConfig(
      Object.assign(defaultBatfishConfig(), {
        production: false,
        devBrowsers: 'mock-dev-browsers'
      })
    );
    expect(actual.presets.map(relativizeBabelSetting)).toMatchSnapshot();
  });

  test('false devBrowsers is not used in non-production', () => {
    const actual = createBabelConfig(
      Object.assign(defaultBatfishConfig(), {
        production: false,
        devBrowsers: false
      })
    );
    expect(actual.presets.map(relativizeBabelSetting)).toMatchSnapshot();
  });

  test('non-false devBrowsers is not used in production', () => {
    const actual = createBabelConfig(
      Object.assign(defaultBatfishConfig(), {
        production: true,
        devBrowsers: 'mock-dev-browsers'
      })
    );
    expect(actual.presets.map(relativizeBabelSetting)).toMatchSnapshot();
  });
});
