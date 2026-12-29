'use strict';

import mdTagFallbackLoader from '../packages/core/src/webpack/loaders/md-tag-fallback-loader';

function runLoader(
  source: string,
  options: any
): Promise<{ code: any; map: any }> {
  return new Promise((resolve, reject) => {
    const context = {
      resourcePath: '/fake/page.js',
      sourceMap: false,
      query: options,
      async() {
        return (error: any, code: any, map: any) => {
          if (error) {
            reject(error);
            return;
          }
          resolve({ code, map });
        };
      }
    };
    const result = mdTagFallbackLoader.call(context, source);
    if (result !== undefined) {
      resolve({ code: result, map: undefined });
    }
  });
}

const mdOptions = {
  presets: [require.resolve('@babel/preset-react')],
  plugins: [
    [
      require.resolve('@mapbox/babel-plugin-transform-jsxtreme-markdown'),
      { packageName: '@israyyo/batfish/modules/md' }
    ]
  ]
};

describe('mdTagFallbackLoader', () => {
  test('passes through files that do not use the md tagged template', async () => {
    const source = 'export default function Page() { return <div />; }';
    const result = await runLoader(source, mdOptions);
    expect(result.code).toBe(source);
    expect(result.map).toBeUndefined();
  });

  test('transpiles files that import the md template tag', async () => {
    const source = [
      "import md from '@israyyo/batfish/modules/md';",
      'export const content = md`# Hello`;'
    ].join('\n');
    const result = await runLoader(source, mdOptions);
    expect(result.code).toContain('React.createElement');
    expect(result.code).toContain('Hello');
    expect(result.code).not.toContain('@israyyo/batfish/modules/md');
  });

  test('reports Babel transform errors', async () => {
    const source =
      "import md from '@israyyo/batfish/modules/md';\nconst broken = ;";
    await expect(runLoader(source, mdOptions)).rejects.toThrow();
  });
});
