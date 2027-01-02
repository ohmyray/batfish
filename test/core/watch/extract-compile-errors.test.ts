import path from 'node:path';
import { extractCompileErrors } from '../../../packages/core/src/watch/extract-compile-errors';

describe('extractCompileErrors', () => {
  test('normalises Rspack stats errors for the browser overlay', () => {
    const modulePath = path.join(
      process.cwd(),
      'docs-site',
      'src',
      'pages',
      'broken.tsx'
    );
    const stats = {
      toJson: vi.fn(() => ({
        errors: [
          {
            message: '  × Module build failed\n',
            moduleIdentifier: modulePath,
            code: 'ModuleParseError'
          },
          { message: '\u001b[31mUnexpected token\u001b[39m' }
        ]
      }))
    };

    expect(extractCompileErrors(stats)).toEqual([
      {
        message: '× Module build failed',
        file: 'docs-site/src/pages/broken.tsx',
        code: 'ModuleParseError'
      },
      { message: 'Unexpected token' }
    ]);
  });

  test('prefers a clean module name and strips loader chains', () => {
    const loaderIdentifier =
      'builtin:swc-loader??ruleSet[1].rules[0].use[0]!' +
      path.join(process.cwd(), 'src', 'pages', 'about.js');
    const stats = {
      toJson: () => ({
        errors: [
          { message: 'parse error', moduleIdentifier: loaderIdentifier },
          {
            message: 'loader error',
            moduleName: './src/pages/loader.tsx',
            moduleIdentifier: loaderIdentifier
          },
          {
            message: 'sfc error',
            moduleIdentifier: loaderIdentifier + '?vue&type=template&lang.js'
          }
        ]
      })
    };

    expect(extractCompileErrors(stats)).toEqual([
      { message: 'parse error', file: 'src/pages/about.js' },
      { message: 'loader error', file: 'src/pages/loader.tsx' },
      { message: 'sfc error', file: 'src/pages/about.js' }
    ]);
  });

  test('falls back to stats.toString when JSON errors are unavailable', () => {
    const stats = {
      toJson: vi.fn(() => {
        throw new Error('no json');
      }),
      toString: vi.fn(() => 'ERROR in ./src/pages/index.tsx\n  × Parse error')
    };

    expect(extractCompileErrors(stats)).toEqual([
      { message: 'ERROR in ./src/pages/index.tsx\n  × Parse error' }
    ]);
  });

  test('returns an empty list for missing or unformatted stats', () => {
    expect(extractCompileErrors(null)).toEqual([]);
    expect(extractCompileErrors({})).toEqual([]);
  });
});
