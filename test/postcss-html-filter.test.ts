'use strict';

import postcss from 'postcss';
import postcssHtmlFilter, {
  createCssHtmlFilter
} from '../packages/core/src/config/postcss-html-filter';

describe('postcssHtmlFilter', () => {
  test('filters selectors, at-rules, and keyframes against the HTML', async () => {
    const css = `@keyframes spin { from { transform: rotate(0); } to { transform: rotate(360deg); } }
@font-face { font-family: X; src: url(x.woff2); }
:root { --x: 1; }
.btn:hover, .btn:focus { color: red; }
.missing::before { content: ''; }
.used > span:nth-child(2) { color: blue; }
@media (min-width: 10px) { .used { color: green; } .unused { color: black; } }
.hover-only:hover { color: pink; }`;
    const html =
      '<html><body><div class="used"><span>x</span></div><button class="btn">hi</button></body></html>';
    const result = await postcss()
      .use(postcssHtmlFilter({ html }))
      .process(css, { from: undefined });
    expect(result.css).toBe(
      `:root { --x: 1; }
.btn:hover, .btn:focus { color: red; }
.used > span:nth-child(2) { color: blue; }
@media (min-width: 10px) { .used { color: green; } }`
    );
  });

  test('reuses selector matches for repeated selectors', async () => {
    const css =
      '.used { color: red; } .used:hover { color: blue; } .used { color: green; }';
    const html = '<div class="used"></div>';
    const result = await postcss()
      .use(postcssHtmlFilter({ html }))
      .process(css, { from: undefined });
    expect(result.css).toBe(
      '.used { color: red; } .used:hover { color: blue; } .used { color: green; }'
    );
  });

  test('matches simple class and id selectors as exact tokens', async () => {
    const css =
      '.used { color: red; } .use { color: orange; } #target { color: green; } #targeted { color: black; }';
    const html = '<div class="used extra" id="target"></div>';
    const result = await postcss()
      .use(postcssHtmlFilter({ html }))
      .process(css, { from: undefined });
    expect(result.css).toBe('.used { color: red; } #target { color: green; }');
  });

  test('matches tag and compound class selectors without Cheerio queries', async () => {
    const css =
      'div { color: red; } span { color: orange; } custom-element { color: blue; } .a.b { color: green; } .a.c { color: black; }';
    const html =
      '<html><body><div class="a b">x</div><custom-element>y</custom-element></body></html>';
    const result = await postcss()
      .use(postcssHtmlFilter({ html }))
      .process(css, { from: undefined });
    expect(result.css).toBe(
      'div { color: red; } custom-element { color: blue; } .a.b { color: green; }'
    );
  });
});

describe('createCssHtmlFilter', () => {
  test('filters selectors, at-rules, and keyframes against the HTML', async () => {
    const css = `@keyframes spin { from { transform: rotate(0); } to { transform: rotate(360deg); } }
@font-face { font-family: X; src: url(x.woff2); }
:root { --x: 1; }
.btn:hover, .btn:focus { color: red; }
.missing::before { content: ''; }
.used > span:nth-child(2) { color: blue; }
@media (min-width: 10px) { .used { color: green; } .unused { color: black; } }
.hover-only:hover { color: pink; }`;
    const html =
      '<html><body><div class="used"><span>x</span></div><button class="btn">hi</button></body></html>';
    const filterCss = createCssHtmlFilter(
      postcss.parse(css, { from: undefined })
    );
    expect(filterCss(html)).toBe(
      `:root { --x: 1; }
.btn:hover, .btn:focus { color: red; }
.used > span:nth-child(2) { color: blue; }
@media (min-width: 10px) { .used { color: green; } }`
    );
  });

  test('reuses the compiled filter across pages and matches complex selectors', () => {
    const css = `.used > span { color: blue; }
.missing > span { color: red; }
.other { color: green; }`;
    const filterCss = createCssHtmlFilter(
      postcss.parse(css, { from: undefined })
    );
    expect(filterCss('<div class="used"><span>x</span></div>')).toBe(
      `.used > span { color: blue; }`
    );
    expect(filterCss('<div class="other"></div>')).toBe(
      `\n.other { color: green; }`
    );
  });

  test('discards unused font faces and keyframes', () => {
    const css = `@keyframes spin { from { opacity: 0; } to { opacity: 1; } }
@keyframes other { from { opacity: 0; } to { opacity: 1; } }
@font-face { font-family: UsedFont; src: url(a.woff); }
@font-face { font-family: UnusedFont; src: url(b.woff); }
.used { animation: spin 1s; font-family: UsedFont, sans-serif; }`;
    const filterCss = createCssHtmlFilter(
      postcss.parse(css, { from: undefined })
    );
    const output = filterCss('<div class="used"></div>');
    expect(output).toContain('@keyframes spin');
    expect(output).not.toContain('@keyframes other');
    expect(output).toContain('UsedFont');
    expect(output).not.toContain('UnusedFont');
  });

  test('strips previous source map annotations', () => {
    const css = '.used { color: red; }/*# sourceMappingURL=previous.css.map */';
    const filterCss = createCssHtmlFilter(
      postcss.parse(css, { from: undefined })
    );
    expect(filterCss('<div class="used"></div>')).toBe('.used { color: red; }');
  });
});
