'use strict';

import postcss from 'postcss';
import postcssHtmlFilter from '../src/node/postcss-html-filter';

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
