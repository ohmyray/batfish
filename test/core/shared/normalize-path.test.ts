import {
  normalizePath,
  slash
} from '../../../packages/core/src/shared/utils/normalize-path';

describe('cross-platform path normalization', () => {
  test('slash converts Windows separators to POSIX slashes', () => {
    expect(slash('C:\\project\\src\\pages\\index.tsx')).toBe(
      'C:/project/src/pages/index.tsx'
    );
    expect(slash('C:/project/src\\pages/index.tsx')).toBe(
      'C:/project/src/pages/index.tsx'
    );
  });

  test('normalizePath produces stable POSIX paths with normalized segments', () => {
    expect(normalizePath('C:\\project\\src\\pages\\..\\index.tsx')).toBe(
      'C:/project/src/index.tsx'
    );
    expect(normalizePath('/project/src/pages/../index.tsx')).toBe(
      '/project/src/index.tsx'
    );
    expect(normalizePath('./src//pages/./index.tsx')).toBe(
      'src/pages/index.tsx'
    );
  });

  test('normalizePath preserves UNC prefixes', () => {
    expect(normalizePath('\\\\server\\share\\docs\\index.html')).toBe(
      '//server/share/docs/index.html'
    );
  });
});
