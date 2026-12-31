import type { BatfishConfig } from '@israyyo/batfish-types';

import path from 'path';
import createBabelConfig from '../../../packages/core/src/config/create-babel-config';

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
  const relativePath = path.relative(testRoot, p).split(path.sep).join('/');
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
