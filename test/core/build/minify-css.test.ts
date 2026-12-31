import { minifyCss } from '../../../packages/core/src/build/css/minify-css';

describe('minifyCss', () => {
  test('minifies CSS with Lightning CSS before stylesheet concatenation', async () => {
    const css = await minifyCss(
      '.a {\n  color: red;\n  padding: 0 0 0 0;\n}\n',
      'styles.css'
    );
    expect(css).toBe('.a{color:red;padding:0}');
  });
});
