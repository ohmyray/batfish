import path from 'node:path';
import {
  extractCompileErrors,
  extractStyleCompileErrors
} from '../../../packages/core/src/watch/extract-compile-errors';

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

describe('extractStyleCompileErrors', () => {
  test('normalises PostCSS syntax errors for the browser overlay', () => {
    const stylesheet = path.join(
      process.cwd(),
      'docs-site',
      'src',
      'styles.css'
    );
    const syntaxError = Object.assign(
      new Error(
        '\u001b[33mPostCSS error:\u001b[39m ' +
          stylesheet +
          ':12:1: Unclosed block\n> 12 | .broken { color: red;\n     | ^'
      ),
      { name: 'CssSyntaxError', file: stylesheet }
    );
    const wrapped = Object.assign(new Error(syntaxError.message), {
      name: 'CssCompilationError',
      originalError: syntaxError
    });

    expect(extractStyleCompileErrors(wrapped)).toEqual([
      {
        message: '12:1: Unclosed block\n> 12 | .broken { color: red;\n     | ^',
        file: 'docs-site/src/styles.css',
        code: 'CssSyntaxError'
      }
    ]);
  });

  test('handles plain errors and empty input', () => {
    expect(
      extractStyleCompileErrors(new Error('  custom CSS failure  '))
    ).toEqual([{ message: 'custom CSS failure' }]);
    expect(extractStyleCompileErrors(null)).toEqual([]);
    expect(extractStyleCompileErrors({ message: '   ' })).toEqual([]);
  });
});
