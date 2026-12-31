import { minifyCss } from '../../../packages/core/src/build/css/minify-css';

vi.mock('lightningcss', () => {
  throw new Error('Lightning CSS native binary unavailable');
});

describe('minifyCss fallback', () => {
  test('falls back to PostCSS CSSO when Lightning CSS cannot load', async () => {
    const css = await minifyCss('.a {\n  color: red;\n}\n', 'styles.css');
    expect(css).toBe('.a{color:red}');
  });
});
