import { rspack } from '@rspack/core';
import webpackCompilePromise from '../../../packages/core/src/webpack/utils/webpack-compile-promise';
import errorTypes from '../../../packages/core/src/shared/errors/error-types';

vi.mock('@rspack/core', () => {
  const compiler = {
    run: vi.fn()
  };
  const mockRspack = vi.fn(() => compiler) as unknown as ReturnType<
    typeof vi.fn
  > & { compiler: typeof compiler };
  mockRspack.compiler = compiler;
  return { rspack: mockRspack };
});

const mockedRspack = rspack as unknown as {
  mockImplementationOnce: (implementation: () => any) => void;
  compiler: { run: ReturnType<typeof vi.fn> };
};

describe('webpackCompilePromise', () => {
  test('creates a Wepback compiler', () => {
    const webpackConfig = {};
    webpackCompilePromise(webpackConfig);
    expect(rspack).toHaveBeenCalledTimes(1);
    expect(rspack).toHaveBeenCalledWith(webpackConfig);
  });

  test('catches errors while creating the Wepback compiler', () => {
    const expectedError = new Error();
    mockedRspack.mockImplementationOnce(() => {
      throw expectedError;
    });
    return webpackCompilePromise({}).then(
      () => {
        throw new Error('should have errored');
      },
      (error) => {
        expect(error).toBeInstanceOf(errorTypes.WebpackFatalError);
        expect(error.originalError).toBe(expectedError);
      }
    );
  });

  test('runs the compiler', () => {
    webpackCompilePromise({});
    expect(mockedRspack.compiler.run).toHaveBeenCalledTimes(1);
    expect(mockedRspack.compiler.run.mock.calls[0][0]).toBeInstanceOf(Function);
  });

  test('receives stats after a successful run', () => {
    const result = webpackCompilePromise({});
    expect(mockedRspack.compiler.run).toHaveBeenCalledTimes(1);
    const stats = {
      hasErrors: vi.fn(() => false)
    };
    mockedRspack.compiler.run.mock.calls[0][0](null, stats);
    return result.then((resolution) => {
      expect(resolution).toBe(stats);
    });
  });

  test('catches errors from run', () => {
    const expectedError = new Error();
    const result = webpackCompilePromise({});
    expect(mockedRspack.compiler.run).toHaveBeenCalledTimes(1);
    const stats = {
      hasErrors: vi.fn(() => false)
    };
    mockedRspack.compiler.run.mock.calls[0][0](expectedError, stats);
    return result.then(
      () => {
        throw new Error('should have errored');
      },
      (error) => {
        expect(error).toBeInstanceOf(errorTypes.WebpackFatalError);
        expect(error.originalError).toBe(expectedError);
      }
    );
  });

  test('catches errors in stats', () => {
    const result = webpackCompilePromise({});
    expect(mockedRspack.compiler.run).toHaveBeenCalledTimes(1);
    const stats = {
      hasErrors: vi.fn(() => true)
    };
    mockedRspack.compiler.run.mock.calls[0][0](null, stats);
    return result.then(
      () => {
        throw new Error('should have errored');
      },
      (error) => {
        expect(error).toBeInstanceOf(errorTypes.WebpackCompilationError);
        expect(error.stats).toBe(stats);
      }
    );
  });
});
